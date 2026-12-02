\set ON_ERROR_STOP on
begin;

do $$
declare
  test_case uuid := gen_random_uuid();
  archived jsonb;
  outcome text;
begin
  insert into suretycheck.cases (id, record) values (test_case, '{}');
  insert into suretycheck.sureties (case_id, slot, record)
    values (test_case, 1, '{"status":"awaiting_nomination"}');

  foreach outcome in array array['declined', 'rejected', 'handed_off'] loop
    update suretycheck.sureties set record = jsonb_build_object(
      'status', outcome, 'suretyName', 'Test Surety', 'nominatedAt', 10, 'updatedAt', 20,
      'nominatedBy', 'registrar', 'nominationActor', '{"name":"Test Registrar","uid":"registrar-id"}'::jsonb,
      'decision', '{"reason":"other","explanation":"Saved explanation"}'::jsonb,
      'display', '{"photoUrl":"https://example.test/private"}'::jsonb, 'token', 'private-token'
    ) where case_id = test_case and slot = 1;

    update suretycheck.sureties set record = '{"status":"awaiting_surety"}'
      where case_id = test_case and slot = 1;

    select record into strict archived from suretycheck.nomination_history
      where case_id = test_case and record->>'status' = outcome;

    if not archived @> jsonb_build_object(
      'reason', 'Saved explanation', 'suretyName', 'Test Surety', 'nominatedAt', 10, 'resolvedAt', 20,
      'nominationActor', '{"name":"Test Registrar","uid":"registrar-id"}'::jsonb
    ) or archived ?| array['display', 'photoUrl', 'token'] then
      raise exception 'Unexpected nomination history for %: %', outcome, archived;
    end if;
  end loop;
end;
$$;

rollback;
