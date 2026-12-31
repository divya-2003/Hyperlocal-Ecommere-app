ALTER TABLE public.mp_partners ADD COLUMN grocery_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.mp_listings ADD COLUMN batch_tracked boolean NOT NULL DEFAULT false;
ALTER TABLE public.purchase_orders ADD COLUMN partner_id uuid REFERENCES public.mp_partners(id), ADD COLUMN received_at timestamptz, ADD COLUMN invoice_reference text;
CREATE INDEX purchase_orders_partner_created_idx ON public.purchase_orders(partner_id,created_at DESC);
CREATE TABLE public.inventory_batches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), partner_id uuid NOT NULL REFERENCES public.mp_partners(id), listing_id uuid NOT NULL REFERENCES public.mp_listings(id), batch_number text NOT NULL,
 quantity_received integer NOT NULL CHECK(quantity_received>0 AND quantity_received<=100000), remaining_qty integer NOT NULL CHECK(remaining_qty>=0), reserved_qty integer NOT NULL DEFAULT 0 CHECK(reserved_qty>=0),
 purchase_date date NOT NULL, expiry_date date, selling_price numeric NOT NULL CHECK(selling_price>0), supplier_name text, invoice_reference text, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(reserved_qty<=remaining_qty AND remaining_qty<=quantity_received), UNIQUE(listing_id,batch_number)
);
GRANT ALL ON public.inventory_batches TO service_role;
ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;
CREATE INDEX inventory_batches_partner_created_idx ON public.inventory_batches(partner_id,created_at DESC);
CREATE INDEX inventory_batches_listing_expiry_idx ON public.inventory_batches(listing_id,expiry_date,id);
CREATE TABLE public.inventory_batch_allocations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), batch_id uuid NOT NULL REFERENCES public.inventory_batches(id), movement_id uuid NOT NULL REFERENCES public.mp_inventory_movements(id), quantity integer NOT NULL CHECK(quantity>0), status text NOT NULL DEFAULT 'held' CHECK(status IN ('held','released','committed')), UNIQUE(batch_id,movement_id)
);
GRANT ALL ON public.inventory_batch_allocations TO service_role;
ALTER TABLE public.inventory_batch_allocations ENABLE ROW LEVEL SECURITY;
CREATE INDEX inventory_batch_allocations_movement_idx ON public.inventory_batch_allocations(movement_id);
CREATE OR REPLACE FUNCTION public.studio_batch_stock(p_ids uuid[]) RETURNS TABLE(listing_id uuid, available_qty integer) LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT l.id, CASE WHEN l.batch_tracked THEN coalesce((SELECT sum(b.remaining_qty-b.reserved_qty) FROM public.inventory_batches b WHERE b.listing_id=l.id AND (b.expiry_date IS NULL OR b.expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date)),0)::integer ELSE l.stock_qty END FROM public.mp_listings l WHERE l.id=ANY(p_ids)
$$;
REVOKE EXECUTE ON FUNCTION public.studio_batch_stock(uuid[]) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_batch_stock(uuid[]) TO service_role;
CREATE OR REPLACE FUNCTION public.sync_studio_batch_stock() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 UPDATE public.mp_listings SET stock_qty=coalesce((SELECT sum(remaining_qty-reserved_qty) FROM public.inventory_batches WHERE listing_id=NEW.listing_id AND (expiry_date IS NULL OR expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date)),0),updated_at=now() WHERE id=NEW.listing_id AND batch_tracked; RETURN NEW; END $$;
CREATE TRIGGER sync_studio_batch_stock AFTER INSERT OR UPDATE ON public.inventory_batches FOR EACH ROW EXECUTE FUNCTION public.sync_studio_batch_stock();
CREATE OR REPLACE FUNCTION public.allocate_studio_batches() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE l public.mp_listings%ROWTYPE; b public.inventory_batches%ROWTYPE; a public.inventory_batch_allocations%ROWTYPE; needed integer; take integer;
BEGIN
 IF NEW.reason<>'ORDER' THEN RETURN NEW; END IF;
 SELECT * INTO l FROM public.mp_listings WHERE id=NEW.listing_id FOR UPDATE;
 IF NOT l.batch_tracked THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' AND NEW.reservation_status='held' THEN
  needed:=-NEW.change;
  FOR b IN SELECT * FROM public.inventory_batches WHERE listing_id=l.id AND remaining_qty>reserved_qty AND (expiry_date IS NULL OR expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date) ORDER BY expiry_date NULLS LAST,purchase_date,id FOR UPDATE LOOP
   take:=least(needed,b.remaining_qty-b.reserved_qty);
   UPDATE public.inventory_batches SET reserved_qty=reserved_qty+take WHERE id=b.id;
   INSERT INTO public.inventory_batch_allocations(batch_id,movement_id,quantity) VALUES(b.id,NEW.id,take);
   needed:=needed-take; EXIT WHEN needed=0;
  END LOOP;
  IF needed<>0 THEN RAISE EXCEPTION 'OUT_OF_STOCK: not enough unexpired batch stock'; END IF;
 ELSIF TG_OP='UPDATE' AND OLD.reservation_status='held' AND NEW.reservation_status IN ('released','committed') THEN
  FOR a IN SELECT * FROM public.inventory_batch_allocations WHERE movement_id=NEW.id AND status='held' ORDER BY batch_id FOR UPDATE LOOP
   UPDATE public.inventory_batches SET reserved_qty=reserved_qty-a.quantity,remaining_qty=remaining_qty-CASE WHEN NEW.reservation_status='committed' THEN a.quantity ELSE 0 END WHERE id=a.batch_id;
   UPDATE public.inventory_batch_allocations SET status=NEW.reservation_status WHERE id=a.id;
  END LOOP;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER allocate_studio_batches AFTER INSERT OR UPDATE OF reservation_status ON public.mp_inventory_movements FOR EACH ROW EXECUTE FUNCTION public.allocate_studio_batches();
