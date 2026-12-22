-- owner_act + 'unpaid': يرجّع الحجز لـ «مستني العربون» لو «العربون وصل» اتداس بالغلط
create or replace function public.owner_act(p_key text, p_action text)
returns void language plpgsql security definer set search_path to ''
as $function$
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
  elsif p_action = 'unpaid' and i.status = 'confirmed' then
    update public.bookings b set arboun = 0
      from public.booking_requests r where r.inquiry_id = i.id and b.request_id = r.id and b.status = 'active' and not b.paid_full;
  elsif p_action = 'cancel' and i.status = 'confirmed' then
    update public.bookings b set status = 'cancelled'
      from public.booking_requests r where r.inquiry_id = i.id and b.request_id = r.id and b.status = 'active' and b.arboun = 0 and not b.paid_full;
  else raise exception 'bad_action';
  end if;
end $function$;
