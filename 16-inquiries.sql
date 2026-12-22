-- ============================================
-- عقار محارب — استفسارات «اسأل عن الإتاحة»
-- كل ضغطة بتتسجل لوحدها، والأدمن يعدّلها أو يأكدها بدوسة: تبقى حجز في الشيت والأيام تتقفل
-- ============================================
-- ملحوظة: log_inquiry و confirm_inquiry اتبدلوا بـ ask_availability و book_inquiry في 17-booking-link.sql
create table if not exists public.inquiries (
  id bigint generated always as identity primary key,
  ref text not null check (ref ~ '^[0-9]{4,6}$'),            -- الرقم اللي بيظهر في رسالة واتساب
  chalet_id uuid not null references public.chalets(id) on delete cascade,
  check_in date not null,
  check_out date not null,
  guests int check (guests between 1 and 30),
  total numeric,                                              -- الليالي + هاوس كيبنج
  housekeeping numeric,
  deposit numeric,
  name text check (char_length(name) between 2 and 80),
  phone text check (phone ~ '^[0-9+ ]{8,20}$'),
  notes text check (char_length(notes) <= 500),
  status text not null default 'new' check (status in ('new', 'confirmed', 'dismissed')),
  client_key uuid not null,                                   -- رقم عشوائي للجهاز، عشان نفس السؤال ما يتكررش
  created_at timestamptz not null default now(),
  check (check_out > check_in)
);
create index if not exists inquiries_status_idx on public.inquiries (status, created_at desc);
create index if not exists inquiries_chalet_idx on public.inquiries (chalet_id);
create index if not exists inquiries_key_idx on public.inquiries (client_key, created_at desc);
alter table public.inquiries enable row level security;
revoke all on public.inquiries from anon;
drop policy if exists "admin all inquiries" on public.inquiries;
create policy "admin all inquiries" on public.inquiries for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- الحجز اللي جاي من استفسار ممكن يكون لسه من غير رقم موبايل
alter table public.booking_requests add column if not exists inquiry_id bigint unique references public.inquiries(id) on delete set null;
alter table public.booking_requests alter column phone drop not null;

-- حساب سعر الإقامة (نفس حساب طلب الحجز)
create or replace function public.quote_stay(p_chalet uuid, p_in date, p_out date, out total numeric, out hk numeric, out dep numeric)
language plpgsql stable security definer set search_path = '' as $$
declare c public.chalets%rowtype; v_wk int[]; r jsonb;
begin
  select coalesce(theme->'rules', '{}'::jsonb) into r from public.site_settings where id = 1;
  v_wk := coalesce((select array_agg(x::int) from jsonb_array_elements_text(case when jsonb_typeof(r->'weekend') = 'array' then r->'weekend' else '[4,5]'::jsonb end) x), '{}');
  select * into c from public.chalets where id = p_chalet;
  select coalesce(sum(coalesce(
      (select o.price from public.price_offers o where o.chalet_id = p_chalet and o.status = 'approved' and d::date between o.start_day and o.end_day order by (o.kind = 'season') desc, o.id desc limit 1),
      case when extract(dow from d)::int = any(v_wk) then coalesce(c.weekend_price, c.price_night) else c.price_night end)), 0)
    into total from generate_series(p_in, p_out - 1, interval '1 day') d;
  hk := coalesce(c.housekeeping_fee, 0);
  dep := c.security_deposit;
  total := total + hk;
end $$;
revoke all on function public.quote_stay(uuid, date, date) from public, anon, authenticated;

-- الويب سايت بيسجل الاستفسار. ما بيرجّعش أي بيانات، ولو فيه مشكلة واتساب بيفتح عادي
-- الاسم والموبايل اختياريين
drop function if exists public.log_inquiry(uuid, date, date, int, text, uuid);
create or replace function public.log_inquiry(p_chalet uuid, p_in date, p_out date, p_guests int, p_ref text, p_key uuid, p_name text default null, p_phone text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare q record; v_name text := left(trim(coalesce(p_name, '')), 80); v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'); v_old bigint;
begin
  if char_length(v_name) < 2 then v_name := null; end if;
  if v_phone !~ '^[0-9+]{8,20}$' then v_phone := null; end if;
  if p_in is null or p_out is null or p_key is null or p_ref is null or p_ref !~ '^[0-9]{4,6}$'
     or p_in < (now() at time zone 'Africa/Cairo')::date or p_out <= p_in or p_out - p_in > 60 or p_in > current_date + 730 then return; end if;
  if not exists (select 1 from public.chalets where id = p_chalet and is_visible and offer_type = 'rent' and booking_mode = 'ask') then return; end if;
  -- نفس الجهاز ونفس الشاليه والأيام: استفسار واحد بس
  select id into v_old from public.inquiries where client_key = p_key and chalet_id = p_chalet and check_in = p_in and check_out = p_out
    and guests is not distinct from p_guests and created_at > now() - interval '1 day' order by id desc limit 1;
  if v_old is not null then
    update public.inquiries set name = coalesce(name, v_name), phone = coalesce(phone, v_phone) where id = v_old and status = 'new';
    return;
  end if;
  -- حماية من الإزعاج
  if (select count(*) from public.inquiries where client_key = p_key and created_at > now() - interval '1 hour') >= 15
     or (select count(*) from public.inquiries where created_at > now() - interval '1 hour') >= 150 then return; end if;
  select * into q from public.quote_stay(p_chalet, p_in, p_out);
  insert into public.inquiries (ref, chalet_id, check_in, check_out, guests, total, housekeeping, deposit, client_key, name, phone)
  values (p_ref, p_chalet, p_in, p_out, case when p_guests between 1 and 30 then p_guests end, q.total, nullif(q.hk, 0), q.dep, p_key, v_name, v_phone);
end $$;
revoke all on function public.log_inquiry(uuid, date, date, int, text, uuid, text, text) from public;
grant execute on function public.log_inquiry(uuid, date, date, int, text, uuid, text, text) to anon, authenticated;

-- تعديل الاستفسار: السعر بيتحسب من جديد لو ما اتكتبش بالإيد
create or replace function public.update_inquiry(p_id bigint, p_chalet uuid, p_in date, p_out date, p_guests int,
  p_name text default null, p_phone text default null, p_notes text default null, p_total numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
declare q record;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_in is null or p_out is null or p_out <= p_in or p_out - p_in > 366 then raise exception 'invalid_dates'; end if;
  select * into q from public.quote_stay(p_chalet, p_in, p_out);
  update public.inquiries set chalet_id = p_chalet, check_in = p_in, check_out = p_out, guests = p_guests,
    name = nullif(trim(coalesce(p_name, '')), ''), phone = nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), ''),
    notes = nullif(trim(coalesce(p_notes, '')), ''), total = coalesce(p_total, q.total), housekeeping = nullif(q.hk, 0), deposit = q.dep
  where id = p_id and status = 'new';
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.update_inquiry(bigint, uuid, date, date, int, text, text, text, numeric) from public, anon;
grant execute on function public.update_inquiry(bigint, uuid, date, date, int, text, text, text, numeric) to authenticated;

