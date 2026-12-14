-- ترتيب ظهور الشاليهات يدويًا من لوحة التحكم (الأصغر يظهر الأول، والفاضي في الآخر)
alter table public.chalets add column if not exists sort_order int;
