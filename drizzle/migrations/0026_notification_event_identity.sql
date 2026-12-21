ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS event_key text;
CREATE UNIQUE INDEX IF NOT EXISTS notifications_event_identity ON public.notifications(user_phone,event_key) WHERE event_key IS NOT NULL;
DROP INDEX IF EXISTS public.idx_notifications_dedupe;
CREATE UNIQUE INDEX idx_notifications_dedupe ON public.notifications(user_phone,order_id,notification_type) WHERE order_id IS NOT NULL AND event_key IS NULL;
COMMENT ON COLUMN public.notifications.event_key IS 'Event identity for idempotent operational delivery; separate events may share order and type.';