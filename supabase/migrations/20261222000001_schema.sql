-- Pressworks schema. Money is integer pence, lengths are millimetres.
-- Browsers only ever read through RLS. All writes that affect money, proofs or
-- production go through the server, using the service-role-only functions below.

create schema if not exists private;

create type public.user_role as enum ('customer', 'admin');
create type public.order_stage as enum ('quote', 'order', 'artwork', 'proof', 'production', 'completed');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');
create type public.proof_status as enum ('pending', 'changes_requested', 'approved', 'superseded');
create type public.files_status as enum ('locked', 'generating', 'ready', 'failed');

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- People ---------------------------------------------------------------------

-- Unused by the UI today. Orders and profiles already point here so corporate
-- multi-account ordering can be added without migrating existing rows.
create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  vat_number text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text not null default '',
  company text not null default '',
  phone text not null default '',
  address jsonb not null default '{}',
  role public.user_role not null default 'customer',
  suspended boolean not null default false,
  organisation_id uuid references public.organisations on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.profiles (organisation_id);
create trigger touch before update on public.profiles for each row execute function private.touch();

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- The role is never read from user metadata: that is set by the person signing up.
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin' and not suspended)
$$;
grant usage on schema private to authenticated, anon;
grant execute on function private.is_admin() to authenticated, anon;

-- Catalogue ------------------------------------------------------------------

create table public.divisions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  summary text not null default '',
  position int not null default 0,
  active boolean not null default true
);

-- One row per product, never per size: spec, pricing and print hold the parameters
-- (their shapes are the zod schemas in src/core/types.ts).
create table public.products (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions on delete restrict,
  slug text not null unique,
  name text not null,
  summary text not null default '',
  spec jsonb not null,
  pricing jsonb not null,
  print jsonb not null,
  position int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index on public.products (division_id);
create trigger touch before update on public.products for each row execute function private.touch();

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  name text not null,
  group_name text not null default 'General',
  config jsonb not null,           -- size and shape the design was drawn at; it is refitted to the customer's size
  design jsonb not null,
  sample jsonb,                    -- example row for variable-data templates
  in_gallery boolean not null default false,
  caption text not null default '',
  position int not null default 0,
  active boolean not null default true
);
create index on public.templates (product_id);

-- Customer artwork -----------------------------------------------------------

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  name text not null,
  path text not null unique,
  kind text not null check (kind in ('png', 'jpg', 'svg', 'pdf')),
  size_bytes int not null,
  width_px int,                    -- null until verified, and for vector files
  height_px int,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.assets (user_id);

create table public.designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  product_id uuid not null references public.products on delete restrict,
  name text not null,
  config jsonb not null,
  design jsonb not null,
  score int not null default 0 check (score between 0 and 100),
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.designs (user_id, updated_at desc);
create index on public.designs (product_id);
create trigger touch before update on public.designs for each row execute function private.touch();

-- Orders ---------------------------------------------------------------------

create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default 'PW-' || nextval('public.order_number_seq'),
  user_id uuid not null references public.profiles on delete restrict,
  organisation_id uuid references public.organisations on delete set null,
  customer_name text not null,
  customer_email text not null,
  company text not null default '',
  address jsonb not null default '{}',
  stage public.order_stage not null default 'quote',
  payment_status public.payment_status not null default 'unpaid',
  payment_method text,
  payment_reference text,
  checkout_session_id text,
  currency text not null default 'GBP',
  vat_rate numeric(5,4) not null default 0.2,
  net_pence int not null check (net_pence >= 0),
  vat_pence int not null check (vat_pence >= 0),
  total_pence int not null check (total_pence = net_pence + vat_pence),
  files_status public.files_status not null default 'locked',
  files_error text,
  reordered_from uuid references public.orders on delete set null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  completed_at timestamptz,
  archived_at timestamptz,
  updated_at timestamptz not null default now()
);
create index on public.orders (user_id, created_at desc);
create index on public.orders (stage, created_at desc);
create index on public.orders (organisation_id);
create index on public.orders (reordered_from);
create trigger touch before update on public.orders for each row execute function private.touch();

