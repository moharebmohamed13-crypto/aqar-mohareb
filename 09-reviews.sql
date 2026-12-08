-- آراء العملاء + قسم "مين محارب"
-- الآراء: العميل يكتب رأيه من الموقع ← يوصل للأدمن «جديد» ← ميظهرش غير لما الأدمن يوافق عليه

create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) between 2 and 60),
  place text check (place is null or char_length(place) <= 80),          -- القرية أو المدينة
  body text not null check (char_length(trim(body)) between 5 and 600),
  rating smallint not null default 5 check (rating between 1 and 5),
  image text,                                                              -- سكرين شوت اختياري (الأدمن بس)
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  source text not null default 'site' check (source in ('site', 'admin')),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists reviews_status_idx on public.reviews (status, sort_order, created_at desc);

alter table public.reviews enable row level security;
drop policy if exists "public read approved reviews" on public.reviews;
create policy "public read approved reviews" on public.reviews
  for select to anon, authenticated using (status = 'approved' or (select public.is_admin()));
drop policy if exists "admin insert reviews" on public.reviews;
create policy "admin insert reviews" on public.reviews for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "admin update reviews" on public.reviews;
create policy "admin update reviews" on public.reviews for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin delete reviews" on public.reviews;
create policy "admin delete reviews" on public.reviews for delete to authenticated using ((select public.is_admin()));

-- العميل بيبعت رأيه من هنا بس (مش من الجدول مباشرة)
create or replace function public.submit_review(p_name text, p_body text, p_rating int default 5, p_place text default null)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'invalid_name'; end if;
  if char_length(trim(coalesce(p_body, ''))) < 5 then raise exception 'invalid_body'; end if;
  -- حماية من السبام: أقصى ٣٠ رأي جديد مستني في الساعة
  if (select count(*) from public.reviews where source = 'site' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too_many';
  end if;
  insert into public.reviews (name, place, body, rating, status, source)
  values (left(trim(p_name), 60), nullif(left(trim(coalesce(p_place, '')), 80), ''), left(trim(p_body), 600),
          greatest(1, least(5, coalesce(p_rating, 5))), 'pending', 'site')
  returning id into v_id;
  begin
    perform public.send_admin_wa('⭐ رأي عميل جديد مستني موافقتك' || E'\n'
      || 'من: ' || left(trim(p_name), 60) || E'\n'
      || repeat('★', greatest(1, least(5, coalesce(p_rating, 5)))) || E'\n'
      || left(trim(p_body), 300) || E'\n'
      || 'https://moharebmohamed13-crypto.github.io/aqar-mohareb/admin.html#/reviews');
  exception when others then null;
  end;
  return v_id;
end;
$$;
revoke execute on function public.submit_review(text, text, int, text) from public;
grant execute on function public.submit_review(text, text, int, text) to anon, authenticated;

-- قسم "مين محارب" — بيظهر في الصفحة الرئيسية لما about_visible = true
alter table public.site_settings add column if not exists about_visible boolean not null default false;
alter table public.site_settings add column if not exists about_photo text;
alter table public.site_settings add column if not exists about_title text default 'مين محارب؟';
alter table public.site_settings add column if not exists about_text text;
alter table public.site_settings add column if not exists about_stats jsonb not null default '[]'::jsonb;  -- [{"n":"75+","t":"قرية"}]
-- قسم الآراء يظهر لما يبقى فيه رأي واحد على الأقل متوافق عليه
alter table public.site_settings add column if not exists reviews_title text default 'آراء عملائنا';

-- عدد العملاء التلقائي في قسم "مين محارب"
alter table public.site_settings add column if not exists about_clients_auto boolean not null default false;
alter table public.site_settings add column if not exists about_clients_base int not null default 0 check (about_clients_base >= 0);
alter table public.site_settings add column if not exists about_clients_label text default 'عميل اتعامل معانا';
create or replace function public.client_count() returns int
language sql stable security definer set search_path = ''
as $$
  select coalesce((select about_clients_base from public.site_settings where id = 1), 0)
       + (select count(distinct regexp_replace(phone, '^(\+?20|0020)', '0')) from public.booking_requests where status = 'accepted')::int;
$$;
revoke execute on function public.client_count() from public;
grant execute on function public.client_count() to anon, authenticated;

-- كل رأي ممكن يتربط بشاليه (لينك الرأي: index.html?chalet=<id>#review)
alter table public.reviews add column if not exists chalet_id uuid references public.chalets(id) on delete set null;
create index if not exists reviews_chalet_idx on public.reviews (chalet_id) where status = 'approved';
drop function if exists public.submit_review(text, text, int, text);
-- submit_review(p_name, p_body, p_rating, p_place, p_chalet) — نفس المنطق اللي فوق + بيسجل الشاليه (اتطبق على قاعدة البيانات)

-- رقم موبايل كاتب الرأي (اختياري) في جدول لوحده، الأدمن بس اللي يشوفه
create table if not exists public.review_contacts (review_id bigint primary key references public.reviews(id) on delete cascade, phone text not null);
alter table public.review_contacts enable row level security;
-- policies: admin select/delete · submit_review(..., p_chalet, p_phone) بيسجل الرقم هنا (اتطبق على قاعدة البيانات)
