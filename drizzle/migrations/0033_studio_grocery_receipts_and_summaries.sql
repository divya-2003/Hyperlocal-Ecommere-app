CREATE OR REPLACE FUNCTION public.studio_grocery_summary(p_partner uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
WITH l AS (SELECT l.*,CASE WHEN batch_tracked THEN coalesce((SELECT sum(b.remaining_qty-b.reserved_qty) FROM public.inventory_batches b WHERE b.listing_id=l.id AND (b.expiry_date IS NULL OR b.expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date)),0) ELSE stock_qty END available FROM public.mp_listings l WHERE partner_id=p_partner AND transaction_type='PRODUCT_ORDER'), b AS (SELECT * FROM public.mp_bookings WHERE partner_id=p_partner AND transaction_type='PRODUCT_ORDER' AND appointment_type IS NULL AND NOT coalesce((details->>'store_visit')::boolean,false))
SELECT jsonb_build_object('products',(SELECT count(*) FROM l),'active',(SELECT count(*) FROM l WHERE is_active),'low',(SELECT count(*) FROM l WHERE available>0 AND available<=low_stock_threshold),'out',(SELECT count(*) FROM l WHERE available=0),'uncounted',(SELECT count(*) FROM l WHERE available IS NULL),'expiring',(SELECT count(*) FROM public.inventory_batches WHERE partner_id=p_partner AND remaining_qty>0 AND expiry_date BETWEEN (now() AT TIME ZONE 'Asia/Kolkata')::date AND (now() AT TIME ZONE 'Asia/Kolkata')::date+7),'expired',(SELECT count(*) FROM public.inventory_batches WHERE partner_id=p_partner AND remaining_qty>0 AND expiry_date<(now() AT TIME ZONE 'Asia/Kolkata')::date),'today_orders',(SELECT count(*) FROM b WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date=(now() AT TIME ZONE 'Asia/Kolkata')::date),'pending_orders',(SELECT count(*) FROM b WHERE status='BOOKING_REQUESTED'),'accepted_orders',(SELECT count(*) FROM b WHERE status='PROVIDER_CONFIRMED'),'completed_orders',(SELECT count(*) FROM b WHERE status='SERVICE_COMPLETED'),'pending_purchases',(SELECT count(*) FROM public.purchase_orders WHERE partner_id=p_partner AND status NOT IN ('delivered','rejected'))) $$;
CREATE OR REPLACE FUNCTION public.studio_adjust_batch(p_partner uuid,p_batch uuid,p_remaining integer,p_reason text) RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.inventory_batches%ROWTYPE; lid uuid; BEGIN
 SELECT listing_id INTO lid FROM public.inventory_batches WHERE id=p_batch AND partner_id=p_partner;
 IF NOT FOUND THEN RAISE EXCEPTION 'Batch not found'; END IF;
 PERFORM 1 FROM public.mp_listings WHERE id=lid FOR UPDATE;
 SELECT * INTO b FROM public.inventory_batches WHERE id=p_batch AND partner_id=p_partner FOR UPDATE;
 IF p_remaining IS NULL OR p_remaining<b.reserved_qty OR p_remaining>b.quantity_received OR length(trim(p_reason)) NOT BETWEEN 5 AND 300 THEN RAISE EXCEPTION 'Invalid batch adjustment'; END IF;
 UPDATE public.inventory_batches SET remaining_qty=p_remaining WHERE id=b.id;
 IF p_remaining<>b.remaining_qty THEN INSERT INTO public.mp_inventory_movements(partner_id,listing_id,change,qty_after,reason) SELECT p_partner,lid,p_remaining-b.remaining_qty,stock_qty,'BATCH_ADJUSTMENT: '||trim(p_reason) FROM public.mp_listings WHERE id=lid; END IF; END $$;
CREATE OR REPLACE FUNCTION public.studio_create_purchase(p_partner uuid,p_id uuid,p_supplier text,p_invoice text,p_notes text,p_items jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $$
DECLARE item jsonb; l public.mp_listings%ROWTYPE; total numeric:=0; ids uuid[]:=ARRAY[]::uuid[]; existing public.purchase_orders%ROWTYPE; BEGIN
 IF length(trim(p_supplier)) NOT BETWEEN 2 AND 120 OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Invalid purchase'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.mp_partners WHERE id=p_partner AND account_status<>'SUSPENDED' AND (grocery_enabled OR partner_type IN ('GROCERY_RETAILER','GROCERY_SELLER'))) THEN RAISE EXCEPTION 'Grocery workspace not enabled'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('studio_purchase:'||p_id));
 SELECT * INTO existing FROM public.purchase_orders WHERE id=p_id;
 IF FOUND THEN IF existing.partner_id<>p_partner THEN RAISE EXCEPTION 'Purchase not found'; END IF; RETURN p_id; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  SELECT * INTO l FROM public.mp_listings WHERE id=(item->>'listingId')::uuid AND partner_id=p_partner AND transaction_type='PRODUCT_ORDER';
  IF NOT FOUND OR l.id=ANY(ids) OR (item->>'quantity')::integer NOT BETWEEN 1 AND 100000 OR (item->>'unitCost')::numeric NOT BETWEEN 0 AND 1000000 THEN RAISE EXCEPTION 'Invalid purchase item'; END IF;
  ids:=array_append(ids,l.id); total:=total+(item->>'quantity')::integer*(item->>'unitCost')::numeric;
 END LOOP;
 INSERT INTO public.purchase_orders(id,partner_id,market_name,supplier_name,status,expected_cost,notes,invoice_reference,auto_generated) SELECT p_id,p_partner,name,trim(p_supplier),'draft',total,p_notes,nullif(trim(p_invoice),''),false FROM public.mp_partners WHERE id=p_partner;
 FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  INSERT INTO public.purchase_order_items(purchase_order_id,product_id,product_name,quantity,unit_cost) SELECT p_id,'mp:'||id,name,(item->>'quantity')::integer,(item->>'unitCost')::numeric FROM public.mp_listings WHERE id=(item->>'listingId')::uuid AND partner_id=p_partner;
 END LOOP; RETURN p_id; END $$;
CREATE OR REPLACE FUNCTION public.studio_receive_purchase(p_partner uuid,p_id uuid,p_batches jsonb DEFAULT '[]') RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE po public.purchase_orders%ROWTYPE; item public.purchase_order_items%ROWTYPE; l public.mp_listings%ROWTYPE; receipt jsonb; BEGIN
 SELECT * INTO po FROM public.purchase_orders WHERE id=p_id AND partner_id=p_partner FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Purchase not found'; END IF;
 IF po.status='delivered' THEN RETURN; END IF;
 IF po.status='rejected' THEN RAISE EXCEPTION 'Purchase cancelled'; END IF;
 FOR item IN SELECT * FROM public.purchase_order_items WHERE purchase_order_id=po.id ORDER BY product_id FOR UPDATE LOOP
  SELECT * INTO l FROM public.mp_listings WHERE id=replace(item.product_id,'mp:','')::uuid AND partner_id=p_partner FOR UPDATE;
  IF NOT FOUND OR l.stock_qty IS NULL THEN RAISE EXCEPTION 'Product stock must be counted first'; END IF;
  SELECT value INTO receipt FROM jsonb_array_elements(p_batches) WHERE value->>'listingId'=l.id::text;
  IF receipt IS NOT NULL AND length(trim(receipt->>'batchNumber'))>0 THEN
   PERFORM public.studio_receive_batch(p_partner,l.id,(receipt->>'receiptId')::uuid,receipt->>'batchNumber',item.quantity,(receipt->>'purchaseDate')::date,nullif(receipt->>'expiryDate','')::date,po.supplier_name,po.invoice_reference,false);
  ELSIF l.batch_tracked THEN RAISE EXCEPTION 'Actual batch details required';
  ELSE PERFORM public.mp_set_stock(l.id,l.stock_qty+l.reserved_stock+item.quantity,'PURCHASE_RECEIVED:'||po.id); END IF;
 END LOOP;
 UPDATE public.purchase_orders SET status='delivered',received_at=now(),updated_at=now() WHERE id=po.id; END $$;
CREATE OR REPLACE FUNCTION public.studio_grocery_report(p_partner uuid,p_from date,p_to date) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
WITH b AS(SELECT * FROM public.mp_bookings WHERE partner_id=p_partner AND transaction_type='PRODUCT_ORDER' AND appointment_type IS NULL AND NOT coalesce((details->>'store_visit')::boolean,false) AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN p_from AND p_to), days AS(SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS order_day,count(*) orders,count(*) FILTER(WHERE status='SERVICE_COMPLETED') completed,count(*) FILTER(WHERE status='CANCELLED') cancelled,coalesce(sum(amount) FILTER(WHERE status='SERVICE_COMPLETED'),0) completed_order_value FROM b GROUP BY 1 ORDER BY 1), products AS(SELECT l.id,l.name,l.category_slug,count(b.id) orders,coalesce(sum(coalesce((b.details->>'quantity')::integer,1)) FILTER(WHERE b.status='SERVICE_COMPLETED'),0) units_sold,coalesce(sum(b.amount) FILTER(WHERE b.status='SERVICE_COMPLETED'),0) completed_order_value FROM b JOIN public.mp_listings l ON l.id=b.listing_id GROUP BY l.id,l.name,l.category_slug ORDER BY units_sold DESC,l.id)
SELECT jsonb_build_object('days',coalesce((SELECT jsonb_agg(row_to_json(days)) FROM days),'[]'::jsonb),'products',coalesce((SELECT jsonb_agg(row_to_json(products)) FROM products),'[]'::jsonb),'orders',(SELECT count(*) FROM b),'completed',(SELECT count(*) FROM b WHERE status='SERVICE_COMPLETED'),'cancelled',(SELECT count(*) FROM b WHERE status='CANCELLED'),'completed_order_value',(SELECT coalesce(sum(amount),0) FROM b WHERE status='SERVICE_COMPLETED')) $$;
REVOKE EXECUTE ON FUNCTION public.studio_grocery_summary(uuid),public.studio_adjust_batch(uuid,uuid,integer,text),public.studio_create_purchase(uuid,uuid,text,text,text,jsonb),public.studio_receive_purchase(uuid,uuid,jsonb),public.studio_grocery_report(uuid,date,date) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_grocery_summary(uuid),public.studio_adjust_batch(uuid,uuid,integer,text),public.studio_create_purchase(uuid,uuid,text,text,text,jsonb),public.studio_receive_purchase(uuid,uuid,jsonb),public.studio_grocery_report(uuid,date,date) TO service_role;