-- Checkout creates one item per order today; the table allows many.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  product_id uuid not null references public.products on delete restrict,
  division_id uuid not null references public.divisions on delete restrict,
  product_slug text not null,
  description text not null,
  config jsonb not null,
  -- Snapshot of the production settings at order time: later catalogue edits must not alter live jobs.
  print jsonb not null,
  quantity int not null check (quantity > 0),
  unit_net_pence numeric(12,4) not null,
  discount_percent numeric(5,2) not null default 0,
  setup_pence int not null default 0,
  net_pence int not null,
  design jsonb not null,
  data_rows jsonb,                 -- merged CSV rows, one artwork file each
  created_at timestamptz not null default now()
);
create index on public.order_items (order_id);
create index on public.order_items (product_id);
create index on public.order_items (division_id);

create table public.proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  item_id uuid not null references public.order_items on delete cascade,
  version int not null,
  status public.proof_status not null default 'pending',
  design jsonb not null,           -- frozen copy of exactly what is being approved
  preview_path text not null,
  notes text[] not null default '{}', -- preflight remarks shown to the customer
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  unique (item_id, version)
);
create index on public.proofs (order_id);
create index on public.proofs (created_by);
create unique index one_approved_proof_per_item on public.proofs (item_id) where status = 'approved';

-- Append-only: who did what to which version, and when.
create table public.proof_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  proof_id uuid not null references public.proofs on delete cascade,
  version int not null,
  action text not null check (action in ('submitted', 'approved', 'changes_requested', 'reopened')),
  actor_id uuid references public.profiles on delete set null,
  actor_name text not null,
  note text,
  created_at timestamptz not null default now()
);
create index on public.proof_events (order_id, created_at);
create index on public.proof_events (proof_id);
create index on public.proof_events (actor_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  stage public.order_stage not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index on public.order_events (order_id, created_at);

create table public.print_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  proof_id uuid not null references public.proofs on delete cascade,
  kind text not null check (kind in ('pdf', 'png', 'row_pdf', 'zip')),
  name text not null,
  path text not null unique,
  row_index int,
  size_bytes int not null,
  created_at timestamptz not null default now()
);
create index on public.print_files (order_id);
create index on public.print_files (proof_id);

create table public.email_log (
  id bigint generated always as identity primary key,
  order_id uuid references public.orders on delete cascade,
  recipient text not null,
  subject text not null,
  body text not null,
  status text not null check (status in ('sent', 'failed', 'not_configured')),
  error text,
  created_at timestamptz not null default now()
);
create index on public.email_log (created_at desc);
create index on public.email_log (order_id);

-- The approval gate ----------------------------------------------------------
-- Enforced here as well as in the app, so no code path can skip it.

create function private.enforce_approval_gate() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.stage in ('production', 'completed') and new.stage is distinct from old.stage and exists (
    select 1 from public.order_items i where i.order_id = new.id
      and not exists (select 1 from public.proofs p where p.item_id = i.id and p.status = 'approved'))
  then raise exception 'A proof must be approved before % can enter production', new.number using errcode = 'P0001'; end if;
  if new.stage <> 'quote' and new.payment_status = 'unpaid' then
    raise exception 'Order % has not been paid', new.number using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger approval_gate before update on public.orders for each row execute function private.enforce_approval_gate();

create function private.enforce_file_gate() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.proofs p where p.id = new.proof_id and p.order_id = new.order_id and p.status = 'approved')
  then raise exception 'Print files stay locked until the proof is approved' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger file_gate before insert or update on public.print_files for each row execute function private.enforce_file_gate();

create function private.log_stage() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into public.order_events (order_id, stage, message) values (new.id, new.stage, case new.stage
      when 'quote' then 'Quote created, awaiting payment'
      when 'order' then 'Payment received'
      when 'artwork' then 'Artwork is being revised'
      when 'proof' then 'Proof ready for approval'
      when 'production' then 'Proof approved, job released to production'
      when 'completed' then 'Job completed' end);
  end if;
  return new;
end $$;
create trigger log_stage after insert or update on public.orders for each row execute function private.log_stage();

-- Transactions (service role only) -------------------------------------------

