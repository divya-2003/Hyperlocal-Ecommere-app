CREATE OR REPLACE FUNCTION public.guard_inventory_ledger_conversion() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
IF TG_OP='DELETE' THEN IF OLD.reserved_stock>0 OR EXISTS(SELECT 1 FROM public.inventory_reservations WHERE product_id=OLD.product_id AND market_id=OLD.market_id AND status='reserved') THEN RAISE EXCEPTION 'Reserved inventory cannot be removed'; END IF;RETURN OLD;END IF;
IF TG_OP='INSERT' OR NEW.product_id IS DISTINCT FROM OLD.product_id THEN
PERFORM 1 FROM public.catalog_items WHERE id=NEW.product_id FOR UPDATE;
IF EXISTS(SELECT 1 FROM public.catalog_stock_reservations WHERE product_id=NEW.product_id AND status='reserved') THEN RAISE EXCEPTION 'Finish or cancel catalogue reservations before adding warehouse tracking';END IF;END IF;
IF TG_OP='UPDATE' AND (NEW.product_id IS DISTINCT FROM OLD.product_id OR NEW.market_id IS DISTINCT FROM OLD.market_id) AND (OLD.reserved_stock>0 OR EXISTS(SELECT 1 FROM public.inventory_reservations WHERE product_id=OLD.product_id AND market_id=OLD.market_id AND status='reserved')) THEN RAISE EXCEPTION 'Reserved inventory cannot change its product or store';END IF;RETURN NEW;END $$;
CREATE TRIGGER guard_inventory_ledger_conversion BEFORE INSERT OR UPDATE OF product_id,market_id OR DELETE ON public.inventory_items FOR EACH ROW EXECUTE FUNCTION public.guard_inventory_ledger_conversion();
DO $$ DECLARE f text; needle text:='PERFORM pg_advisory_xact_lock(hashtext(''stock:''||p_order_id));'; lock_sql text:=' PERFORM 1 FROM public.catalog_items WHERE id IN (SELECT product_id FROM public.inventory_reservations WHERE order_id=p_order_id AND status=''reserved'' UNION SELECT product_id FROM public.catalog_stock_reservations WHERE order_id=p_order_id AND status=''reserved'') ORDER BY id FOR UPDATE;'; BEGIN
f:=pg_get_functiondef('public.release_inventory(text,text)'::regprocedure);IF position(needle IN f)=0 THEN RAISE EXCEPTION 'Stock release definition changed';END IF;EXECUTE replace(f,needle,needle||lock_sql);
f:=pg_get_functiondef('public.commit_inventory(text,text)'::regprocedure);IF position(needle IN f)=0 THEN RAISE EXCEPTION 'Stock completion definition changed';END IF;EXECUTE replace(f,needle,needle||lock_sql);END $$;
CREATE OR REPLACE FUNCTION public.reconcile_order_stock(p_order text,p_items jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE it record;c public.catalog_items%ROWTYPE;r record;need integer;take_qty integer; BEGIN
IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid order items';END IF;
PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_order));
PERFORM 1 FROM public.catalog_items WHERE id IN (SELECT product_id FROM public.inventory_reservations WHERE order_id=p_order AND status='reserved' UNION SELECT product_id FROM public.catalog_stock_reservations WHERE order_id=p_order AND status='reserved' UNION SELECT coalesce(x->>'productId',x->>'id') FROM jsonb_array_elements(p_items)x) ORDER BY id FOR UPDATE;
PERFORM public.release_inventory(p_order,'order_item_change');
IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items)x WHERE nullif(coalesce(x->>'productId',x->>'id'),'') IS NULL OR coalesce((x->>'qty')::numeric,0)<=0 OR (x->>'qty')::numeric<>trunc((x->>'qty')::numeric)) THEN RAISE EXCEPTION 'Invalid order quantity';END IF;
FOR it IN SELECT coalesce(x->>'productId',x->>'id') pid,sum((x->>'qty')::integer)::integer qty FROM jsonb_array_elements(p_items)x GROUP BY 1 ORDER BY 1 LOOP
SELECT * INTO c FROM public.catalog_items WHERE id=it.pid FOR UPDATE;
IF NOT FOUND OR NOT c.is_active OR c.is_deleted OR c.price<=0 OR (c.expiry_date IS NOT NULL AND c.expiry_date<(now() AT TIME ZONE 'Asia/Kolkata')::date) THEN RAISE EXCEPTION 'Replacement product is unavailable';END IF;
IF c.max_per_order IS NOT NULL AND it.qty>c.max_per_order THEN RAISE EXCEPTION 'Replacement quantity exceeds the product limit';END IF;
IF EXISTS(SELECT 1 FROM public.inventory_items WHERE product_id=it.pid) THEN need:=it.qty;
FOR r IN SELECT i.* FROM public.inventory_items i JOIN public.partner_markets m ON m.id=i.market_id WHERE i.product_id=it.pid AND m.is_active AND (i.expiry_date IS NULL OR i.expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date) ORDER BY i.id FOR UPDATE OF i LOOP
EXIT WHEN need=0;take_qty:=least(need,greatest(0,r.current_stock-r.reserved_stock));IF take_qty=0 THEN CONTINUE;END IF;
UPDATE public.inventory_items SET reserved_stock=reserved_stock+take_qty,updated_at=now() WHERE id=r.id;
INSERT INTO public.inventory_reservations(order_id,market_id,product_id,quantity,status) VALUES(p_order,r.market_id,it.pid,take_qty,'reserved') ON CONFLICT(order_id,market_id,product_id) DO UPDATE SET quantity=excluded.quantity,status='reserved',updated_at=now();
INSERT INTO public.inventory_transactions(inventory_item_id,market_id,product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(r.id,r.market_id,it.pid,c.name,r.current_stock,r.current_stock,r.reserved_stock,r.reserved_stock+take_qty,'reserve',p_order,'order_item_change');need:=need-take_qty;END LOOP;
IF need>0 THEN RAISE EXCEPTION 'Replacement product is out of stock';END IF;
ELSE IF c.stock-c.reserved_stock<it.qty THEN RAISE EXCEPTION 'Replacement product is out of stock';END IF;
UPDATE public.catalog_items SET reserved_stock=reserved_stock+it.qty,updated_at=now() WHERE id=it.pid;
INSERT INTO public.catalog_stock_reservations(order_id,product_id,quantity,status,market_id) VALUES(p_order,it.pid,it.qty,'reserved',c.market_id) ON CONFLICT(order_id,product_id) DO UPDATE SET quantity=excluded.quantity,status='reserved',market_id=excluded.market_id,updated_at=now();
INSERT INTO public.inventory_transactions(product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(it.pid,c.name,c.stock,c.stock,c.reserved_stock,c.reserved_stock+it.qty,'reserve',p_order,'order_item_change');END IF;END LOOP;END $$;
REVOKE EXECUTE ON FUNCTION public.reconcile_order_stock(text,jsonb) FROM PUBLIC,anon,authenticated;GRANT EXECUTE ON FUNCTION public.reconcile_order_stock(text,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.sync_changed_order_items() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE old_lines jsonb;new_lines jsonb;BEGIN
NEW.updated_at:=clock_timestamp();
SELECT jsonb_agg(jsonb_build_array(pid,qty) ORDER BY pid) INTO old_lines FROM (SELECT coalesce(x->>'productId',x->>'id') pid,sum((x->>'qty')::numeric) qty FROM jsonb_array_elements(OLD.items)x GROUP BY 1)t;
SELECT jsonb_agg(jsonb_build_array(pid,qty) ORDER BY pid) INTO new_lines FROM (SELECT coalesce(x->>'productId',x->>'id') pid,sum((x->>'qty')::numeric) qty FROM jsonb_array_elements(NEW.items)x GROUP BY 1)t;
IF new_lines IS NOT DISTINCT FROM old_lines THEN RETURN NEW;END IF;
IF OLD.status NOT IN ('placed','packed') OR OLD.delivery_boy_id IS NOT NULL OR EXISTS(SELECT 1 FROM public.delivery_assignments WHERE order_id=OLD.id AND status IN ('OFFERED','ACCEPTED')) THEN RAISE EXCEPTION 'Order items cannot change after delivery assignment';END IF;
PERFORM public.reconcile_order_stock(OLD.id,NEW.items);RETURN NEW;END $$;
CREATE TRIGGER sync_changed_order_items BEFORE UPDATE OF items ON public.app_orders FOR EACH ROW EXECUTE FUNCTION public.sync_changed_order_items();