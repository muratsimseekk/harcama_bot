-- Kullanıcının uygulama dili, para birimi ve saat dilimi: planlı anlık bildirimler bunlarla gönderilir.
-- Kolonlar yoksa API çalışmaya devam eder, bildirimler Türkçe ve TL gider. Tekrar çalıştırılabilir.
alter table public.profiles add column if not exists dil text;
alter table public.profiles add column if not exists para_birimi text;
alter table public.profiles add column if not exists saat_dilimi text;
