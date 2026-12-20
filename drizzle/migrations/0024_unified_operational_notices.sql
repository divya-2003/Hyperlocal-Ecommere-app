ALTER TABLE public.inventory_notifications ADD COLUMN IF NOT EXISTS source_key text;
CREATE UNIQUE INDEX IF NOT EXISTS inventory_notifications_source_key ON public.inventory_notifications(source_key) WHERE source_key IS NOT NULL;
COMMENT ON COLUMN public.inventory_notifications.source_key IS 'Stable operational event identity; repeated processing reuses the same in-app notice.';
CREATE OR REPLACE FUNCTION public.record_operational_notice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE v_key text; v_kind text; v_title text; v_body text; v_order text; v_product text; v_level text; v_old_level text; BEGIN
IF TG_TABLE_NAME='app_orders' THEN
IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
v_key:='order:'||NEW.id||':'||NEW.status;v_kind:='orders';v_title:='Grocery order '||replace(NEW.status,'_',' ');v_body:='Order '||NEW.id||' changed to '||replace(NEW.status,'_',' ');v_order:=NEW.id;
ELSIF TG_TABLE_NAME='service_orders' THEN
IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.kitchen_status IS NOT DISTINCT FROM OLD.kitchen_status THEN RETURN NEW; END IF;
v_key:='service:'||NEW.id::text||':'||NEW.status||':'||coalesce(NEW.kitchen_status,'');v_kind:='orders';v_title:=NEW.kind||' order updated';v_body:='Order '||NEW.order_code||': '||NEW.status||coalesce(' · kitchen '||NEW.kitchen_status,'');v_order:=NEW.id::text;
ELSIF TG_TABLE_NAME='mp_bookings' THEN
IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.appointment_status IS NOT DISTINCT FROM OLD.appointment_status THEN RETURN NEW; END IF;
v_key:='booking:'||NEW.id::text||':'||NEW.status||':'||coalesce(NEW.appointment_status,'');v_kind:='bookings';v_title:='Partner booking updated';v_body:=NEW.booking_code||': '||NEW.status;v_order:=NEW.id::text;
ELSIF TG_TABLE_NAME='partner_applications' THEN
IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
v_key:='application:'||NEW.id::text||':'||coalesce(NEW.status,'pending');v_kind:='partners';v_title:='Partner application';v_body:=NEW.business_name||' · '||coalesce(NEW.status,'pending');
ELSIF TG_TABLE_NAME='inventory_alerts' THEN
IF NEW.status<>'open' OR (TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status) THEN RETURN NEW; END IF;
v_key:='warehouse-alert:'||NEW.id::text;v_kind:='inventory';v_title:=replace(NEW.alert_type,'_',' ');v_body:=NEW.product_name||' · available stock '||NEW.current_stock;v_product:=NEW.product_id;
ELSIF TG_TABLE_NAME='catalog_items' THEN
IF NOT NEW.is_active OR NEW.is_deleted OR EXISTS(SELECT 1 FROM public.inventory_items WHERE product_id=NEW.id) THEN RETURN NEW; END IF;
v_level:=CASE WHEN NEW.stock-NEW.reserved_stock<=0 THEN 'out' WHEN NEW.stock-NEW.reserved_stock<=NEW.low_stock_threshold THEN 'low' ELSE 'healthy' END;
IF TG_OP='UPDATE' THEN v_old_level:=CASE WHEN OLD.stock-OLD.reserved_stock<=0 THEN 'out' WHEN OLD.stock-OLD.reserved_stock<=OLD.low_stock_threshold THEN 'low' ELSE 'healthy' END; IF v_level=v_old_level AND OLD.is_active=NEW.is_active THEN RETURN NEW; END IF; END IF;
IF v_level='healthy' THEN RETURN NEW; END IF;
v_key:='catalog:'||NEW.id||':'||v_level||':'||NEW.updated_at::text;v_kind:='inventory';v_title:=CASE WHEN v_level='out' THEN 'Out of stock' ELSE 'Low stock' END;v_body:=NEW.name||' · available stock '||(NEW.stock-NEW.reserved_stock)::text;v_product:=NEW.id;
END IF;
IF v_key IS NOT NULL THEN INSERT INTO public.inventory_notifications(audience,title,body,kind,order_id,product_id,read,source_key) VALUES('admin',v_title,v_body,v_kind,v_order,v_product,false,v_key) ON CONFLICT(source_key) WHERE source_key IS NOT NULL DO NOTHING; END IF;
RETURN NEW; END $$;
CREATE TRIGGER app_orders_operational_notices AFTER INSERT OR UPDATE OF status ON public.app_orders FOR EACH ROW EXECUTE FUNCTION public.record_operational_notice();
CREATE TRIGGER service_orders_operational_notices AFTER INSERT OR UPDATE OF status,kitchen_status ON public.service_orders FOR EACH ROW EXECUTE FUNCTION public.record_operational_notice();
CREATE TRIGGER mp_bookings_operational_notices AFTER INSERT OR UPDATE OF status,appointment_status ON public.mp_bookings FOR EACH ROW EXECUTE FUNCTION public.record_operational_notice();
CREATE TRIGGER partner_applications_operational_notices AFTER INSERT OR UPDATE OF status ON public.partner_applications FOR EACH ROW EXECUTE FUNCTION public.record_operational_notice();
CREATE TRIGGER inventory_alerts_operational_notices AFTER INSERT OR UPDATE OF status ON public.inventory_alerts FOR EACH ROW EXECUTE FUNCTION public.record_operational_notice();
CREATE TRIGGER catalog_stock_operational_notices AFTER INSERT OR UPDATE OF stock,reserved_stock,low_stock_threshold,is_active ON public.catalog_items FOR EACH ROW EXECUTE FUNCTION public.record_operational_notice();