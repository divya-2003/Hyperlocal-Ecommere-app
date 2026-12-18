ALTER TABLE public.mp_listings ADD COLUMN IF NOT EXISTS reserved_stock integer NOT NULL DEFAULT 0 CHECK(reserved_stock>=0), ADD COLUMN IF NOT EXISTS sold_qty integer NOT NULL DEFAULT 0 CHECK(sold_qty>=0);
COMMENT ON COLUMN public.mp_listings.stock_qty IS 'Available stock; physical stock = stock_qty + reserved_stock. Existing customer reads remain compatible.';
COMMENT ON COLUMN public.mp_listings.reserved_stock IS 'Held for active product orders, tracked by reservation_status on existing inventory movements.';
COMMENT ON COLUMN public.mp_listings.sold_qty IS 'Units completed after this lifecycle upgrade; historical sales remain in bookings/movements.';
ALTER TABLE public.mp_inventory_movements ADD COLUMN IF NOT EXISTS reservation_status text CHECK(reservation_status IN ('held','committed','released'));
CREATE UNIQUE INDEX IF NOT EXISTS mp_movements_order_reservation ON public.mp_inventory_movements(booking_id,listing_id) WHERE reservation_status IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS mp_listings_partner_sku_unique ON public.mp_listings(partner_id,lower(trim(sku))) WHERE nullif(trim(sku),'') IS NOT NULL;
CREATE OR REPLACE FUNCTION public.mp_take_stock(p_listing uuid,p_qty integer,p_booking uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE l public.mp_listings%ROWTYPE; b public.mp_bookings%ROWTYPE; v_after integer; BEGIN
IF p_qty IS NULL OR p_qty<1 OR p_qty>100000 THEN RAISE EXCEPTION 'Invalid order stock quantity'; END IF;
PERFORM pg_advisory_xact_lock(hashtext('mp_stock:'||p_booking::text));
SELECT * INTO b FROM public.mp_bookings WHERE id=p_booking FOR UPDATE;
IF NOT FOUND OR b.listing_id IS DISTINCT FROM p_listing OR b.transaction_type<>'PRODUCT_ORDER' OR coalesce((b.details->>'store_visit')::boolean,false) OR b.appointment_type IS NOT NULL THEN RAISE EXCEPTION 'Invalid product reservation'; END IF;
SELECT qty_after INTO v_after FROM public.mp_inventory_movements WHERE booking_id=p_booking AND listing_id=p_listing AND reason='ORDER' ORDER BY created_at LIMIT 1;
IF FOUND THEN RETURN v_after; END IF;
IF b.status IN ('CANCELLED','SERVICE_COMPLETED') OR b.appointment_status IN ('CANCELLED','REJECTED','COMPLETED','NO_SHOW') THEN RAISE EXCEPTION 'Order is closed'; END IF;
SELECT * INTO l FROM public.mp_listings WHERE id=p_listing FOR UPDATE;
IF NOT FOUND OR l.partner_id<>b.partner_id OR NOT l.is_active OR l.stock_qty IS NULL OR l.stock_qty<p_qty THEN RAISE EXCEPTION 'OUT_OF_STOCK'; END IF;
UPDATE public.mp_listings SET stock_qty=stock_qty-p_qty,reserved_stock=reserved_stock+p_qty,updated_at=now() WHERE id=p_listing RETURNING stock_qty INTO v_after;
INSERT INTO public.mp_inventory_movements(partner_id,listing_id,change,qty_after,reason,booking_id,reservation_status) VALUES(l.partner_id,p_listing,-p_qty,v_after,'ORDER',p_booking,'held');
RETURN v_after; END $$;
CREATE OR REPLACE FUNCTION public.mp_set_stock(p_listing uuid,p_qty integer,p_reason text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE l public.mp_listings%ROWTYPE; v_available integer; BEGIN
IF p_qty IS NULL OR p_qty<0 OR p_qty>100000 THEN RAISE EXCEPTION 'Invalid physical stock'; END IF;
SELECT * INTO l FROM public.mp_listings WHERE id=p_listing FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Listing not found'; END IF;
IF p_qty<l.reserved_stock THEN RAISE EXCEPTION 'Physical stock cannot be below reserved stock'; END IF;
v_available:=p_qty-l.reserved_stock;
UPDATE public.mp_listings SET stock_qty=v_available,updated_at=now() WHERE id=p_listing;
IF v_available<>coalesce(l.stock_qty,0) OR p_reason='CREATED' THEN INSERT INTO public.mp_inventory_movements(partner_id,listing_id,change,qty_after,reason) VALUES(l.partner_id,p_listing,v_available-coalesce(l.stock_qty,0),v_available,p_reason); END IF;
RETURN v_available; END $$;
CREATE OR REPLACE FUNCTION public.mp_booking_restock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE m public.mp_inventory_movements%ROWTYPE; v_qty integer; v_after integer; v_release boolean; v_complete boolean; BEGIN
IF NEW.transaction_type<>'PRODUCT_ORDER' OR coalesce((NEW.details->>'store_visit')::boolean,false) OR NEW.appointment_type IS NOT NULL THEN RETURN NEW; END IF;
IF TG_OP='INSERT' THEN
IF NEW.status NOT IN ('CANCELLED','SERVICE_COMPLETED') AND NEW.appointment_status NOT IN ('CANCELLED','REJECTED','COMPLETED','NO_SHOW') THEN PERFORM public.mp_take_stock(NEW.listing_id,coalesce((NEW.details->>'quantity')::integer,1),NEW.id); END IF; RETURN NEW;
END IF;
v_release:=NEW.status='CANCELLED' OR NEW.appointment_status IN ('CANCELLED','REJECTED','NO_SHOW'); v_complete:=NEW.status='SERVICE_COMPLETED' OR NEW.appointment_status='COMPLETED';
IF NOT v_release AND NOT v_complete THEN RETURN NEW; END IF;
SELECT * INTO m FROM public.mp_inventory_movements WHERE booking_id=NEW.id AND listing_id=NEW.listing_id AND reason='ORDER' ORDER BY created_at LIMIT 1 FOR UPDATE;
IF m.reservation_status='held' THEN
v_qty:=-m.change;
IF v_release THEN UPDATE public.mp_listings SET stock_qty=stock_qty+v_qty,reserved_stock=reserved_stock-v_qty,updated_at=now() WHERE id=NEW.listing_id RETURNING stock_qty INTO v_after;
INSERT INTO public.mp_inventory_movements(partner_id,listing_id,change,qty_after,reason,booking_id) VALUES(NEW.partner_id,NEW.listing_id,v_qty,v_after,'ORDER_CANCELLED',NEW.id);
ELSE UPDATE public.mp_listings SET reserved_stock=reserved_stock-v_qty,sold_qty=sold_qty+v_qty,updated_at=now() WHERE id=NEW.listing_id; END IF;
UPDATE public.mp_inventory_movements SET reservation_status=CASE WHEN v_release THEN 'released' ELSE 'committed' END WHERE id=m.id;
ELSIF m.reservation_status IS NULL AND v_release AND OLD.status<>'CANCELLED' THEN
v_qty:=coalesce((NEW.details->>'stock_taken')::integer,0);
IF v_qty>0 AND NOT EXISTS(SELECT 1 FROM public.mp_inventory_movements WHERE booking_id=NEW.id AND reason='ORDER_CANCELLED') THEN
UPDATE public.mp_listings SET stock_qty=stock_qty+v_qty,updated_at=now() WHERE id=NEW.listing_id AND stock_qty IS NOT NULL RETURNING stock_qty INTO v_after;
IF v_after IS NOT NULL THEN INSERT INTO public.mp_inventory_movements(partner_id,listing_id,change,qty_after,reason,booking_id) VALUES(NEW.partner_id,NEW.listing_id,v_qty,v_after,'ORDER_CANCELLED',NEW.id); END IF; END IF;
END IF; RETURN NEW; END $$;
CREATE TRIGGER mp_bookings_stock_on_create AFTER INSERT ON public.mp_bookings FOR EACH ROW EXECUTE FUNCTION public.mp_booking_restock();
CREATE OR REPLACE FUNCTION public.studio_save_product_stock(p_partner uuid,p_id uuid,p_product jsonb,p_qty integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE v_id uuid:=coalesce(p_id,gen_random_uuid()); BEGIN
IF NOT EXISTS(SELECT 1 FROM public.mp_partners WHERE id=p_partner AND (p_product->>'category_slug')=ANY(category_slugs)) THEN RAISE EXCEPTION 'Invalid business category'; END IF;
IF p_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.mp_listings WHERE id=p_id AND partner_id=p_partner) THEN RAISE EXCEPTION 'Product not found'; END IF;
INSERT INTO public.mp_listings(id,partner_id,name,description,sku,category_slug,subcategory,images,price,mrp,low_stock_threshold,attributes,variants,is_active,listing_type,transaction_type,icon,rating,review_count)
VALUES(v_id,p_partner,p_product->>'name',p_product->>'description',nullif(p_product->>'sku',''),p_product->>'category_slug',nullif(p_product->>'subcategory',''),ARRAY(SELECT jsonb_array_elements_text(p_product->'images')),(p_product->>'price')::numeric,(p_product->>'mrp')::numeric,(p_product->>'low_stock_threshold')::integer,p_product->'attributes',p_product->'variants',(p_product->>'is_active')::boolean,'PRODUCT','PRODUCT_ORDER','📦',0,0)
ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,sku=excluded.sku,category_slug=excluded.category_slug,subcategory=excluded.subcategory,images=excluded.images,price=excluded.price,mrp=excluded.mrp,low_stock_threshold=excluded.low_stock_threshold,attributes=excluded.attributes,variants=excluded.variants,is_active=excluded.is_active,updated_at=now();
PERFORM public.mp_set_stock(v_id,p_qty,CASE WHEN p_id IS NULL THEN 'CREATED' ELSE 'MANUAL' END); RETURN v_id; END $$;
REVOKE EXECUTE ON FUNCTION public.studio_save_product_stock(uuid,uuid,jsonb,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_save_product_stock(uuid,uuid,jsonb,integer) TO service_role;