create function public.create_order(p_order jsonb, p_item jsonb) returns uuid language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.orders (user_id, organisation_id, customer_name, customer_email, company, address, vat_rate, net_pence, vat_pence, total_pence, reordered_from)
  values ((p_order ->> 'user_id')::uuid, (p_order ->> 'organisation_id')::uuid, p_order ->> 'customer_name', p_order ->> 'customer_email',
    coalesce(p_order ->> 'company', ''), p_order -> 'address', (p_order ->> 'vat_rate')::numeric, (p_order ->> 'net_pence')::int,
    (p_order ->> 'vat_pence')::int, (p_order ->> 'total_pence')::int, (p_order ->> 'reordered_from')::uuid)
  returning id into v_id;
  insert into public.order_items (order_id, product_id, division_id, product_slug, description, config, print, quantity, unit_net_pence, discount_percent, setup_pence, net_pence, design, data_rows)
  values (v_id, (p_item ->> 'product_id')::uuid, (p_item ->> 'division_id')::uuid, p_item ->> 'product_slug', p_item ->> 'description',
    p_item -> 'config', p_item -> 'print', (p_item ->> 'quantity')::int, (p_item ->> 'unit_net_pence')::numeric, (p_item ->> 'discount_percent')::numeric,
    (p_item ->> 'setup_pence')::int, (p_item ->> 'net_pence')::int, p_item -> 'design', nullif(p_item -> 'data_rows', 'null'::jsonb));
  return v_id;
end $$;

-- Returns true only for the call that recorded the payment, so a webhook and a
-- returning browser can both report it and the follow-on work still runs once.
create function public.mark_order_paid(p_order uuid, p_method text, p_reference text) returns boolean language plpgsql set search_path = '' as $$
begin
  update public.orders set payment_status = 'paid', stage = 'order', paid_at = now(), payment_method = p_method, payment_reference = p_reference
  where id = p_order and payment_status = 'unpaid';
  return found;
end $$;

create function public.submit_proof(p_order uuid, p_design jsonb, p_preview text, p_notes text[], p_actor uuid, p_actor_name text, p_note text)
returns uuid language plpgsql set search_path = '' as $$
declare v_order public.orders; v_item uuid; v_version int; v_id uuid;
begin
  select * into v_order from public.orders where id = p_order for update;
  if v_order.stage not in ('order', 'artwork', 'proof') then
    raise exception 'A new proof cannot be added while the order is at the % stage', v_order.stage using errcode = 'P0001'; end if;
  select id into strict v_item from public.order_items where order_id = p_order order by created_at limit 1;
  update public.proofs set status = 'superseded' where item_id = v_item and status = 'pending';
  select coalesce(max(version), 0) + 1 into v_version from public.proofs where item_id = v_item;
  insert into public.proofs (order_id, item_id, version, design, preview_path, notes, created_by)
  values (p_order, v_item, v_version, p_design, p_preview, p_notes, p_actor) returning id into v_id;
  insert into public.proof_events (order_id, proof_id, version, action, actor_id, actor_name, note)
  values (p_order, v_id, v_version, 'submitted', p_actor, p_actor_name, p_note);
  update public.orders set stage = 'proof' where id = p_order;
  return v_id;
end $$;

create function public.decide_proof(p_proof uuid, p_approve boolean, p_actor uuid, p_actor_name text, p_note text)
returns uuid language plpgsql set search_path = '' as $$
declare v public.proofs; v_order uuid;
begin
  select order_id into v_order from public.proofs where id = p_proof;
  perform 1 from public.orders where id = v_order for update;
  select * into v from public.proofs where id = p_proof;
  if v.id is null then raise exception 'Proof not found' using errcode = 'P0001'; end if;
  if v.status <> 'pending' then
    raise exception 'Version % is no longer awaiting a decision', v.version using errcode = 'P0001'; end if;
  update public.proofs set status = case when p_approve then 'approved' else 'changes_requested' end::public.proof_status where id = p_proof;
  insert into public.proof_events (order_id, proof_id, version, action, actor_id, actor_name, note)
  values (v.order_id, v.id, v.version, case when p_approve then 'approved' else 'changes_requested' end, p_actor, p_actor_name, p_note);
  if p_approve then
    update public.orders set stage = 'production', files_status = 'generating', files_error = null where id = v.order_id;
    insert into public.designs (user_id, product_id, name, config, design, score, approved)
    select o.user_id, i.product_id, i.description || ' (' || o.number || ')', i.config, v.design, 100, true
    from public.orders o join public.order_items i on i.id = v.item_id where o.id = v.order_id and o.reordered_from is null;
  else
    update public.orders set stage = 'artwork' where id = v.order_id;
  end if;
  return v.order_id;
end $$;