-- «تأكيد»: يعمل حجز مقبول، والباقي (الشيت + قفل الأيام) بيمشي بنفس طريق الطلبات
drop function if exists public.confirm_inquiry(bigint);
create or replace function public.confirm_inquiry(p_id bigint, p_arboun numeric default 0) returns bigint
language plpgsql security definer set search_path = '' as $$
declare i public.inquiries%rowtype; v_req bigint; v_b bigint;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into i from public.inquiries where id = p_id for update;
  if not found or i.status <> 'new' then raise exception 'not_found'; end if;
  insert into public.booking_requests (chalet_id, kind, name, phone, check_in, check_out, guests, notes, total, housekeeping, deposit, inquiry_id)
  values (i.chalet_id, 'rent', coalesce(i.name, 'عميل واتساب ' || i.ref), i.phone, i.check_in, i.check_out, i.guests, i.notes, i.total, i.housekeeping, i.deposit, i.id)
  returning id into v_req;
  perform public.accept_request(v_req);
  update public.bookings set arboun = greatest(coalesce(p_arboun, 0), 0), source = 'واتساب' where request_id = v_req returning id into v_b;
  update public.inquiries set status = 'confirmed' where id = p_id;
  return v_b;
end $$;
revoke all on function public.confirm_inquiry(bigint, numeric) from public, anon;
grant execute on function public.confirm_inquiry(bigint, numeric) to authenticated;

-- محارب هو اللي بيأكد بنفسه، فمفيش داعي لتنبيه «طلب جديد»
drop trigger if exists trg_notify_new_request on public.booking_requests;
create trigger trg_notify_new_request after insert on public.booking_requests
  for each row when (new.inquiry_id is null) execute function public.notify_new_request();

-- تعديل حجز في الشيت جاي من طلب أو استفسار: الأيام المقفولة وكارت الطلب يتعدلوا معاه
create or replace function public.bookings_block_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE','DELETE') then
    delete from public.blocked_dates where booking_id = old.id;
  end if;
  if tg_op in ('INSERT','UPDATE') and new.request_id is null and new.chalet_id is not null
     and new.status = 'active' and new.check_out > new.check_in then
    insert into public.blocked_dates (chalet_id, day, by_owner, booking_id)
      select new.chalet_id, g::date, false, new.id
        from generate_series(new.check_in, new.check_out - 1, interval '1 day') g
      on conflict do nothing;
  end if;
  if tg_op = 'UPDATE' and new.request_id is not null
     and (new.chalet_id, new.check_in, new.check_out, new.status) is distinct from (old.chalet_id, old.check_in, old.check_out, old.status) then
    delete from public.blocked_dates where request_id = new.request_id;
    if new.status = 'active' and new.chalet_id is not null and new.check_out > new.check_in then
      insert into public.blocked_dates (chalet_id, day, request_id)
        select new.chalet_id, g::date, new.request_id
          from generate_series(new.check_in, new.check_out - 1, interval '1 day') g
        on conflict do nothing;
    end if;
    update public.booking_requests set status = (case when new.status = 'active' then 'accepted' else 'rejected' end)::public.request_status
      where id = new.request_id and status = (case when new.status = 'active' then 'rejected' else 'accepted' end)::public.request_status;
  end if;
  return null;
end $$;

create or replace function public.bookings_request_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.booking_requests set
    chalet_id = coalesce(new.chalet_id, chalet_id), check_in = new.check_in, check_out = new.check_out,
    name = case when char_length(trim(new.tenant)) between 2 and 80 then trim(new.tenant) else name end,
    phone = case when regexp_replace(coalesce(new.phone, ''), '[^0-9+]', '', 'g') ~ '^[0-9+]{8,20}$' then regexp_replace(new.phone, '[^0-9+]', '', 'g') else phone end,
    guests = case when new.guests between 1 and 30 then new.guests else guests end,
    total = new.rent_total + new.housekeeping, housekeeping = nullif(new.housekeeping, 0), deposit = new.security
  where id = new.request_id and new.check_out > new.check_in;
  return null;
end $$;
revoke all on function public.bookings_request_sync() from public, anon, authenticated;
drop trigger if exists bookings_request_sync on public.bookings;
create trigger bookings_request_sync after update of chalet_id, check_in, check_out, tenant, phone, guests, rent_total, housekeeping, security on public.bookings
  for each row when (new.request_id is not null) execute function public.bookings_request_sync();
