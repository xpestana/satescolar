-- Reminder days of their own for some clients (/admin/clientes/:id).
-- NULL (default) = the general days of client_billing_settings.reminder_days, so every existing
-- client keeps receiving reminders exactly as before. An empty array = no automatic reminders.
ALTER TABLE public.client_accounts
  ADD COLUMN IF NOT EXISTS reminder_days integer[];

ALTER TABLE public.client_accounts
  DROP CONSTRAINT IF EXISTS client_accounts_reminder_days_check;
ALTER TABLE public.client_accounts
  ADD CONSTRAINT client_accounts_reminder_days_check
  CHECK (
    reminder_days IS NULL
    OR reminder_days <@ ARRAY[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28]
  );

COMMENT ON COLUMN public.client_accounts.reminder_days IS
  'Días del mes del recordatorio propio de este cliente; NULL = días generales de client_billing_settings.';
