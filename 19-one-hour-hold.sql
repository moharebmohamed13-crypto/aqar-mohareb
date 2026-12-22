-- عقار محارب — الحجز المؤقت ساعة، «احجز تاني»، تنبيهات انتهاء الساعة والعربون
alter table public.inquiries add column if not exists renewals int not null default 0;
alter table public.inquiries add column if not exists expired_notified_at timestamptz;
alter table public.inquiries add column if not exists unpaid_notified_at timestamptz;

create or replace function public.offer_inquiry(p_id bigint, p_hours int default 1) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare i public.inquiries%rowtype; v_until timestamptz := now() + make_interval(hours => least(greatest(coalesce(p_hours, 1), 1), 168));
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  perform public.release_expired_holds();
  select * into i from public.inquiries where id = p_id for update;
  if not found or i.status <> 'new' then raise exception 'not_found'; end if;
  if exists (select 1 from public.blocked_dates b where b.chalet_id = i.chalet_id and b.day >= i.check_in and b.day < i.check_out and b.inquiry_id is distinct from i.id) then
    raise exception 'dates_conflict';
  end if;
  update public.inquiries set offered_at = now(), hold_until = v_until, renewals = 0, expired_notified_at = null where id = p_id;
  return v_until;
end $$;

create or replace function public.owner_act(p_key text, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.inquiries%rowtype;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then raise exception 'forbidden'; end if;
  select * into i from public.inquiries where owner_key = p_key for update;
  if not found then raise exception 'forbidden'; end if;
  if p_action = 'yes' and i.status in ('new', 'dismissed') then
    perform public.release_expired_holds();
    if exists (select 1 from public.blocked_dates b where b.chalet_id = i.chalet_id and b.day >= i.check_in and b.day < i.check_out and b.inquiry_id is distinct from i.id) then
      raise exception 'dates_conflict';
    end if;
    update public.inquiries set status = 'new', offered_at = now(), hold_until = now() + interval '1 hour', renewals = 0, expired_notified_at = null where id = i.id;
  elsif p_action = 'no' and i.status = 'new' then
    update public.inquiries set status = 'dismissed' where id = i.id;
  elsif p_action = 'paid' and i.status = 'confirmed' then
    update public.bookings b set arboun = coalesce((public.get_inquiry(i.token)->>'arboun')::numeric, 0)
      from public.booking_requests r where r.inquiry_id = i.id and b.request_id = r.id and b.status = 'active' and b.arboun = 0;
  elsif p_action = 'cancel' and i.status = 'confirmed' then
    update public.bookings b set status = 'cancelled'
      from public.booking_requests r where r.inquiry_id = i.id and b.request_id = r.id and b.status = 'active' and b.arboun = 0 and not b.paid_full;
  else raise exception 'bad_action';
  end if;
end $$;

create or replace function public.inquiry_row_status(p_token text) returns text
language sql stable security definer set search_path = '' as $$
  select status from public.inquiries where token = p_token and p_token ~ '^[A-Za-z0-9]{12,24}$'
$$;
revoke all on function public.inquiry_row_status(text) from public;
grant execute on function public.inquiry_row_status(text) to anon, authenticated;

create or replace function public.renew_inquiry(p_token text) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.inquiries%rowtype; v_code text;
begin
  select * into i from public.inquiries where token = p_token and p_token ~ '^[A-Za-z0-9]{12,24}$' for update;
  if not found or i.status <> 'new' or i.offered_at is null then return 'closed'; end if;
  if i.hold_until > now() then return 'held'; end if;
  perform public.release_expired_holds();
  if i.check_in < (now() at time zone 'Africa/Cairo')::date
     or exists (select 1 from public.blocked_dates b where b.chalet_id = i.chalet_id and b.day >= i.check_in and b.day < i.check_out and b.inquiry_id is distinct from i.id) then
    return 'taken';
  end if;
  if i.renewals < 1 then
    update public.inquiries set hold_until = now() + interval '1 hour', renewals = renewals + 1, expired_notified_at = null where id = i.id;
    return 'held';
  end if;
  update public.inquiries set offered_at = null, hold_until = null, renewals = 0, expired_notified_at = null where id = i.id;
  select code into v_code from public.chalets where id = i.chalet_id;
  begin
    perform public.notify_wa('العميل رجع وعايز يحجز تاني، استفسار رقم ' || i.ref || E'\n' || 'الشاليه: ' || coalesce(v_code, '') || E'\n'
      || 'من ' || to_char(i.check_in, 'DD/MM') || ' لـ ' || to_char(i.check_out, 'DD/MM') || E'\n\n' || 'متاح ولا لأ؟ دوس هنا:' || E'\n' || 'https://aqarmohareb.com/b?o=' || i.owner_key, null);
  exception when others then null;
  end;
  return 'asked';
end $$;
revoke all on function public.renew_inquiry(text) from public;
grant execute on function public.renew_inquiry(text) to anon, authenticated;

create or replace function public.holds_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare x record; h int := extract(hour from now() at time zone 'Africa/Cairo')::int;
begin
  perform public.release_expired_holds();
  if h >= 2 and h < 10 then return; end if;
  for x in select i.id, i.ref, i.owner_key, i.check_in, i.check_out, c.code from public.inquiries i join public.chalets c on c.id = i.chalet_id
    where i.status = 'new' and i.token is not null and i.offered_at is not null and i.hold_until <= now() and i.hold_until > now() - interval '1 day' and i.expired_notified_at is null limit 10
  loop
    update public.inquiries set expired_notified_at = now() where id = x.id;
    perform public.notify_wa('الساعة خلصت والعميل ما كمّلش، استفسار رقم ' || x.ref || E'\n' || 'الشاليه: ' || x.code || E'\n' || 'من ' || to_char(x.check_in, 'DD/MM') || ' لـ ' || to_char(x.check_out, 'DD/MM') || E'\n'
      || 'الأيام اتفتحت تاني.' || E'\n\n' || 'تفكّره؟ دوس هنا:' || E'\n' || 'https://aqarmohareb.com/b?o=' || x.owner_key, null);
  end loop;
  for x in select i.id, i.ref, i.owner_key, i.check_in, i.check_out, c.code, r.id as rid, r.name from public.inquiries i join public.chalets c on c.id = i.chalet_id
      join public.booking_requests r on r.inquiry_id = i.id join public.bookings b on b.request_id = r.id
    where i.status = 'confirmed' and i.token is not null and b.status = 'active' and b.arboun = 0 and not b.paid_full
      and i.completed_at <= now() - interval '2 hours' and i.completed_at > now() - interval '2 days' and i.unpaid_notified_at is null limit 10
  loop
    update public.inquiries set unpaid_notified_at = now() where id = x.id;
    perform public.notify_wa('العربون وصل ولا نلغي؟ حجز رقم ' || x.ref || E'\n' || 'الاسم: ' || x.name || E'\n' || 'الشاليه: ' || x.code || E'\n' || 'من ' || to_char(x.check_in, 'DD/MM') || ' لـ ' || to_char(x.check_out, 'DD/MM') || E'\n\n'
      || 'دوس هنا:' || E'\n' || 'https://aqarmohareb.com/b?o=' || x.owner_key, x.rid);
  end loop;
end $$;
revoke all on function public.holds_tick() from public, anon, authenticated;
select cron.schedule('holds-tick', '*/5 * * * *', 'select public.holds_tick()');
