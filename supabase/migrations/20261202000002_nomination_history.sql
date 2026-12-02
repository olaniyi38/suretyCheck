create table suretycheck.nomination_history (
  id integer generated always as identity primary key,
  case_id uuid not null references suretycheck.cases on delete cascade,
  slot smallint not null,
  record jsonb not null
);
create index nomination_history_case_id on suretycheck.nomination_history (case_id, id desc);
alter table suretycheck.nomination_history enable row level security;

create function suretycheck.archive_replaced_nomination() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into suretycheck.nomination_history (case_id, slot, record)
  values (old.case_id, old.slot, jsonb_strip_nulls(jsonb_build_object(
    'suretyName', old.record->>'suretyName',
    'nominatedAt', old.record->'nominatedAt',
    'nominatedBy', old.record->>'nominatedBy',
    'nominationActor', old.record->'nominationActor',
    'status', old.record->>'status',
    'reason', coalesce(old.record#>>'{handoff,reason}', old.record#>>'{decision,explanation}'),
    'rejectionReason', old.record#>>'{decision,reason}',
    'resolvedBy', coalesce(old.record#>>'{handoff,byName}', old.record#>>'{decision,decidedByName}'),
    'resolvedAt', old.record->'updatedAt'
  )));
  return new;
end;
$$;

create trigger archive_replaced_nomination
before update of record on suretycheck.sureties
for each row
when (old.replaceable is true and new.record->>'status' = 'awaiting_surety')
execute function suretycheck.archive_replaced_nomination();

create index demo_inbox_order on suretycheck.demo_inbox (created_at desc, id);
