create schema if not exists suretycheck;

create table suretycheck.registrars (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null
);
create table suretycheck.cases (
  id uuid primary key,
  record jsonb not null
);
create table suretycheck.sureties (
  case_id uuid not null references suretycheck.cases on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  record jsonb not null,
  primary key (case_id, slot)
);
create unique index active_surety_lag_id on suretycheck.sureties
  (case_id, (record->>'lagId')) where record->>'status' not in ('declined', 'rejected', 'handed_off');

create table suretycheck.case_access (
  case_id uuid primary key references suretycheck.cases on delete cascade,
  token_hash text not null unique,
  code_hash text not null,
  attempts integer not null default 0 check (attempts between 0 and 5)
);
create table suretycheck.nominator_grants (
  case_id uuid references suretycheck.cases on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (case_id, user_id)
);
create table suretycheck.confirmation_credentials (
  case_id uuid not null,
  slot smallint not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  primary key (case_id, slot),
  foreign key (case_id, slot) references suretycheck.sureties on delete cascade
);
create table suretycheck.identity_lookup_budget (
  case_id uuid primary key references suretycheck.cases on delete cascade,
  minute bigint not null,
  count integer not null
);
create table suretycheck.demo_inbox (
  id text primary key,
  case_id uuid not null references suretycheck.cases on delete cascade,
  record jsonb not null,
  created_at timestamptz not null default now()
);

revoke all on schema suretycheck from public, anon, authenticated;
alter table suretycheck.registrars enable row level security;
alter table suretycheck.cases enable row level security;
alter table suretycheck.sureties enable row level security;
alter table suretycheck.case_access enable row level security;
alter table suretycheck.nominator_grants enable row level security;
alter table suretycheck.confirmation_credentials enable row level security;
alter table suretycheck.identity_lookup_budget enable row level security;
alter table suretycheck.demo_inbox enable row level security;
