
-- ===== probes =====
create function pg_temp.act_as(_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.payload(_base numeric, _withheld numeric, _voucher text) returns jsonb language sql as $$
  select jsonb_build_object(
    'school_id', '53c3395d-c6cf-435e-b416-7b3039d3d6a9',
    'period_id', '8259a2e2-f014-4aef-a591-be79abf0445f',
    'beneficiary_id', '8df0dfd5-ddd8-4c0e-9841-e623c7f185b0',
    'payment_kind', 'invoice', 'currency', 'VES', 'exchange_rate', 1, 'notes', 'dry run',
    'documents', jsonb_build_array(jsonb_build_object(
      'key', 'doc1', 'document_type', 'invoice', 'document_number', 'DRYRUN-20261216', 'control_number', 'DR-1',
      'issue_date', '2026-12-16', 'taxable_base', _base, 'vat_rate_pct', 16, 'vat_amount', _base * 0.16,
      'total_amount', _base * 1.16)),
    'withholdings', jsonb_build_array(jsonb_build_object(
      'key', 'doc1:vat', 'document_key', 'doc1', 'tax_type', 'vat', 'source', 'invoice',
      'base_ves', _base, 'rate_pct', 75, 'tax_amount_ves', _base * 0.16, 'withheld_ves', _withheld,
      'withheld_amount', _withheld, 'person_type', 'legal_domiciled', 'requested_voucher_number', _voucher)),
    'items', jsonb_build_array(
      jsonb_build_object('concept_kind', 'earning', 'description', 'Factura DRYRUN', 'amount', _base * 1.16, 'amount_ves', _base * 1.16),
      jsonb_build_object('concept_kind', 'deduction', 'description', 'Retención IVA 75 %', 'amount', _withheld,
                         'amount_ves', _withheld, 'withholding_key', 'doc1:vat')));
$$;

create function pg_temp.run() returns void language plpgsql as $$
declare
  owner uuid := 'c6a6d715-f867-4b9a-a0e9-b5778ce9eb1c';
  teacher uuid := '6e4b0281-8545-45a2-a073-c8e702b739bb';
  pid uuid; v text; seq_before bigint; paid_at_before timestamptz; r record; err text;
begin
  select next_vat_voucher_seq into seq_before from public.payroll_tax_settings where school_id = '53c3395d-c6cf-435e-b416-7b3039d3d6a9';
  insert into dryrun_result values ('seq_before', seq_before::text);

  perform pg_temp.act_as(owner);
  pid := public.register_payroll_payment_with_withholdings(pg_temp.payload(1000, 120, null));
  update public.payroll_payments set status = 'approved', approved_by = owner, approved_at = now() where id = pid;
  perform public.mark_payroll_payment_paid(pid, 'REF-DRYRUN', '2026-12-16');
  select voucher_number into v from public.payroll_withholdings where payment_id = pid and tax_type = 'vat';
  select paid_at into paid_at_before from public.payroll_payments where id = pid;
  insert into dryrun_result values ('paid_voucher', v);

  begin
    delete from public.payroll_withholdings where payment_id = pid;
    insert into dryrun_result values ('locked_direct_delete', 'DELETED (bad)');
  exception when others then insert into dryrun_result values ('locked_direct_delete', split_part(sqlerrm, ':', 1));
  end;

  -- Edit the paid payment: new base, same voucher number, new reference.
  perform public.edit_payroll_payment(pid, pg_temp.payload(1250, 150, v) || jsonb_build_object('payment_reference', 'REF-2', 'payment_date', '2026-12-16'));
  select p.status, p.payment_reference, p.net_amount_ves, p.paid_at = paid_at_before as same_paid_at,
         w.voucher_number, w.withheld_ves, w.status as wh_status,
         (select count(*) from public.payroll_audit_log a where a.payment_id = pid and a.action = 'edited') as edited_rows,
         (select count(*) from public.payroll_audit_log a where a.payment_id = pid and a.action = 'paid') as paid_rows
    into r
    from public.payroll_payments p join public.payroll_withholdings w on w.payment_id = p.id
   where p.id = pid;
  insert into dryrun_result values ('edited', row_to_json(r)::text);

  begin
    perform public.delete_payroll_payment(pid, 'BORRAR');
    insert into dryrun_result values ('wrong_word', 'DELETED (bad)');
  exception when others then insert into dryrun_result values ('wrong_word', split_part(sqlerrm, ':', 1));
  end;

  execute 'reset role';
  perform pg_temp.act_as(teacher);
  begin
    perform public.delete_payroll_payment(pid, 'ELIMINAR');
    insert into dryrun_result values ('teacher', 'DELETED (bad)');
  exception when others then insert into dryrun_result values ('teacher', split_part(sqlerrm, ':', 1));
  end;
  begin
    perform public.edit_payroll_payment(pid, pg_temp.payload(1, 0, null));
    insert into dryrun_result values ('teacher_edit', 'EDITED (bad)');
  exception when others then insert into dryrun_result values ('teacher_edit', split_part(sqlerrm, ':', 1));
  end;
  execute 'reset role';

  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin
    perform public.delete_payroll_payment(pid, 'ELIMINAR');
    insert into dryrun_result values ('anon', 'DELETED (bad)');
  exception when others then insert into dryrun_result values ('anon', sqlstate || ' ' || left(sqlerrm, 60));
  end;
  execute 'reset role';

  perform pg_temp.act_as(owner);
  perform public.delete_payroll_payment(pid, 'eliminar');
  execute 'reset role';
  insert into dryrun_result values ('after_delete_payment_rows', (select count(*) from public.payroll_payments where id = pid)::text);
  insert into dryrun_result values ('after_delete_withholding_rows', (select count(*) from public.payroll_withholdings where payment_id = pid)::text);
  insert into dryrun_result values ('after_delete_seq', (select next_vat_voucher_seq from public.payroll_tax_settings where school_id = '53c3395d-c6cf-435e-b416-7b3039d3d6a9')::text);
  insert into dryrun_result values ('deleted_audit_has_snapshot', (select count(*) from public.payroll_audit_log where action = 'deleted' and detail->>'payment_id' = pid::text and detail->'snapshot'->'payment' is not null)::text);
  insert into dryrun_result values ('anon_executable_definer', (
    select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
       and has_function_privilege('anon', p.oid, 'execute'))::text);
end $$;

select pg_temp.run();

do $$
declare msg text;
begin
  select string_agg(k || '=' || v, E'\n') into msg from dryrun_result;
  raise exception E'DRY RUN (rolled back)\n%', msg;
end $$;
