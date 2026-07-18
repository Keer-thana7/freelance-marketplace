-- Freelance Marketplace — initial schema + RLS
-- Run this entire file in the Supabase SQL Editor (Dashboard → SQL → New query).
-- Safe to run on a fresh project. Re-running will fail if tables already exist.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role text not null check (role in ('client', 'freelancer', 'both')),
  avatar_url text,
  bio text,
  skills text[],
  hourly_rate numeric,
  created_at timestamptz not null default now()
);

create table public.gigs (
  id uuid primary key default gen_random_uuid(),
  freelancer_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  tags text[],
  price numeric not null check (price >= 0),
  delivery_days int not null check (delivery_days > 0),
  images text[],
  status text not null default 'active' check (status in ('active', 'paused')),
  created_at timestamptz not null default now()
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  gig_id uuid references public.gigs (id) on delete set null,
  client_id uuid not null references public.profiles (id) on delete cascade,
  freelancer_id uuid not null references public.profiles (id) on delete cascade,
  message text,
  proposed_price numeric not null check (proposed_price >= 0),
  proposed_days int not null check (proposed_days > 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  check (client_id <> freelancer_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null unique references public.proposals (id) on delete restrict,
  client_id uuid not null references public.profiles (id) on delete restrict,
  freelancer_id uuid not null references public.profiles (id) on delete restrict,
  gig_id uuid references public.gigs (id) on delete set null,
  amount numeric not null check (amount >= 0),
  status text not null default 'pending_payment' check (
    status in (
      'pending_payment',
      'paid',
      'in_progress',
      'delivered',
      'completed',
      'cancelled',
      'disputed'
    )
  ),
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  check (client_id <> freelancer_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (order_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index gigs_freelancer_id_idx on public.gigs (freelancer_id);
create index gigs_status_idx on public.gigs (status);
create index gigs_category_idx on public.gigs (category);

create index proposals_client_id_idx on public.proposals (client_id);
create index proposals_freelancer_id_idx on public.proposals (freelancer_id);
create index proposals_gig_id_idx on public.proposals (gig_id);
create index proposals_status_idx on public.proposals (status);

create index orders_client_id_idx on public.orders (client_id);
create index orders_freelancer_id_idx on public.orders (freelancer_id);
create index orders_proposal_id_idx on public.orders (proposal_id);
create index orders_status_idx on public.orders (status);

create index reviews_order_id_idx on public.reviews (order_id);
create index reviews_reviewee_id_idx on public.reviews (reviewee_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.gigs enable row level security;
alter table public.proposals enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;

-- profiles ------------------------------------------------------------------

create policy "profiles_select_public"
  on public.profiles
  for select
  to anon, authenticated
  using (true);

create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- gigs ----------------------------------------------------------------------

-- Anyone (including guests) can browse active gigs
create policy "gigs_select_active_public"
  on public.gigs
  for select
  to anon, authenticated
  using (status = 'active');

-- Freelancers can read all of their own gigs (including paused)
create policy "gigs_select_own"
  on public.gigs
  for select
  to authenticated
  using (auth.uid() = freelancer_id);

create policy "gigs_insert_own"
  on public.gigs
  for insert
  to authenticated
  with check (auth.uid() = freelancer_id);

create policy "gigs_update_own"
  on public.gigs
  for update
  to authenticated
  using (auth.uid() = freelancer_id)
  with check (auth.uid() = freelancer_id);

create policy "gigs_delete_own"
  on public.gigs
  for delete
  to authenticated
  using (auth.uid() = freelancer_id);

-- proposals -----------------------------------------------------------------

create policy "proposals_select_participants"
  on public.proposals
  for select
  to authenticated
  using (auth.uid() = client_id or auth.uid() = freelancer_id);

create policy "proposals_insert_client"
  on public.proposals
  for insert
  to authenticated
  with check (auth.uid() = client_id);

create policy "proposals_update_participants"
  on public.proposals
  for update
  to authenticated
  using (auth.uid() = client_id or auth.uid() = freelancer_id)
  with check (auth.uid() = client_id or auth.uid() = freelancer_id);

-- orders --------------------------------------------------------------------

create policy "orders_select_participants"
  on public.orders
  for select
  to authenticated
  using (auth.uid() = client_id or auth.uid() = freelancer_id);

create policy "orders_insert_participants"
  on public.orders
  for insert
  to authenticated
  with check (auth.uid() = client_id or auth.uid() = freelancer_id);

create policy "orders_update_participants"
  on public.orders
  for update
  to authenticated
  using (auth.uid() = client_id or auth.uid() = freelancer_id)
  with check (auth.uid() = client_id or auth.uid() = freelancer_id);

-- reviews -------------------------------------------------------------------

-- Public read so ratings can appear on profiles and gig pages
create policy "reviews_select_public"
  on public.reviews
  for select
  to anon, authenticated
  using (true);

-- Only order participants may review, only after the order is completed,
-- and only for the other party on that order
create policy "reviews_insert_participant_after_completion"
  on public.reviews
  for insert
  to authenticated
  with check (
    auth.uid() = reviewer_id
    and exists (
      select 1
      from public.orders o
      where o.id = order_id
        and o.status = 'completed'
        and (
          (o.client_id = auth.uid() and o.freelancer_id = reviewee_id)
          or (o.freelancer_id = auth.uid() and o.client_id = reviewee_id)
        )
    )
  );
