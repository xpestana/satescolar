-- Dry run of 20261213120000_h2_policies_private_helpers.sql against production, in two calls:
--   before: prologue + "select pg_temp.run_all(1);" + epilogue  (no schema change, no table locks)
--   after:  prologue + migration + "select pg_temp.run_all(2);" + epilogue
-- run_all measures the load-test queries per persona (EXPLAIN ANALYZE as that user, best of two)
-- and runs write probes (no-op UPDATEs a user should or should not be allowed to make). The
-- epilogue ALWAYS raises an exception, so everything is rolled back; read the result from it.
-- Expected: every probe gives the same row count in both calls; queries much cheaper after;
--   anon_definer=0, authenticated_userid_fns=0 (after), private_anon=0, policies=538, leftovers=0.
-- lock_timeout keeps the migration from queueing behind app queries (a queued ACCESS EXCLUSIVE
-- lock would block every later reader of that table).
begin;
set local lock_timeout = '5s';
set local statement_timeout = '110s';
create temp table dryrun_result (step int, k text, v numeric) on commit drop;
grant all on dryrun_result to authenticated, anon;

create function pg_temp.act_as(_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.bench(_step int, _who text, _uid uuid, _sql text) returns void language plpgsql as $$
declare j json; best numeric; hit numeric; i int;
begin
  perform pg_temp.act_as(_uid);
  for i in 1..2 loop  -- best of two: the first run warms the cache
    execute 'explain (analyze, buffers, format json) ' || _sql into j;
    if best is null or (j->0->>'Execution Time')::numeric < best then
      best := (j->0->>'Execution Time')::numeric;
      hit := (j->0->'Plan'->>'Shared Hit Blocks')::numeric;
    end if;
  end loop;
  execute 'reset role';
  insert into dryrun_result values (_step, _who || '.ms', round(best, 1)), (_step, _who || '.blocks', hit);
end $$;

-- No-op UPDATE of one row as a user: how many rows the policies let through.
create function pg_temp.probe(_step int, _who text, _uid uuid, _table text, _id uuid) returns void language plpgsql as $$
declare n int;
begin
  if _id is null then
    insert into dryrun_result values (_step, 'probe.' || _who || '.missing_row', -1);
    return;
  end if;
  perform pg_temp.act_as(_uid);
  begin
    execute format('update public.%I set id = id where id = $1', _table) using _id;
    get diagnostics n = row_count;
  exception when others then
    n := -2;  -- error (e.g. permission denied)
  end;
  execute 'reset role';
  insert into dryrun_result values (_step, 'probe.' || _who, n);
end $$;

create function pg_temp.run_all(_step int) returns void language plpgsql as $$
declare
  staff uuid := '709064e4-9a70-4de7-b01f-0403f02acedd';      -- sub-user, Colegio Demo
  teacher_a uuid := '6e4b0281-8545-45a2-a073-c8e702b739bb';  -- owns assignment a9b3a5be
  teacher_b uuid := 'ab15b3a6-1260-4584-b7d8-6e25d074dcbd';
  rep_demo uuid := '857d1b23-bfa9-4793-9d2f-7f67bb127264';
  rep_mlk uuid := '5e5c2bfe-4cfe-4a68-a5b9-31d82b2cc2e2';
  owner_mlk uuid := '9213d932-197c-4b8d-aac0-397a5bbe5d37';
  owner_pcv uuid := '1d692ebc-489a-4752-8446-529e5bd190ce';
  sc text := 'd743589d-6a26-474e-8cad-873909885851';
  yr text := '83f2890a-4f10-4faf-b8af-8f2847c5f1e5';
  asg uuid := 'a9b3a5be-bb3f-4ada-b16a-da105ffcef8c';
  mlk uuid := '1364bf4c-3825-4b1a-b795-636a19089ed7';
  pcv uuid;
  grade_row uuid; other_grade uuid; mlk_family uuid; demo_family uuid; rep_mlk_family uuid;
  rep_mlk_student uuid; pcv_islr uuid; demo_islr uuid; post_row uuid; other_post uuid;
begin
  -- Rows for the probes (read as postgres).
  select id into grade_row from public.student_grades where assignment_id = asg limit 1;
  select g.id into other_grade from public.student_grades g join public.subject_teacher_assignments s on s.id = g.assignment_id
    where s.school_id = sc::uuid and s.id <> asg and s.teacher_id is distinct from (select id from public.teachers where user_id = teacher_a limit 1) limit 1;
  select fs.family_id into mlk_family from public.family_schools fs where fs.school_id = mlk limit 1;
  select fs.family_id into demo_family from public.family_schools fs where fs.school_id = sc::uuid limit 1;
  select id into rep_mlk_family from public.families where user_id = rep_mlk limit 1;
  select s.id into rep_mlk_student from public.students s where s.family_id = rep_mlk_family limit 1;
  select school_id into pcv from public.user_roles where user_id = owner_pcv and role = 'school' limit 1;
  select id into pcv_islr from public.payroll_islr_concepts where school_id = pcv limit 1;
  select id into demo_islr from public.payroll_islr_concepts where school_id = sc::uuid limit 1;
  select id into post_row from public.classroom_posts where assignment_id in
    (select s.id from public.subject_teacher_assignments s join public.teachers t on t.id = s.teacher_id where t.user_id = teacher_a) limit 1;
  select id into other_post from public.classroom_posts where assignment_id not in
    (select s.id from public.subject_teacher_assignments s join public.teachers t on t.id = s.teacher_id where t.user_id = teacher_a) limit 1;

  perform pg_temp.probe(_step, 'teacher_a.own_grade', teacher_a, 'student_grades', grade_row);
  perform pg_temp.probe(_step, 'teacher_a.other_grade', teacher_a, 'student_grades', other_grade);
  perform pg_temp.probe(_step, 'teacher_b.grade_of_a', teacher_b, 'student_grades', grade_row);
  perform pg_temp.probe(_step, 'rep_demo.grade', rep_demo, 'student_grades', grade_row);
  perform pg_temp.probe(_step, 'staff.grade', staff, 'student_grades', grade_row);
  perform pg_temp.probe(_step, 'owner_mlk.mlk_family', owner_mlk, 'families', mlk_family);
  perform pg_temp.probe(_step, 'owner_mlk.demo_family', owner_mlk, 'families', demo_family);
  perform pg_temp.probe(_step, 'staff.demo_family', staff, 'families', demo_family);
  perform pg_temp.probe(_step, 'rep_mlk.own_family', rep_mlk, 'families', rep_mlk_family);
  perform pg_temp.probe(_step, 'rep_demo.mlk_family', rep_demo, 'families', rep_mlk_family);
  perform pg_temp.probe(_step, 'rep_mlk.own_student', rep_mlk, 'students', rep_mlk_student);
  perform pg_temp.probe(_step, 'owner_mlk.own_student', owner_mlk, 'students', rep_mlk_student);
  perform pg_temp.probe(_step, 'staff.mlk_student', staff, 'students', rep_mlk_student);
  perform pg_temp.probe(_step, 'owner_pcv.pcv_islr', owner_pcv, 'payroll_islr_concepts', pcv_islr);
  perform pg_temp.probe(_step, 'staff.demo_islr', staff, 'payroll_islr_concepts', demo_islr);
  perform pg_temp.probe(_step, 'owner_mlk.pcv_islr', owner_mlk, 'payroll_islr_concepts', pcv_islr);
  perform pg_temp.probe(_step, 'teacher_a.own_post', teacher_a, 'classroom_posts', post_row);
  perform pg_temp.probe(_step, 'teacher_a.other_post', teacher_a, 'classroom_posts', other_post);
  perform pg_temp.probe(_step, 'rep_demo.post', rep_demo, 'classroom_posts', post_row);

  -- Load-test queries (scripts/load/load-test.mjs) and the costliest reads measured on 2026-12-13.
  perform pg_temp.bench(_step, 'staff.schools', staff, format('select id, name, logo_url from public.schools where id = %L', sc));
  perform pg_temp.bench(_step, 'staff.school_years', staff, format('select * from public.school_years where school_id = %L', sc));
  perform pg_temp.bench(_step, 'staff.school_subjects', staff, format('select * from public.school_subjects where school_id = %L', sc));
  perform pg_temp.bench(_step, 'staff.students', staff, format('select ss.student_id, s.* from public.student_schools ss join public.students s on s.id = ss.student_id where ss.school_id = %L', sc));
  perform pg_temp.bench(_step, 'staff.final_grades', staff, format('select * from public.final_grades where school_id = %L and momento = 0', sc));
  perform pg_temp.bench(_step, 'staff.balances', staff, format('select * from public.student_concept_balances where school_id = %L and school_year_id = %L', sc, yr));
  perform pg_temp.bench(_step, 'staff.families', staff, 'select * from public.families');
  perform pg_temp.bench(_step, 'staff.enrollments', staff, format('select * from public.enrollments where school_id = %L and school_year_id = %L', sc, yr));
  perform pg_temp.bench(_step, 'teacher.schools', teacher_a, format('select id, name, logo_url from public.schools where id = %L', sc));
  perform pg_temp.bench(_step, 'teacher.school_years', teacher_a, format('select * from public.school_years where school_id = %L', sc));
  perform pg_temp.bench(_step, 'teacher.assignments', teacher_a, 'select sta.*, ss.* from public.subject_teacher_assignments sta left join public.school_subjects ss on ss.id = sta.subject_id');
  perform pg_temp.bench(_step, 'teacher.grades', teacher_a, format('select * from public.student_grades where assignment_id = %L', asg));
  perform pg_temp.bench(_step, 'rep.schools', rep_demo, format('select id, name, logo_url from public.schools where id = %L', sc));
  perform pg_temp.bench(_step, 'rep.school_years', rep_demo, format('select * from public.school_years where school_id = %L', sc));
  perform pg_temp.bench(_step, 'rep.students', rep_demo, 'select * from public.students');
  perform pg_temp.bench(_step, 'rep.balances', rep_demo, format('select * from public.student_concept_balances where school_year_id = %L', yr));
  perform pg_temp.bench(_step, 'rep.teachers', rep_demo, 'select * from public.teachers');
  perform pg_temp.bench(_step, 'rep_mlk.students', rep_mlk, 'select * from public.students');
end $$;

