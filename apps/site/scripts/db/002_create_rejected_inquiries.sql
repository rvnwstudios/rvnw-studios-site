create table if not exists rejected_inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reason text not null,
  detail jsonb not null default '{}'::jsonb,
  raw_payload jsonb not null
);

create index if not exists rejected_inquiries_reason_idx on rejected_inquiries (reason);
create index if not exists rejected_inquiries_created_at_idx on rejected_inquiries (created_at desc);
