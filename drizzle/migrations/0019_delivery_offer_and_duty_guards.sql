CREATE UNIQUE INDEX IF NOT EXISTS delivery_assignments_one_offer_driver ON public.delivery_assignments(driver_id) WHERE status='OFFERED';
CREATE OR REPLACE FUNCTION public.offer_delivery_order(p_order text,p_driver text,p_pickup jsonb,p_drop jsonb,p_distance double precision) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE offer_id uuid; attempts integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('kartogo_dispatch'));
 PERFORM 1 FROM delivery_partners WHERE driver_id=p_driver AND online AND status IN ('ONLINE','AVAILABLE') AND active_order_id IS NULL AND last_location_at>=now()-interval '90 seconds' AND current_latitude IS NOT NULL AND current_longitude IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rider unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM delivery_assignments WHERE driver_id=p_driver AND status IN ('OFFERED','ACCEPTED')) THEN RAISE EXCEPTION 'Rider already assigned or offered'; END IF;
 PERFORM 1 FROM app_orders WHERE id=p_order AND status='packed' AND delivery_boy_id IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM delivery_assignments WHERE order_id=p_order AND status IN ('OFFERED','ACCEPTED')) THEN RAISE EXCEPTION 'Order already offered'; END IF;
 SELECT coalesce(max(attempt),0)+1 INTO attempts FROM delivery_assignments WHERE order_id=p_order;
 INSERT INTO delivery_assignments(order_id,driver_id,status,attempt,distance_meters,pickup_latitude,pickup_longitude,drop_latitude,drop_longitude,expires_at) VALUES(p_order,p_driver,'OFFERED',attempts,p_distance,(p_pickup->>'lat')::float8,(p_pickup->>'lng')::float8,(p_drop->>'lat')::float8,(p_drop->>'lng')::float8,now()+interval '20 seconds') RETURNING id INTO offer_id;
 RETURN offer_id;
END $$;
REVOKE ALL ON FUNCTION public.offer_delivery_order(text,text,jsonb,jsonb,double precision) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.offer_delivery_order(text,text,jsonb,jsonb,double precision) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_offered_delivery_trip(p_driver text,p_orders text[],p_stops jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('kartogo_dispatch'));
 IF NOT EXISTS(SELECT 1 FROM delivery_assignments WHERE order_id=p_orders[1] AND driver_id=p_driver AND status='OFFERED' AND expires_at>now()) THEN RAISE EXCEPTION 'Offer expired or unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM delivery_assignments WHERE order_id=ANY(p_orders) AND status='OFFERED' AND driver_id<>p_driver) THEN RAISE EXCEPTION 'Order offered to another rider'; END IF;
 RETURN public.claim_delivery_trip(p_driver,p_orders,p_stops);
END $$;
REVOKE ALL ON FUNCTION public.claim_offered_delivery_trip(text,text[],jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_offered_delivery_trip(text,text[],jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.guard_delivery_duty() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.status IN ('OFFLINE','BREAK') AND (NEW.active_order_id IS NOT NULL OR EXISTS(SELECT 1 FROM app_orders WHERE delivery_boy_id=NEW.driver_id AND status NOT IN ('delivered','cancelled')) OR EXISTS(SELECT 1 FROM delivery_trips WHERE driver_id=NEW.driver_id AND status='active')) THEN RAISE EXCEPTION 'Finish active deliveries before changing duty'; END IF;
 IF NEW.status='OFFLINE' THEN NEW.online:=false; ELSE NEW.online:=true; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_delivery_duty BEFORE UPDATE OF status,online,active_order_id ON public.delivery_partners FOR EACH ROW EXECUTE FUNCTION public.guard_delivery_duty();