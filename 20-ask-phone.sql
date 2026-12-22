-- رقم واتساب العميل مع سؤال الإتاحة، عشان محارب يفتح محادثته على طول
create or replace function public.ask_with_phone(p_chalet uuid, p_in date, p_out date, p_guests int, p_ref text, p_key uuid, p_token text, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
begin
  perform public.ask_availability(p_chalet, p_in, p_out, p_guests, p_ref, p_key, p_token);
  if v_phone ~ '^[0-9+]{8,20}$' then
    update public.inquiries set phone = v_phone where token = p_token and client_key = p_key and status = 'new' and phone is distinct from v_phone;
  end if;
end $$;
revoke all on function public.ask_with_phone(uuid, date, date, int, text, uuid, text, text) from public;
grant execute on function public.ask_with_phone(uuid, date, date, int, text, uuid, text, text) to anon, authenticated;
