-- Dry run of 20261216130000_payroll_undo_withholding_status.sql against production.
-- build: this prologue + the migration + the epilogue. Uses Colegio Demo's test voucher
-- (20261100000001, declared as PRUEBA-DECL-1): marks it remitted, undoes twice (→ declared → issued),
-- and tries it without a reason, as a teacher of the same school and as anon. The epilogue ALWAYS
-- raises, so everything is rolled back; read the results from the error message.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
create temp table dryrun_result (k text, v text) on commit drop;
grant all on dryrun_result to authenticated, anon;
