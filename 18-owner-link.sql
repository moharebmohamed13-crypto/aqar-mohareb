-- عقار محارب — لينك خاص لمحارب في تنبيه الواتساب، من غير تسجيل دخول
alter table public.inquiries add column if not exists owner_key text unique default encode(extensions.gen_random_bytes(16), 'hex');

create or replace function public.owner_inquiry(p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.inquiries%rowtype; r record;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then return null; end if;
  select * into i from public.inquiries where owner_key = p_key;
  if not found or i.token is null then return null; end if;
  select name, phone into r from public.booking_requests where inquiry_id = i.id;
  return public.get_inquiry(i.token) || jsonb_build_object('token', i.token, 'row_status', i.status,
    'name', coalesce(r.name, i.name), 'phone', coalesce(r.phone, i.phone), 'paid', public.inquiry_paid(i.token));
end $$;
revoke all on function public.owner_inquiry(text) from public;
grant execute on function public.owner_inquiry(text) to anon, authenticated;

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
    update public.inquiries set status = 'new', offered_at = now(), hold_until = now() + interval '24 hours' where id = i.id;
  elsif p_action = 'no' and i.status = 'new' then
    update public.inquiries set status = 'dismissed' where id = i.id;
  elsif p_action = 'paid' and i.status = 'confirmed' then
    update public.bookings b set arboun = coalesce((public.get_inquiry(i.token)->>'arboun')::numeric, 0)
      from public.booking_requests r where r.inquiry_id = i.id and b.request_id = r.id and b.status = 'active' and b.arboun = 0;
  else raise exception 'bad_action';
  end if;
end $$;
revoke all on function public.owner_act(text, text) from public;
grant execute on function public.owner_act(text, text) to anon, authenticated;

create or replace function public.notify_new_inquiry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if (select count(*) from public.inquiries where created_at > now() - interval '1 hour') > 40 then return null; end if;
  select code into v_code from public.chalets where id = new.chalet_id;
  begin
    perform public.notify_wa('استفسار جديد رقم ' || new.ref || E'\n' || 'الشاليه: ' || coalesce(v_code, '') || E'\n'
      || 'من ' || to_char(new.check_in, 'DD/MM') || ' لـ ' || to_char(new.check_out, 'DD/MM') || E'\n' || 'الأفراد: ' || coalesce(new.guests::text, '-') || E'\n\n'
      || 'متاح ولا لأ؟ دوس هنا:' || E'\n' || 'https://aqarmohareb.com/b?o=' || new.owner_key, null);
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function public.notify_new_inquiry() from public, anon, authenticated;
create or replace trigger notify_new_inquiry after insert on public.inquiries
  for each row when (new.token is not null) execute function public.notify_new_inquiry();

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
    perform public.notify_wa('العميل كمّل الحجز رقم ' || i.ref || E'\n' || 'الشاليه: ' || coalesce(v_code, '') || E'\n' || 'الاسم: ' || v_name || E'\n' || 'الموبايل: ' || v_phone || E'\n'
      || 'من ' || to_char(i.check_in, 'DD/MM') || ' لـ ' || to_char(i.check_out, 'DD/MM') || E'\n\n' || 'اتسجل في الشيت. لما العربون يوصلك دوس هنا:' || E'\n' || 'https://aqarmohareb.com/b?o=' || i.owner_key, v_req);
  exception when others then null;
  end;
  return v_req;
end $$;
