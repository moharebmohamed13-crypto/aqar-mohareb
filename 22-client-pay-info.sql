-- بيانات التحويل تظهر للعميل في صفحة الحجز بعد «أكّد الحجز» وقبل ما العربون يوصل
create or replace function public.inquiry_pay_info(p_token text)
returns text language sql stable security definer set search_path to ''
as $function$
  select (select confirm_msg from public.bot_config where id = 1)
    from public.inquiries i join public.booking_requests r on r.inquiry_id = i.id join public.bookings b on b.request_id = r.id
    where i.token = p_token and p_token ~ '^[A-Za-z0-9]{12,24}$' and i.status = 'confirmed' and b.status = 'active' and b.arboun = 0 and not b.paid_full
    limit 1
$function$;
grant execute on function public.inquiry_pay_info(text) to anon, authenticated;
-- وتنبيه «العميل كمّل الحجز» آخره بقى: «بيانات التحويل ظاهرة له. لما العربون يوصلك، دوس هنا:»
