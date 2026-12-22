-- عقار محارب — لينك «كمّل حجزك» + حجز مؤقت ٢٤ ساعة
-- الاستفسار ← «متاح» (offer_inquiry) ← العميل يكمّل من /b?k=... (complete_inquiry) ← حجز في الشيت
alter table public.inquiries add column if not exists token text unique;
alter table public.inquiries add column if not exists offered_at timestamptz;
alter table public.inquiries add column if not exists hold_until timestamptz;
alter table public.inquiries add column if not exists completed_at timestamptz;
alter table public.blocked_dates add column if not exists inquiry_id bigint references public.inquiries(id) on delete cascade;
create index if not exists blocked_dates_inquiry_idx on public.blocked_dates (inquiry_id);

create or replace function public.inquiry_hold_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.blocked_dates where inquiry_id = new.id;
  if new.status = 'new' and new.hold_until > now() then
    insert into public.blocked_dates (chalet_id, day, inquiry_id)
      select new.chalet_id, g::date, new.id from generate_series(new.check_in, new.check_out - 1, interval '1 day') g
      on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function public.inquiry_hold_sync() from public, anon, authenticated;
create or replace trigger inquiry_hold_sync after update of status, hold_until, chalet_id, check_in, check_out on public.inquiries
  for each row execute function public.inquiry_hold_sync();

create or replace function public.release_expired_holds() returns void
language sql security definer set search_path = '' as $$
  delete from public.blocked_dates b using public.inquiries i where b.inquiry_id = i.id and i.hold_until <= now()
$$;
revoke all on function public.release_expired_holds() from public, anon, authenticated;
select cron.schedule('release-expired-holds', '*/5 * * * *', 'select public.release_expired_holds()');

create or replace function public.ask_availability(p_chalet uuid, p_in date, p_out date, p_guests int, p_ref text, p_key uuid, p_token text)
returns void language plpgsql security definer set search_path = '' as $$
declare q record; i public.inquiries%rowtype;
begin
  if p_in is null or p_out is null or p_key is null or p_ref is null or p_ref !~ '^[0-9]{4,6}$' or p_token is null or p_token !~ '^[A-Za-z0-9]{12,24}$'
     or p_in < (now() at time zone 'Africa/Cairo')::date or p_out <= p_in or p_out - p_in > 60 or p_in > current_date + 730 then return; end if;
  if not exists (select 1 from public.chalets where id = p_chalet and is_visible and offer_type = 'rent' and booking_mode = 'ask') then return; end if;
  select * into i from public.inquiries where token = p_token;
  if found then
    if i.status = 'dismissed' and i.client_key = p_key then
      update public.inquiries set status = 'new', offered_at = null, hold_until = null, created_at = now() where id = i.id;
    end if;
    return;
  end if;
  if (select count(*) from public.inquiries where client_key = p_key and created_at > now() - interval '1 hour') >= 15
     or (select count(*) from public.inquiries where created_at > now() - interval '1 hour') >= 150 then return; end if;
  select * into q from public.quote_stay(p_chalet, p_in, p_out);
  insert into public.inquiries (ref, chalet_id, check_in, check_out, guests, total, housekeeping, deposit, client_key, token)
  values (p_ref, p_chalet, p_in, p_out, case when p_guests between 1 and 30 then p_guests end, q.total, nullif(q.hk, 0), q.dep, p_key, p_token)
  on conflict do nothing;
end $$;
revoke all on function public.ask_availability(uuid, date, date, int, text, uuid, text) from public;
grant execute on function public.ask_availability(uuid, date, date, int, text, uuid, text) to anon, authenticated;

create or replace function public.offer_inquiry(p_id bigint, p_hours int default 24) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare i public.inquiries%rowtype; v_until timestamptz := now() + make_interval(hours => least(greatest(coalesce(p_hours, 24), 1), 168));
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  perform public.release_expired_holds();
  select * into i from public.inquiries where id = p_id for update;
  if not found or i.status <> 'new' then raise exception 'not_found'; end if;
  if exists (select 1 from public.blocked_dates b where b.chalet_id = i.chalet_id and b.day >= i.check_in and b.day < i.check_out and b.inquiry_id is distinct from i.id) then
    raise exception 'dates_conflict';
  end if;
  update public.inquiries set offered_at = now(), hold_until = v_until where id = p_id;
  return v_until;
