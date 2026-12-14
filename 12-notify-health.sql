-- إنذار التنبيهات يظهر بس لو التنبيهات واقفة فعلًا:
-- الفشل يتحسب لو خلصت محاولات الإعادة، وبعده ماوصلش أي تنبيه بنجاح.
-- ومهلة CallMeBot بقت ٣٠ ثانية بدل ١٥.
create or replace function public.notify_health() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare r jsonb; ok timestamptz;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.notify_log l set
    status = case when h.error_msg is not null or h.status_code is distinct from 200 or h.content ilike '%invalid%' or h.content ilike '%error%' then 'failed' else 'sent' end,
    detail = case when h.error_msg is not null then left(h.error_msg, 300)
                  when h.status_code is distinct from 200 then 'CallMeBot رد بكود ' || h.status_code
                  when h.content ilike '%invalid%' or h.content ilike '%error%' then left(regexp_replace(h.content, '<[^>]+>', ' ', 'g'), 300)
                  else null end
  from net._http_response h
  where l.status = 'queued' and l.net_id = h.id;
  select max(at) into ok from public.notify_log where status = 'sent';
  with bad as (
    select * from public.notify_log
    where at > now() - interval '7 days'
      and at > coalesce(ok, '-infinity'::timestamptz)
      and (status = 'skipped' or (status = 'failed' and (tries >= 2 or msg is null or at < now() - interval '10 minutes')))
  )
  select jsonb_build_object(
    'bad', (select count(*) from bad),
    'last_bad', (select jsonb_build_object('at', at, 'detail', detail, 'request_id', request_id) from bad order by at desc limit 1),
    'last_ok', ok
  ) into r;
  return r;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.notify_wa(text,bigint)', 'public.notify_retry()'] loop
    execute replace(pg_get_functiondef(f::regprocedure), 'timeout_milliseconds := 15000', 'timeout_milliseconds := 30000');
  end loop;
end $$;
