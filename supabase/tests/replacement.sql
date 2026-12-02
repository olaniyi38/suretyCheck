\set ON_ERROR_STOP on
begin;

do $$
declare
  test_case uuid := gen_random_uuid();
  test_status text;
begin
  insert into suretycheck.cases (id, record) values (test_case, '{}');
  insert into suretycheck.sureties (case_id, slot, record)
    values (test_case, 1, '{"lagId":"test-id","status":"awaiting_surety"}');

  foreach test_status in array array['declined', 'rejected', 'handed_off'] loop
    update suretycheck.sureties
      set record = jsonb_set(record, '{status}', to_jsonb(test_status))
      where case_id = test_case and slot = 1;

    if (select replaceable from suretycheck.sureties where case_id = test_case and slot = 1) is not true then
      raise exception '% should allow replacement', test_status;
    end if;

    insert into suretycheck.sureties (case_id, slot, record)
      values (test_case, 2, '{"lagId":"test-id","status":"awaiting_surety"}');

    begin
      update suretycheck.sureties
        set record = jsonb_set(record, '{status}', '"awaiting_surety"')
        where case_id = test_case and slot = 1;
      raise exception 'The unique index allowed the same identity in two active slots';
    exception when unique_violation then
      null;
    end;

    delete from suretycheck.sureties where case_id = test_case and slot = 2;
  end loop;
end
$$;

rollback;