end $$;
revoke all on function public.offer_inquiry(bigint, int) from public, anon;
grant execute on function public.offer_inquiry(bigint, int) to authenticated;

create or replace function public.update_inquiry(p_id bigint, p_chalet uuid, p_in date, p_out date, p_guests int,
  p_name text default null, p_phone text default null, p_notes text default null, p_total numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
declare q record; i public.inquiries%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_in is null or p_out is null or p_out <= p_in or p_out - p_in > 366 then raise exception 'invalid_dates'; end if;
  select * into i from public.inquiries where id = p_id and status = 'new' for update;
  if not found then raise exception 'not_found'; end if;
  if i.hold_until > now() and exists (select 1 from public.blocked_dates b where b.chalet_id = p_chalet and b.day >= p_in and b.day < p_out and b.inquiry_id is distinct from p_id) then
    raise exception 'dates_conflict';
  end if;
  select * into q from public.quote_stay(p_chalet, p_in, p_out);
  update public.inquiries set chalet_id = p_chalet, check_in = p_in, check_out = p_out, guests = p_guests,
    name = nullif(trim(coalesce(p_name, '')), ''), phone = nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), ''),
    notes = nullif(trim(coalesce(p_notes, '')), ''), total = coalesce(p_total, q.total), housekeeping = nullif(q.hk, 0), deposit = q.dep
  where id = p_id;
end $$;

create or replace function public.book_inquiry_internal(p_id bigint, p_arboun numeric) returns bigint
language plpgsql security definer set search_path = '' as $$
declare i public.inquiries%rowtype; v_req bigint;
begin
  perform public.release_expired_holds();
  select * into i from public.inquiries where id = p_id for update;
  if not found or i.status <> 'new' then raise exception 'not_found'; end if;
  if exists (select 1 from public.blocked_dates b where b.chalet_id = i.chalet_id and b.day >= i.check_in and b.day < i.check_out and b.inquiry_id is distinct from i.id) then
    raise exception 'dates_conflict';
  end if;
  update public.inquiries set status = 'confirmed', completed_at = now() where id = p_id;
  insert into public.booking_requests (chalet_id, kind, name, phone, check_in, check_out, guests, notes, total, housekeeping, deposit, inquiry_id)
  values (i.chalet_id, 'rent', coalesce(i.name, 'عميل واتساب ' || i.ref), i.phone, i.check_in, i.check_out, i.guests, i.notes, i.total, i.housekeeping, i.deposit, i.id)
  returning id into v_req;
  insert into public.blocked_dates (chalet_id, day, request_id)
    select i.chalet_id, d::date, v_req from generate_series(i.check_in, i.check_out - 1, interval '1 day') d;
  update public.booking_requests set status = 'accepted' where id = v_req;
  update public.bookings set arboun = greatest(coalesce(p_arboun, 0), 0), source = 'واتساب' where request_id = v_req;
  return v_req;
end $$;
revoke all on function public.book_inquiry_internal(bigint, numeric) from public, anon, authenticated;

create or replace function public.book_inquiry(p_id bigint, p_arboun numeric default 0) returns bigint
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return public.book_inquiry_internal(p_id, p_arboun);
end $$;
revoke all on function public.book_inquiry(bigint, numeric) from public, anon;
grant execute on function public.book_inquiry(bigint, numeric) to authenticated;

