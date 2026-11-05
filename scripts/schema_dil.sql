-- Kullanıcının uygulama dili: planlı anlık bildirimler bu dille gönderilir.
-- Kolon yoksa API çalışmaya devam eder, bildirimler Türkçe gider. Tekrar çalıştırılabilir.
alter table public.profiles add column if not exists dil text;
