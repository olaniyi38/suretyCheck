-- The generated value keeps the workflow lookup and the uniqueness constraint
-- aligned whenever the persisted status changes.
alter table suretycheck.sureties
  add column replaceable boolean generated always as
    ((record->>'status') in ('declined', 'rejected', 'handed_off')) stored;

drop index suretycheck.active_surety_lag_id;
create unique index active_surety_lag_id on suretycheck.sureties
  (case_id, (record->>'lagId')) where not replaceable;
