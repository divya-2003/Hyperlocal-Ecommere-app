CREATE OR REPLACE FUNCTION public.reserve_inventory(p_order_id text, p_items jsonb, p_actor text DEFAULT 'customer') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE it record; c public.catalog_items%ROWTYPE; r record; need integer; take_qty integer; allocation jsonb := '[]';
BEGIN
 IF nullif(trim(p_order_id),'') IS NULL OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items)=0 THEN RAISE EXCEPTION 'Invalid reservation'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_order_id));
 IF EXISTS(SELECT 1 FROM inventory_reservations WHERE order_id=p_order_id AND status IN ('reserved','committed')) OR EXISTS(SELECT 1 FROM catalog_stock_reservations WHERE order_id=p_order_id AND status IN ('reserved','committed')) THEN RETURN jsonb_build_object('ok',true,'already',true); END IF;
 IF EXISTS(SELECT 1 FROM inventory_reservations WHERE order_id=p_order_id AND status='released') OR EXISTS(SELECT 1 FROM catalog_stock_reservations WHERE order_id=p_order_id AND status='released') THEN RAISE EXCEPTION 'Reservation already released; start a new order'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items) x WHERE nullif(x->>'product_id','') IS NULL OR coalesce((x->>'quantity')::numeric,0)<=0 OR (x->>'quantity')::numeric<>trunc((x->>'quantity')::numeric)) THEN RAISE EXCEPTION 'Invalid product quantity'; END IF;
 FOR it IN SELECT x->>'product_id' pid,sum((x->>'quantity')::integer)::integer qty FROM jsonb_array_elements(p_items) x GROUP BY 1 ORDER BY 1 LOOP
  SELECT * INTO c FROM catalog_items WHERE id=it.pid FOR UPDATE;
  IF NOT FOUND OR c.is_deleted OR NOT c.is_active OR c.price<=0 OR (c.expiry_date IS NOT NULL AND c.expiry_date<(now() AT TIME ZONE 'Asia/Kolkata')::date) THEN RAISE EXCEPTION 'Out of stock: % is unavailable',it.pid; END IF;
  IF c.max_per_order IS NOT NULL AND it.qty>c.max_per_order THEN RAISE EXCEPTION 'Maximum quantity for % is %',c.name,c.max_per_order; END IF;
  IF EXISTS(SELECT 1 FROM inventory_items WHERE product_id=it.pid) THEN
   need:=it.qty;
   FOR r IN SELECT i.* FROM inventory_items i JOIN partner_markets m ON m.id=i.market_id WHERE i.product_id=it.pid AND m.is_active AND (i.expiry_date IS NULL OR i.expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date) ORDER BY i.id FOR UPDATE OF i LOOP
    EXIT WHEN need=0;
    take_qty:=least(need,greatest(0,r.current_stock-r.reserved_stock));
    IF take_qty=0 THEN CONTINUE; END IF;
    UPDATE inventory_items SET reserved_stock=reserved_stock+take_qty,updated_at=now() WHERE id=r.id;
    INSERT INTO inventory_reservations(order_id,market_id,product_id,quantity) VALUES(p_order_id,r.market_id,it.pid,take_qty);
    INSERT INTO inventory_transactions(inventory_item_id,market_id,product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(r.id,r.market_id,it.pid,c.name,r.current_stock,r.current_stock,r.reserved_stock,r.reserved_stock+take_qty,'reserve',p_order_id,p_actor);
    allocation:=allocation||jsonb_build_object('product_id',it.pid,'market_id',r.market_id,'quantity',take_qty);
    need:=need-take_qty;
   END LOOP;
   IF need>0 THEN RAISE EXCEPTION 'Out of stock: % (short by %)',c.name,need; END IF;
  ELSE
   IF c.stock-c.reserved_stock<it.qty THEN RAISE EXCEPTION 'Out of stock: % (only % available)',c.name,greatest(0,c.stock-c.reserved_stock); END IF;
   UPDATE catalog_items SET reserved_stock=reserved_stock+it.qty,updated_at=now() WHERE id=it.pid;
   INSERT INTO catalog_stock_reservations(order_id,product_id,quantity) VALUES(p_order_id,it.pid,it.qty);
   INSERT INTO inventory_transactions(product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(it.pid,c.name,c.stock,c.stock,c.reserved_stock,c.reserved_stock+it.qty,'reserve',p_order_id,p_actor);
   allocation:=allocation||jsonb_build_object('product_id',it.pid,'market_id',c.market_id,'quantity',it.qty);
  END IF;
 END LOOP;
 RETURN jsonb_build_object('ok',true,'allocations',allocation);
END $$;

CREATE OR REPLACE FUNCTION public.commit_inventory(p_order_id text,p_actor text DEFAULT 'system') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; v record;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_order_id));
 FOR r IN SELECT * FROM inventory_reservations WHERE order_id=p_order_id AND status='reserved' ORDER BY product_id,market_id FOR UPDATE LOOP
  SELECT * INTO v FROM inventory_items WHERE market_id=r.market_id AND product_id=r.product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reserved inventory missing'; END IF;
  IF v.current_stock<r.quantity OR v.reserved_stock<r.quantity THEN RAISE EXCEPTION 'Stock mismatch'; END IF;
  UPDATE inventory_items SET current_stock=current_stock-r.quantity,reserved_stock=reserved_stock-r.quantity,sold_qty=sold_qty+r.quantity,updated_at=now() WHERE id=v.id;
  INSERT INTO inventory_transactions(inventory_item_id,market_id,product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(v.id,v.market_id,v.product_id,v.product_name,v.current_stock,v.current_stock-r.quantity,v.reserved_stock,v.reserved_stock-r.quantity,'deliver',p_order_id,p_actor);
  UPDATE inventory_reservations SET status='committed',updated_at=now() WHERE id=r.id;
 END LOOP;
 FOR r IN SELECT * FROM catalog_stock_reservations WHERE order_id=p_order_id AND status='reserved' ORDER BY product_id FOR UPDATE LOOP
  SELECT * INTO v FROM catalog_items WHERE id=r.product_id FOR UPDATE;
  IF NOT FOUND OR v.stock<r.quantity OR v.reserved_stock<r.quantity THEN RAISE EXCEPTION 'Catalog stock mismatch'; END IF;
  UPDATE catalog_items SET stock=stock-r.quantity,reserved_stock=reserved_stock-r.quantity,sold_qty=sold_qty+r.quantity,updated_at=now() WHERE id=r.product_id;
  INSERT INTO inventory_transactions(product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(v.id,v.name,v.stock,v.stock-r.quantity,v.reserved_stock,v.reserved_stock-r.quantity,'deliver',p_order_id,p_actor);
  UPDATE catalog_stock_reservations SET status='committed',updated_at=now() WHERE id=r.id;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.release_inventory(p_order_id text,p_actor text DEFAULT 'system') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; v record;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('stock:'||p_order_id));
 FOR r IN SELECT * FROM inventory_reservations WHERE order_id=p_order_id AND status='reserved' ORDER BY product_id,market_id FOR UPDATE LOOP
  SELECT * INTO v FROM inventory_items WHERE market_id=r.market_id AND product_id=r.product_id FOR UPDATE;
  IF NOT FOUND OR v.reserved_stock<r.quantity THEN RAISE EXCEPTION 'Reserved inventory mismatch'; END IF;
  UPDATE inventory_items SET reserved_stock=reserved_stock-r.quantity,updated_at=now() WHERE id=v.id;
  INSERT INTO inventory_transactions(inventory_item_id,market_id,product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(v.id,v.market_id,v.product_id,v.product_name,v.current_stock,v.current_stock,v.reserved_stock,v.reserved_stock-r.quantity,'release',p_order_id,p_actor);
  UPDATE inventory_reservations SET status='released',updated_at=now() WHERE id=r.id;
 END LOOP;
 FOR r IN SELECT * FROM catalog_stock_reservations WHERE order_id=p_order_id AND status='reserved' ORDER BY product_id FOR UPDATE LOOP
  SELECT * INTO v FROM catalog_items WHERE id=r.product_id FOR UPDATE;
  IF NOT FOUND OR v.reserved_stock<r.quantity THEN RAISE EXCEPTION 'Catalog reservation mismatch'; END IF;
  UPDATE catalog_items SET reserved_stock=reserved_stock-r.quantity,updated_at=now() WHERE id=r.product_id;
  INSERT INTO inventory_transactions(product_id,product_name,old_quantity,new_quantity,old_reserved,new_reserved,reason,order_id,actor) VALUES(v.id,v.name,v.stock,v.stock,v.reserved_stock,v.reserved_stock-r.quantity,'release',p_order_id,p_actor);
  UPDATE catalog_stock_reservations SET status='released',updated_at=now() WHERE id=r.id;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.validate_physical_stock() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE physical integer;
BEGIN
 IF TG_TABLE_NAME='catalog_items' THEN physical:=NEW.stock; ELSE physical:=NEW.current_stock; END IF;
 IF physical<0 OR NEW.reserved_stock<0 OR NEW.reserved_stock>physical OR physical>1000000 THEN RAISE EXCEPTION 'Physical stock must cover reserved stock and be between 0 and 1000000'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_catalog_physical_stock BEFORE INSERT OR UPDATE ON public.catalog_items FOR EACH ROW EXECUTE FUNCTION public.validate_physical_stock();
CREATE TRIGGER validate_warehouse_physical_stock BEFORE INSERT OR UPDATE ON public.inventory_items FOR EACH ROW EXECUTE FUNCTION public.validate_physical_stock();

CREATE OR REPLACE FUNCTION public.sync_order_stock_lifecycle() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status THEN
  IF NEW.status='delivered' THEN PERFORM public.commit_inventory(NEW.id,'order_status');
  ELSIF NEW.status='cancelled' THEN PERFORM public.release_inventory(NEW.id,'order_status'); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sync_order_stock_lifecycle AFTER UPDATE ON public.app_orders FOR EACH ROW EXECUTE FUNCTION public.sync_order_stock_lifecycle();

-- Rollback-only contract checks; no test products or changed stock survive this block.
DO $$
DECLARE before_stock integer; before_reserved integer; after_stock integer;
BEGIN
 BEGIN
  SELECT stock,reserved_stock INTO before_stock,before_reserved FROM catalog_items WHERE id='p7';
  PERFORM reserve_inventory('__inventory_contract_reserve', '[{"product_id":"p7","quantity":1}]'::jsonb,'test');
  PERFORM reserve_inventory('__inventory_contract_reserve', '[{"product_id":"p7","quantity":1}]'::jsonb,'test');
  IF (SELECT reserved_stock FROM catalog_items WHERE id='p7')<>before_reserved+1 THEN RAISE EXCEPTION 'Idempotent reserve check failed'; END IF;
  PERFORM release_inventory('__inventory_contract_reserve','test');
  PERFORM release_inventory('__inventory_contract_reserve','test');
  IF (SELECT reserved_stock FROM catalog_items WHERE id='p7')<>before_reserved THEN RAISE EXCEPTION 'Release check failed'; END IF;
  PERFORM reserve_inventory('__inventory_contract_commit', '[{"product_id":"p7","quantity":1}]'::jsonb,'test');
  PERFORM commit_inventory('__inventory_contract_commit','test');
  PERFORM commit_inventory('__inventory_contract_commit','test');
  SELECT stock INTO after_stock FROM catalog_items WHERE id='p7';
  IF after_stock<>before_stock-1 THEN RAISE EXCEPTION 'Idempotent commit check failed'; END IF;
  BEGIN
   PERFORM reserve_inventory('__inventory_contract_over', '[{"product_id":"p7","quantity":1000000}]'::jsonb,'test');
   RAISE EXCEPTION USING ERRCODE='ZT002',MESSAGE='Oversell prevention check failed';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  RAISE EXCEPTION USING ERRCODE='ZT001',MESSAGE='Rollback successful inventory contract checks';
 EXCEPTION WHEN SQLSTATE 'ZT001' THEN NULL;
 END;
END $$;