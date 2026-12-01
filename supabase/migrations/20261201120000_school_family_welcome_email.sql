-- Per-school switch for the welcome email sent when a family is created.
-- New schools often register families with placeholder addresses; mailing them bounces
-- and hurts the sender reputation. The school turns it off from the "Agregar Familia"
-- modal and it stays off until the school turns it back on.

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS send_family_welcome_email boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.schools.send_family_welcome_email IS
  'Send the welcome email (with credentials) when the school creates a family. Toggled from the Add Family modal.';
