CREATE OR REPLACE FUNCTION public.guard_customer_referral_field()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF current_user NOT IN ('postgres','service_role','supabase_admin') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.referred_by IS NOT NULL THEN
        RAISE EXCEPTION 'Referral attribution requires verified server access';
      END IF;
    ELSIF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
      RAISE EXCEPTION 'Referral attribution requires verified server access';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_customer_referral_field ON public.customers;
CREATE TRIGGER guard_customer_referral_field
BEFORE INSERT OR UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.guard_customer_referral_field();