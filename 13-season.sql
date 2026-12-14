-- أسعار المواسم (زي رأس السنة): نفس جدول العروض بنوع season، وله الأولوية على العرض
alter table public.price_offers
  add column if not exists kind text not null default 'offer' check (kind in ('offer','season')),
  add column if not exists label text,
  add column if not exists label_en text;
-- request_booking و notify_new_request: order by (o.kind = 'season') desc, o.id desc
-- owner_prices: بيعرض للمالك العروض بس (kind = 'offer')
