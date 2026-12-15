-- طريقة الحجز لكل شاليه: calendar = تقويم وحجز (الافتراضي) ، ask = اسأل عن الإتاحة بواتساب
alter table public.chalets add column if not exists booking_mode text not null default 'calendar'
  constraint chalets_booking_mode_check check (booking_mode in ('calendar','ask'));
