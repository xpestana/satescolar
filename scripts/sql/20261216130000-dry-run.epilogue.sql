
create function pg_temp.act_as(_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.state() returns text language sql as $$
  select status || ' decl=' || coalesce(declared_at::text, '-') || '/' || coalesce(declaration_ref, '-')
         || ' rem=' || coalesce(remitted_at::text, '-') || '/' || coalesce(remittance_ref, '-')
    from public.payroll_withholdings where id = '7c72b0c5-7ec7-455a-b52b-7a3d098f5cfe';
$$;

create function pg_temp.run() returns void language plpgsql as $$
declare
  school uuid := 'd743589d-6a26-474e-8cad-873909885851';
  wh uuid[] := array['7c72b0c5-7ec7-455a-b52b-7a3d098f5cfe']::uuid[];
  owner uuid := 'ee096821-65f4-4b7d-af3c-d77406b7ccca';  -- who declared it
  teacher uuid := '6e4b0281-8545-45a2-a073-c8e702b739bb';
begin
  insert into dryrun_result values ('0_start', pg_temp.state());
  perform pg_temp.act_as(owner);
  perform public.set_payroll_withholdings_status(school, wh, 'remitted', '2026-11-20', 'REF-ENTERO');
  insert into dryrun_result values ('1_remitted', pg_temp.state());

  begin
    perform public.undo_payroll_withholdings_status(school, wh, '  ');
    insert into dryrun_result values ('2_no_reason', 'UNDONE (bad)');
  exception when others then insert into dryrun_result values ('2_no_reason', split_part(sqlerrm, ':', 1));
  end;
  execute 'reset role';

  perform pg_temp.act_as(teacher);
  begin
    perform public.undo_payroll_withholdings_status(school, wh, 'x');
    insert into dryrun_result values ('3_teacher', 'UNDONE (bad)');
  exception when others then insert into dryrun_result values ('3_teacher', split_part(sqlerrm, ':', 1));
  end;
  execute 'reset role';

  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin
    perform public.undo_payroll_withholdings_status(school, wh, 'x');
    insert into dryrun_result values ('4_anon', 'UNDONE (bad)');
  exception when others then insert into dryrun_result values ('4_anon', sqlstate);
  end;
  execute 'reset role';

  perform pg_temp.act_as(owner);
  insert into dryrun_result values ('5_undo_count', public.undo_payroll_withholdings_status(school, wh, 'Se marcó enterada por error')::text);
  insert into dryrun_result values ('5_after_undo', pg_temp.state());
  perform public.undo_payroll_withholdings_status(school, wh, 'Se marcó declarada por error');
  insert into dryrun_result values ('6_after_undo', pg_temp.state());
  begin
    perform public.undo_payroll_withholdings_status(school, wh, 'otra vez');
    insert into dryrun_result values ('7_issued_again', 'UNDONE (bad)');
  exception when others then insert into dryrun_result values ('7_issued_again', split_part(sqlerrm, ':', 1));
  end;
  execute 'reset role';
  insert into dryrun_result values ('8_audit_rows', (select count(*) from public.payroll_audit_log where school_id = school and action = 'withholdings_status_undone' and detail->'before'->0->>'status' is not null)::text);
  insert into dryrun_result values ('9_anon_executable_definer', (
    select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
       and has_function_privilege('anon', p.oid, 'execute'))::text);
end $$;

select pg_temp.run();

do $$
declare msg text;
begin
  select string_agg(k || '=' || v, E'\n' order by k) into msg from dryrun_result;
  raise exception E'DRY RUN (rolled back)\n%', msg;
end $$;