CREATE OR REPLACE FUNCTION public.studio_receive_batch(p_partner uuid,p_listing uuid,p_receipt uuid,p_number text,p_qty integer,p_purchase date,p_expiry date,p_supplier text,p_invoice text,p_opening boolean DEFAULT false) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $$
DECLARE l public.mp_listings%ROWTYPE; existing public.inventory_batches%ROWTYPE; before_qty integer; BEGIN
 SELECT * INTO l FROM public.mp_listings WHERE id=p_listing AND partner_id=p_partner FOR UPDATE;
 IF NOT FOUND OR l.transaction_type<>'PRODUCT_ORDER' THEN RAISE EXCEPTION 'Product not found'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.mp_partners WHERE id=p_partner AND account_status<>'SUSPENDED' AND (grocery_enabled OR partner_type IN ('GROCERY_RETAILER','GROCERY_SELLER'))) THEN RAISE EXCEPTION 'Grocery stock is not enabled'; END IF;
 SELECT * INTO existing FROM public.inventory_batches WHERE id=p_receipt;
 IF FOUND THEN
  IF existing.partner_id<>p_partner OR existing.listing_id<>p_listing OR existing.batch_number<>trim(p_number) OR existing.quantity_received<>p_qty OR existing.purchase_date IS DISTINCT FROM p_purchase OR existing.expiry_date IS DISTINCT FROM p_expiry THEN RAISE EXCEPTION 'Receipt ID already used'; END IF; RETURN existing.id;
 END IF;
 IF p_qty IS NULL OR p_qty<1 OR p_qty>100000 OR length(trim(p_number)) NOT BETWEEN 1 AND 80 OR p_purchase IS NULL OR p_purchase>(now() AT TIME ZONE 'Asia/Kolkata')::date OR (p_expiry IS NOT NULL AND p_expiry<p_purchase) THEN RAISE EXCEPTION 'Invalid batch receipt'; END IF;
 IF NOT l.batch_tracked THEN
  IF l.reserved_stock<>0 THEN RAISE EXCEPTION 'Finish open reservations before enabling batches'; END IF;
  IF coalesce(l.stock_qty,0)>0 AND (NOT p_opening OR p_qty<>l.stock_qty) THEN RAISE EXCEPTION 'First record all existing physical stock as an opening batch'; END IF;
  IF p_opening AND p_qty<>coalesce(l.stock_qty,0) THEN RAISE EXCEPTION 'Opening batch must equal counted stock'; END IF;
  UPDATE public.mp_listings SET batch_tracked=true WHERE id=l.id;
 ELSIF p_opening THEN RAISE EXCEPTION 'Opening batch already recorded'; END IF;
 before_qty:=coalesce(l.stock_qty,0);
 INSERT INTO public.inventory_batches(id,partner_id,listing_id,batch_number,quantity_received,remaining_qty,purchase_date,expiry_date,selling_price,supplier_name,invoice_reference) VALUES(p_receipt,p_partner,p_listing,trim(p_number),p_qty,p_qty,p_purchase,p_expiry,l.price,nullif(trim(p_supplier),''),nullif(trim(p_invoice),''));
 IF (SELECT sum(remaining_qty) FROM public.inventory_batches WHERE listing_id=l.id)>100000 THEN RAISE EXCEPTION 'Total batch stock exceeds the product stock limit'; END IF;
 INSERT INTO public.mp_inventory_movements(partner_id,listing_id,change,qty_after,reason) SELECT p_partner,l.id,stock_qty-before_qty,stock_qty,CASE WHEN p_opening THEN 'BATCH_OPENING' ELSE 'BATCH_RECEIVED' END FROM public.mp_listings WHERE id=l.id;
 RETURN p_receipt; END $$;
