-- Signature and stamp of the withholding agent, printed on the IVA and ISLR vouchers so the school
-- doesn't have to sign and stamp each one by hand. Optional, per school: a public image URL (S3).
-- Managed with the existing "Config manages payroll_tax_settings" policy (payroll.config).

ALTER TABLE public.payroll_tax_settings
  ADD COLUMN IF NOT EXISTS signature_stamp_url text;