create or replace function public.get_inquiry(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.inquiries%rowtype; c public.chalets%rowtype; v_arb numeric; v_wk int[]; r jsonb; v_req text;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9]{12,24}$' then return null; end if;
  select * into i from public.inquiries where token = p_token;
  if not found then return null; end if;
  select * into c from public.chalets where id = i.chalet_id;
  select status::text into v_req from public.booking_requests where inquiry_id = i.id;
  select coalesce(theme->'rules', '{}'::jsonb) into r from public.site_settings where id = 1;
  v_wk := coalesce((select array_agg(x::int) from jsonb_array_elements_text(case when jsonb_typeof(r->'weekend') = 'array' then r->'weekend' else '[4,5]'::jsonb end) x), '{}');
  select max(coalesce(
      (select o.price from public.price_offers o where o.chalet_id = i.chalet_id and o.status = 'approved' and d::date between o.start_day and o.end_day order by (o.kind = 'season') desc, o.id desc limit 1),
      case when extract(dow from d)::int = any(v_wk) then coalesce(c.weekend_price, c.price_night) else c.price_night end))
    into v_arb from generate_series(i.check_in, i.check_out - 1, interval '1 day') d;
  return jsonb_build_object(
    'state', case when i.status = 'confirmed' and v_req = 'accepted' then 'done' when i.status <> 'new' then 'closed'
                  when i.offered_at is null then 'waiting' when i.hold_until > now() then 'open' else 'expired' end,
    'ref', i.ref, 'check_in', i.check_in, 'check_out', i.check_out, 'guests', i.guests, 'total', i.total, 'housekeeping', i.housekeeping,
    'deposit', i.deposit, 'arboun', least(v_arb, i.total), 'hold_until', i.hold_until,
    'chalet', jsonb_build_object('id', c.id, 'code', c.code, 'title', c.title, 'title_en', c.title_en, 'cover_image', c.cover_image, 'max_guests', c.max_guests));
end $$;
revoke all on function public.get_inquiry(text) from public;
grant execute on function public.get_inquiry(text) to anon, authenticated;

create or replace function public.complete_inquiry(p_token text, p_name text, p_phone text, p_guests int, p_notes text default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare i public.inquiries%rowtype; v_name text := trim(coalesce(p_name, '')); v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'); v_max int; v_req bigint; v_code text;
begin
  select * into i from public.inquiries where token = p_token for update;
  if not found or i.status <> 'new' or i.offered_at is null then raise exception 'not_open'; end if;
  if i.hold_until is null or i.hold_until <= now() then raise exception 'expired'; end if;
  if char_length(v_name) not between 2 and 80 then raise exception 'bad_name'; end if;
  if v_phone !~ '^[0-9+]{8,20}$' then raise exception 'bad_phone'; end if;
  select coalesce(max_guests, 30), code into v_max, v_code from public.chalets where id = i.chalet_id;
  if p_guests is null or p_guests < 1 or p_guests > least(v_max, 30) then raise exception 'bad_guests'; end if;
  update public.inquiries set name = v_name, phone = v_phone, guests = p_guests, notes = coalesce(left(nullif(trim(coalesce(p_notes, '')), ''), 500), notes) where id = i.id;
  v_req := public.book_inquiry_internal(i.id, 0);
  begin
    perform public.notify_wa('حجز جديد اتسجل #' || v_req || E'\n' || 'الشاليه: ' || coalesce(v_code, '') || E'\n' || 'الاسم: ' || v_name || E'\n' || 'الموبايل: ' || v_phone || E'\n'
      || 'من ' || to_char(i.check_in, 'DD/MM') || ' لـ ' || to_char(i.check_out, 'DD/MM') || E'\n' || 'العربون لسه ما وصلش. لما يوصل دوس «العربون وصل».' || E'\n' || 'https://aqarmohareb.com/admin.html#/requests', v_req);
  exception when others then null;
  end;
  return v_req;
end $$;
revoke all on function public.complete_inquiry(text, text, text, int, text) from public;
grant execute on function public.complete_inquiry(text, text, text, int, text) to anon, authenticated;

-- العربون وصل ولا لسه (عشان صفحة العميل)
create or replace function public.inquiry_paid(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select b.arboun > 0 or b.paid_full from public.inquiries i join public.booking_requests r on r.inquiry_id = i.id join public.bookings b on b.request_id = r.id
    where i.token = p_token and p_token ~ '^[A-Za-z0-9]{12,24}$'), false)
$$;
revoke all on function public.inquiry_paid(text) from public;
grant execute on function public.inquiry_paid(text) to anon, authenticated;