REVOKE EXECUTE ON FUNCTION public.studio_receive_batch(uuid,uuid,uuid,text,integer,date,date,text,text,boolean) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_receive_batch(uuid,uuid,uuid,text,integer,date,date,text,text,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.mp_set_stock(p_listing uuid,p_qty integer,p_reason text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE l public.mp_listings%ROWTYPE; v_available integer; v_expected integer; BEGIN
 IF p_qty IS NULL OR p_qty<0 OR p_qty>100000 THEN RAISE EXCEPTION 'Invalid physical stock'; END IF;
 SELECT * INTO l FROM public.mp_listings WHERE id=p_listing FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Listing not found'; END IF;
 IF l.batch_tracked THEN
  SELECT coalesce(sum(remaining_qty-reserved_qty) FILTER(WHERE expiry_date IS NULL OR expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date),0)::integer+l.reserved_stock INTO v_expected FROM public.inventory_batches WHERE listing_id=l.id;
  IF p_qty<>v_expected THEN RAISE EXCEPTION 'Batch tracked stock must be changed with a batch receipt or batch adjustment'; END IF;
 END IF;
 IF p_qty<l.reserved_stock THEN RAISE EXCEPTION 'Physical stock cannot be below reserved stock'; END IF;
 v_available:=p_qty-l.reserved_stock;
 UPDATE public.mp_listings SET stock_qty=v_available,updated_at=now() WHERE id=p_listing;
 IF v_available<>coalesce(l.stock_qty,0) OR p_reason='CREATED' THEN INSERT INTO public.mp_inventory_movements(partner_id,listing_id,change,qty_after,reason) VALUES(l.partner_id,p_listing,v_available-coalesce(l.stock_qty,0),v_available,p_reason); END IF;
 RETURN v_available; END $$;
REVOKE EXECUTE ON FUNCTION public.sync_studio_batch_stock(),public.allocate_studio_batches() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sync_studio_batch_stock(),public.allocate_studio_batches() TO service_role;