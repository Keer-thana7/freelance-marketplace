-- =========================================================
-- Freelance Marketplace — Initial Schema
-- Run this in Supabase Dashboard → SQL Editor → New Query
-- =========================================================

-- ---------- PROFILES ----------
-- 1-1 with auth.users, extended with app-specific fields
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('client','freelancer','both')),
  avatar_url text,
  bio text,
  skills text[],
  hourly_rate numeric,
  created_at timestamptz default now()
);

-- ---------- GIGS ----------
create table gigs (
  id uuid primary key default gen_random_uuid(),
  freelancer_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  tags text[],
  price numeric not null check (price > 0),
  delivery_days int not null check (delivery_days > 0),
  images text[],
  status text not null default 'active' check (status in ('active','paused')),
  created_at timestamptz default now()
);

create index idx_gigs_freelancer_id on gigs(freelancer_id);
create index idx_gigs_category on gigs(category);
create index idx_gigs_status on gigs(status);

-- ---------- PROPOSALS ----------
create table proposals (
  id uuid primary key default gen_random_uuid(),
  gig_id uuid references gigs(id) on delete set null,
  client_id uuid not null references profiles(id) on delete cascade,
  freelancer_id uuid not null references profiles(id) on delete cascade,
  message text,
  proposed_price numeric not null check (proposed_price > 0),
  proposed_days int not null check (proposed_days > 0),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz default now()
);

create index idx_proposals_client_id on proposals(client_id);
create index idx_proposals_freelancer_id on proposals(freelancer_id);
create index idx_proposals_gig_id on proposals(gig_id);

-- ---------- ORDERS ----------
create table orders (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid references proposals(id),
  client_id uuid not null references profiles(id),
  freelancer_id uuid not null references profiles(id),
  gig_id uuid references gigs(id) on delete set null,
  amount numeric not null check (amount > 0),
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','in_progress','delivered','completed','cancelled','disputed')),
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamptz default now(),
  completed_at timestamptz
);

create index idx_orders_client_id on orders(client_id);
create index idx_orders_freelancer_id on orders(freelancer_id);
create index idx_orders_status on orders(status);

-- ---------- REVIEWS ----------
create table reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  reviewer_id uuid not null references profiles(id),
  reviewee_id uuid not null references profiles(id),
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz default now(),
  unique (order_id, reviewer_id) -- one review per person per order
);

create index idx_reviews_reviewee_id on reviews(reviewee_id);
create index idx_reviews_order_id on reviews(order_id);

-- =========================================================
-- ROW LEVEL SECURITY
-- =========================================================

alter table profiles enable row level security;
alter table gigs enable row level security;
alter table proposals enable row level security;
alter table orders enable row level security;
alter table reviews enable row level security;

-- ---------- PROFILES POLICIES ----------
-- Anyone (logged in or not) can view profiles — needed to show freelancer info on gig pages
create policy "profiles are publicly readable"
  on profiles for select
  using (true);

-- Users can only insert their own profile row (id must match their auth uid)
create policy "users can insert their own profile"
  on profiles for insert
  with check (auth.uid() = id);

-- Users can only update their own profile
create policy "users can update their own profile"
  on profiles for update
  using (auth.uid() = id);

-- ---------- GIGS POLICIES ----------
-- Anyone can view active gigs; owners can view their own gigs regardless of status
create policy "active gigs are publicly readable"
  on gigs for select
  using (status = 'active' or freelancer_id = auth.uid());

-- Only the owning freelancer can create a gig under their own id
create policy "freelancers can insert their own gigs"
  on gigs for insert
  with check (freelancer_id = auth.uid());

-- Only the owning freelancer can update their gig
create policy "freelancers can update their own gigs"
  on gigs for update
  using (freelancer_id = auth.uid());

-- Only the owning freelancer can delete their gig
create policy "freelancers can delete their own gigs"
  on gigs for delete
  using (freelancer_id = auth.uid());

-- ---------- PROPOSALS POLICIES ----------
-- Only the client or freelancer involved can see a proposal
create policy "involved parties can view proposals"
  on proposals for select
  using (client_id = auth.uid() or freelancer_id = auth.uid());

-- A client can create a proposal only as themselves
create policy "clients can insert proposals"
  on proposals for insert
  with check (client_id = auth.uid());

-- Only the freelancer being proposed to can update status (accept/reject)
-- (clients could also be allowed to withdraw — adjust if you add that feature)
create policy "freelancer can update proposal status"
  on proposals for update
  using (freelancer_id = auth.uid());

-- ---------- ORDERS POLICIES ----------
-- Only client or freelancer on the order can view it
create policy "involved parties can view orders"
  on orders for select
  using (client_id = auth.uid() or freelancer_id = auth.uid());

-- Orders are created via a server action/route handler using the service role key
-- (bypasses RLS) after a proposal is accepted, so no public insert policy is needed.
-- If you DO want client-side inserts, uncomment below:
-- create policy "client can create order for own proposal"
--   on orders for insert
--   with check (client_id = auth.uid());

-- Both client and freelancer can update status fields on their own order
-- (e.g. freelancer marks 'delivered', client marks 'completed')
create policy "involved parties can update orders"
  on orders for update
  using (client_id = auth.uid() or freelancer_id = auth.uid());

-- ---------- REVIEWS POLICIES ----------
-- Reviews are publicly readable (shown on gig/profile pages)
create policy "reviews are publicly readable"
  on reviews for select
  using (true);

-- A user can only insert a review as themselves, and only if they were
-- actually part of the order being reviewed
create policy "involved parties can leave one review per order"
  on reviews for insert
  with check (
    reviewer_id = auth.uid()
    and exists (
      select 1 from orders o
      where o.id = order_id
        and (o.client_id = auth.uid() or o.freelancer_id = auth.uid())
        and o.status = 'completed'
    )
  );

-- =========================================================
-- OPTIONAL: auto-create a profile row when a new auth user signs up
-- Skip this if you'd rather insert the profile manually from your
-- signup form (gives you more control over collecting name/role).
-- =========================================================
-- create function public.handle_new_user()
-- returns trigger as $$
-- begin
--   insert into public.profiles (id, name, role)
--   values (new.id, new.raw_user_meta_data->>'name', coalesce(new.raw_user_meta_data->>'role', 'client'));
--   return new;
-- end;
-- $$ language plpgsql security definer;
--
-- create trigger on_auth_user_created
--   after insert on auth.users
--   for each row execute procedure public.handle_new_user();