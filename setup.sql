create table employees (
  code text primary key,
  name text not null,
  enrol_code text,
  enrol_expires timestamptz
);
create table passkeys (
  id text primary key,
  employee_code text not null references employees(code) on delete cascade,
  public_key text not null,
  counter bigint not null default 0
);
create table challenges (
  id uuid primary key default gen_random_uuid(),
  challenge text not null,
  employee_code text,
  enrol_code text,
  created_at timestamptz not null default now()
);
create table attendance (
  employee_code text not null references employees(code),
  work_date date not null,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  primary key (employee_code, work_date)
);
-- لا توجد سياسات: المتصفح لا يقرأ الجداول ولا يعدلها، الدالة فقط
alter table employees enable row level security;
alter table passkeys enable row level security;
alter table challenges enable row level security;
alter table attendance enable row level security;

-- رمز لمرة واحدة (صالح 24 ساعة) لإضافة بصمة
create function new_enrol_code(emp text) returns text language sql as $$
  update employees
  set enrol_code = upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),
      enrol_expires = now() + interval '24 hours'
  where code = emp
  returning enrol_code;
$$;
revoke execute on function new_enrol_code(text) from public, anon, authenticated;