-- Pulls a job back for corrections: withdraws the approval and relocks the files.
create function public.reopen_artwork(p_order uuid, p_actor uuid, p_actor_name text, p_note text) returns void language plpgsql set search_path = '' as $$
declare v public.proofs;
begin
  perform 1 from public.orders where id = p_order and stage = 'production' for update;
  if not found then raise exception 'Only a job in production can be reopened' using errcode = 'P0001'; end if;
  select * into strict v from public.proofs where order_id = p_order and status = 'approved';
  delete from public.print_files where order_id = p_order;
  update public.proofs set status = 'superseded' where id = v.id;
  insert into public.proof_events (order_id, proof_id, version, action, actor_id, actor_name, note) values (p_order, v.id, v.version, 'reopened', p_actor, p_actor_name, p_note);
  update public.orders set stage = 'artwork', files_status = 'locked' where id = p_order;
end $$;

create function public.report(p_from timestamptz, p_to timestamptz) returns jsonb language sql stable set search_path = '' as $$
  with paid as (select * from public.orders where payment_status = 'paid' and paid_at >= p_from and paid_at < p_to)
  select jsonb_build_object(
    'orders', (select count(*) from paid),
    'net', (select coalesce(sum(net_pence), 0) from paid),
    'vat', (select coalesce(sum(vat_pence), 0) from paid),
    'total', (select coalesce(sum(total_pence), 0) from paid),
    'days', (select coalesce(jsonb_agg(d order by d ->> 'day'), '[]') from (
      select jsonb_build_object('day', to_char(paid_at at time zone 'Europe/London', 'YYYY-MM-DD'), 'total', sum(total_pence), 'orders', count(*)) d from paid group by to_char(paid_at at time zone 'Europe/London', 'YYYY-MM-DD')) x),
    'families', (select coalesce(jsonb_agg(f order by f ->> 'name'), '[]') from (
      select jsonb_build_object('name', v.name, 'orders', count(distinct o.id), 'units', coalesce(sum(i.quantity) filter (where o.id is not null), 0),
        'net', coalesce(sum(i.net_pence) filter (where o.id is not null), 0), 'completed', count(distinct o.id) filter (where o.stage = 'completed')) f
      from public.divisions v left join public.order_items i on i.division_id = v.id left join paid o on o.id = i.order_id group by v.id) y),
    'stages', (select coalesce(jsonb_object_agg(stage, n), '{}') from (select stage, count(*) n from public.orders where archived_at is null group by stage) z))
$$;

revoke execute on function public.create_order, public.mark_order_paid, public.submit_proof, public.decide_proof, public.reopen_artwork, public.report from public, anon, authenticated;
grant execute on function public.create_order, public.mark_order_paid, public.submit_proof, public.decide_proof, public.reopen_artwork, public.report to service_role;

-- Row-level security ---------------------------------------------------------

alter table public.organisations enable row level security;
alter table public.profiles enable row level security;
alter table public.divisions enable row level security;
alter table public.products enable row level security;
alter table public.templates enable row level security;
alter table public.assets enable row level security;
alter table public.designs enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.proofs enable row level security;
alter table public.proof_events enable row level security;
alter table public.order_events enable row level security;
alter table public.print_files enable row level security;
alter table public.email_log enable row level security;

-- Start from nothing, then grant only what each role needs.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.divisions, public.products, public.templates to anon;
grant select on all tables in schema public to authenticated;
grant update (full_name, company, phone, address) on public.profiles to authenticated;
grant delete on public.designs to authenticated;

create policy "catalogue is public" on public.divisions for select to anon, authenticated using (active or (select private.is_admin()));
create policy "catalogue is public" on public.products for select to anon, authenticated using (active or (select private.is_admin()));
create policy "catalogue is public" on public.templates for select to anon, authenticated using (active or (select private.is_admin()));

create policy "own or admin" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select private.is_admin()));
create policy "edit own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own or admin" on public.assets for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "own or admin" on public.designs for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "delete own" on public.designs for delete to authenticated using (user_id = (select auth.uid()));
create policy "own or admin" on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
-- These follow the visibility of the parent order.
create policy "via order" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy "via order" on public.proofs for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy "via order" on public.proof_events for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy "via order" on public.order_events for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
-- Customers never see production files.
create policy "admin only" on public.print_files for select to authenticated using ((select private.is_admin()));
create policy "admin only" on public.email_log for select to authenticated using ((select private.is_admin()));
create policy "admin only" on public.organisations for select to authenticated using ((select private.is_admin()));

-- Storage: private buckets with no policies, reachable only through short-lived links the server signs.
insert into storage.buckets (id, name, public, file_size_limit) values
  ('artwork', 'artwork', false, 26214400), ('proofs', 'proofs', false, 10485760), ('production', 'production', false, null)
on conflict (id) do nothing;
