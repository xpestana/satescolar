-- Dry run of 20261216120000_payroll_edit_delete_payments.sql against production.
-- build: this prologue + the migration + the epilogue. Runs as El Buen Maestro's owner on a throwaway
-- supplier payment (invoice DRYRUN-…): register, pay, try to delete an issued withholding directly,
-- edit the paid payment, delete it with a wrong word and with ELIMINAR, and the same calls by a
-- teacher of another school and by anon. The epilogue ALWAYS raises, so everything is rolled back;
-- read the results from the error message.
-- Expected: locked_direct_delete=WITHHOLDING_LOCKED, edited status=paid with the same VAT number and
--   paid_at, new withheld 150, one 'edited' audit row and no new 'paid' row, wrong_word=INVALID_PAYMENT,
--   teacher refused, anon refused, after delete: payment gone, vat seq back to its value before paying.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
create temp table dryrun_result (k text, v text) on commit drop;
grant all on dryrun_result to authenticated, anon;
