-- مساعد واتساب: ردود محارب، الأسئلة اللي مستنية رده، سجل المحادثات، والإعدادات
create table if not exists public.bot_answers (
  id bigserial primary key,
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bot_questions (
  id bigserial primary key,
  wa_phone text not null,
  customer_name text,
  question text not null,
  answer text,
  status text not null default 'pending' check (status in ('pending','answered','dismissed')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);

create table if not exists public.bot_messages (
  id bigserial primary key,
  wa_phone text not null,
  role text not null check (role in ('customer','bot','owner')),
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists bot_messages_phone_idx on public.bot_messages (wa_phone, created_at desc);

create table if not exists public.bot_config (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  assistant_name text not null default 'مساعد عقار محارب',
  greeting text not null default 'أهلًا بيك في عقار محارب، أنا المساعد. تحب أساعدك في إيه؟',
  rules text not null default 'ما تأكدش أي حجز ولا تدي خصم. لما العميل يبقى جاهز يحجز ابعتله لينك الحجز وبلّغ محارب.',
  updated_at timestamptz not null default now()
);
insert into public.bot_config (id) values (1) on conflict do nothing;

alter table public.bot_answers enable row level security;
alter table public.bot_questions enable row level security;
alter table public.bot_messages enable row level security;
alter table public.bot_config enable row level security;

do $$ declare t text; begin
  foreach t in array array['bot_answers','bot_questions','bot_messages','bot_config'] loop
    execute format('drop policy if exists "admin all" on public.%I', t);
    execute format('create policy "admin all" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- خطوات المحادثة (بتتعدل من لوحة التحكم)
alter table public.bot_config
  add column if not exists ask_type_msg text not null default 'حضرتك بتسأل على إيجار ولا بيع؟',
  add column if not exists rent_ask_msg text not null default 'تمام. ياريت تبعتلي في رسالة واحدة: تاريخ الدخول والخروج، وعدد الليالي، وعدد الأفراد (كام كبار وكام أطفال)، ومحتاج شاليه كام غرفة.',
  add column if not exists sale_ask_msg text not null default 'تمام. ياريت تبعتلي في رسالة واحدة: القرية اللي حابب فيها، ومحتاج كام غرفة، والميزانية تقريبًا، وكاش ولا تقسيط.';

-- رسايل محارب: عرض شاليه، مش متاح، تأكيد الحجز، التعليمات، تم الحجز، التقييم
alter table public.bot_config
  add column if not exists offer_ask_msg text not null default '',
  add column if not exists unavailable_msg text not null default '',
  add column if not exists confirm_msg text not null default '',
  add column if not exists house_rules_msg text not null default '',
  add column if not exists booked_msg text not null default '',
  add column if not exists review_msg text not null default '';

-- المتابعة: رسالة بعد 3 ساعات لو العميل ما ردش (pg_cron كل نص ساعة)
alter table public.bot_config add column if not exists followup_msg text not null default 'حبيت أتابع مع حضرتك، هل الشاليه مناسب لطلبك ولا تحب أشوفلك اختيارات تانية؟';
create table if not exists public.bot_cron (id int primary key default 1 check (id = 1), token text not null);
alter table public.bot_cron enable row level security;
revoke all on public.bot_cron from anon, authenticated;
-- cron.schedule('wa-bot-followups', '*/30 * * * *', net.http_post(... action=followups, token from bot_cron ...))
