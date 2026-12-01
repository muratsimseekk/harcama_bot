# Paraİzi — Google Play mağaza metinleri ve form cevapları

> Play Console'a kopyala-yapıştır için. Uygulama değişirse burayı güncelle.
> Hazırlandı: 2026-10-09 · Bkz. `GOOGLE-PLAY-REHBERI.md` Aşama 3

---

## Geliştirici / iletişim bilgileri (Play Console → Ayarlar → Geliştirici hesabı + Mağaza ayarları)

| Alan | Değer |
|---|---|
| Geliştirici adı (mağazada görünür) | **nimustudio** |
| İletişim e-postası (herkese açık) | **info@nimustudio.com** |
| Web sitesi | **https://nimustudio.com** |
| Telefon (isteğe bağlı) | boş bırak |
| Gizlilik politikası | **https://nimustudio.com/paraizi/gizlilik** |
| Hesap silme bağlantısı (Veri güvenliği) | **https://nimustudio.com/paraizi/hesap-silme** |
| Hesap sahibi (Google'a, gizli) | Murat Şimşek · Şehitkamil / Gaziantep · muratsimsek@nimustudio.com |

> Bireysel hesapta Google, adresini mağazada gösterebilir (ör. ödeme alan geliştiricilerde).
> Ev adresi görünsün istemezsen şimdilik il/ilçe düzeyinde bırak.

---

## Ana mağaza girişi (Grow → Store presence → Main store listing) · dil: Türkçe

**Uygulama adı** (≤30): `Paraİzi: Sesli Harcama Takibi` (29 karakter)
— Play'de aramada en ağır basan alan ad. "harcama takibi" ana arama terimi; "sesli" rakiplerden
ayıran özellik ve az rekabetli. "AI" Türkçe aramada az aranıyor ("yapay zeka" aranıyor), o
yüzden kısa ve tam açıklamaya kondu. (2026-10-21)

**Kısa açıklama** (≤80):
```
Harcamanı söyle, yapay zeka kaydetsin. Bütçe ve gider takibi tek uygulamada.
```

**Tam açıklama** (≤4000, 2188 karakter) — ilk 2 cümle "devamını oku"dan önce görünür:
```
Harcamanı söyle, Paraİzi kaydetsin. "Market 850, dün benzin 1200, kahve 95" demen yeterli: yapay zeka tutarı, kategoriyi ve tarihi kendisi bulur, sen tek dokunuşla onaylarsın. Harcama takibi hiç bu kadar hızlı olmamıştı.

Paraİzi; bütçe planlama, gider takibi ve gelir-gider analizini tek bir sade uygulamada toplayan kişisel finans asistanıdır. Tablo doldurmak, form açmak, her fişi tek tek girmek yok.

Sesli ve yazılı kayıt
• Sesli söyle ya da yaz; yapay zeka harcamanı saniyeler içinde kayda dönüştürür
• Tek cümlede birden fazla harcama: market, benzin ve kahveyi aynı anda kaydet
• "Dün", "3 Mayıs" gibi tarihleri anlar; gelirleri de aynı kolaylıkla ekle
• Kaydetmeden önce her şeyi gör, istediğini düzelt
• İstersen klasik formla elle de ekleyebilirsin

Bütçe ve limitler
• Aylık harcama sınırı ve kategori bazlı bütçe koy
• Sınıra yaklaşınca ve aşınca uyarı al
• Aylık yatırım hedefini belirle, ilerlemeni izle

Analiz ve özetler
• Günlük, haftalık, aylık ve yıllık gelir-gider grafikleri
• Kategori dağılımı: paran en çok nereye gidiyor, tek bakışta gör
• Her akşam günlük, her pazar haftalık harcama özeti bildirimi
• Geçmiş işlemlerinde arama; tarih aralığı, kategori ve türe göre filtre

Kişisel, işletme ve yatırım ayrı
Kendi işin varsa işletme giderlerini ve masraflarını kişisel harcamalarından ayrı tut. Yatırım hareketlerini ayrı bir başlıkta izle. Kategorileri dilediğin gibi düzenle.

Aile bütçesi (Pro)
Eşin ya da ailenle ortak bir hane oluştur; ev giderlerini ve aile bütçesini birlikte takip edin.

Ücretsiz ve Pro
• Ücretsiz: Her gün kayıt hakkı. Hakkın bitince isteğe bağlı kısa bir ödüllü video izleyerek ek hak kazanırsın.
• Pro: Sınırsız kayıt, reklamsız kullanım ve aile paylaşımı. Aylık ya da yıllık abonelik; Google Play hesabından istediğin zaman iptal edebilirsin.

Gizlilik önce gelir
• Bankana ya da kartına bağlanmaz; kart veya hesap bilgisi istemez
• Sesli kayıtların yalnızca metne çevrilmek için işlenir, saklanmaz
• Verilerini satmayız. Hesabını ve tüm verilerini uygulama içinden silebilirsin

Paraİzi bir bankacılık ya da yatırım danışmanlığı hizmeti değildir; sunduğu özetler bilgilendirme amaçlıdır.

Soru ve önerilerin için: info@nimustudio.com
```

### Build 11 yayına girince — v2 metinler (ŞİMDİ KOYMA: olmayan özelliği vaat etmek politika ihlali)

**Kısa açıklama v2** (77/80) — "gelir gider" arama kalıbı eklendi:
```
Harcamanı söyle, yapay zeka kaydetsin. Gelir gider ve bütçe takibi tek yerde.
```

**Tam açıklama v2** (2907 karakter) — ilk örnek 2 kayıt: Free'de günde 3 hak var, mağazadaki
örnek tek denemede hakkın hepsini bitirmesin. Yeni: limit/hedef seçimi, kategori kıyası,
tekrarlayan, döviz, Excel/PDF, "Günde 3 kayıt". Kaynak: docs/BUYUME-ANALIZI.md §1.4.
```
Harcamanı söyle, Paraİzi kaydetsin. "Market 850, dün benzin 1200" demen yeterli: yapay zeka tutarı, kategoriyi ve tarihi kendisi bulur, sen tek dokunuşla onaylarsın. Gelir gider ve harcama takibi hiç bu kadar hızlı olmamıştı.

Paraİzi; bütçe planlama, gider takibi ve gelir-gider analizini tek bir sade uygulamada toplayan kişisel finans asistanıdır. Tablo doldurmak, form açmak, her fişi tek tek girmek yok.

Sesli ve yazılı kayıt
• Sesli söyle ya da yaz; yapay zeka harcamanı saniyeler içinde kayda dönüştürür
• Tek cümlede birden fazla harcama: market ve benzini aynı anda kaydet
• "Dün", "3 Mayıs" gibi tarihleri anlar; gelirleri de aynı kolaylıkla ekle
• Kaydetmeden önce her şeyi gör, istediğini düzelt
• Sık girdiğin harcamalar tek dokunuşla: hızlı ekle
• İstersen klasik formla elle de ekleyebilirsin

Bütçe, limit ve hedefler
• Her kategoriye ister limit ister hedef koy: harcamada üst sınır, birikimde ulaşmak istediğin tutar
• Aylık harcama sınırı; sınıra yaklaşınca ve aşınca uyarı
• Hedefine ulaştığında haber verir
• Aylık yatırım ve birikim hedefini belirle, ilerlemeni izle

Analiz ve özetler
• Günlük, haftalık, aylık, yıllık ya da istediğin tarih aralığında gelir-gider grafikleri
• Kategori kıyası: her kategoride geçen döneme göre yüzde kaç arttı ya da azaldı
• Bir kategoriye dokun: o kategorideki tüm harcamalar ve son 6 ayın trendi
• Her akşam günlük, her pazar haftalık özet bildirimi
• Geçmiş işlemlerinde arama; tarih aralığı, kategori ve türe göre filtre

Kira, fatura, abonelik otomatik
• Tekrarlayan kayıtlar: her ay aynı gün kendiliğinden eklenir, bir daha girmezsin

Dolar ve euro
• Toplamları ₺, $ ya da € olarak gör; her kayıt kendi gününün TCMB kuruyla çevrilir

Kişisel, işletme ve yatırım ayrı
Kendi işin varsa işletme giderlerini ve masraflarını kişisel harcamalarından ayrı tut. Yatırım hareketlerini ayrı bir başlıkta izle. Kategorileri dilediğin gibi düzenle.

Aile bütçesi (Pro)
Eşin ya da ailenle ortak bir hane oluştur; ev giderlerini ve aile bütçesini birlikte takip edin.

Excel ve PDF dökümü (Pro)
Tüm kayıtlarını ya da tek bir kategoriyi, seçtiğin tarih aralığıyla Excel veya PDF olarak indir ve paylaş.

Ücretsiz ve Pro
• Ücretsiz: Günde 3 kayıt, analiz, limit ve hedefler, 3 tekrarlayan kayıt. Hakkın bitince isteğe bağlı kısa bir ödüllü video izleyerek ek hak kazanırsın.
• Pro: Sınırsız kayıt, reklamsız kullanım, aile paylaşımı, Excel/PDF dökümü ve sınırsız tekrarlayan kayıt. Aylık ya da yıllık abonelik; Google Play hesabından istediğin zaman iptal edebilirsin.

Gizlilik önce gelir
• Bankana ya da kartına bağlanmaz; kart veya hesap bilgisi istemez
• Sesli kayıtların yalnızca metne çevrilmek için işlenir, saklanmaz
• Verilerini satmayız. Hesabını ve tüm verilerini uygulama içinden silebilirsin

Paraİzi bir bankacılık ya da yatırım danışmanlığı hizmeti değildir; sunduğu özetler bilgilendirme amaçlıdır.

Soru ve önerilerin için: info@nimustudio.com
```

**Kategori:** Finans · **Etiketler:** Bütçe, Harcama takibi, Kişisel finans (Play'in listesinden en yakınları)

**Görseller:** ikon 512×512 · feature graphic 1024×500 · telefon ekran görüntüleri 4-6 adet
(→ rehber 2.1 / 3.4)

---

## Uygulama erişimi (Policy → App content → App access)

Seçim: **"Uygulamadaki işlevlerin tümü veya bir kısmı kısıtlanmış"** → talimat ekle:

| Alan | Değer |
|---|---|
| Talimat adı | Demo hesap |
| Kullanıcı adı / e-posta | `demo@nimustudio.com` *(rehber 2.6'da oluşturulacak)* |
| Şifre | *(demo hesabı açınca yaz)* |
| Diğer bilgiler | aşağıdaki metin |

```
Giriş ekranında yukarıdaki e-posta ve şifreyi girip "Giriş Yap"a dokunun. Hesapta örnek işlemler, bir bütçe ve bir hedef hazırdır.
- İşlem eklemek için alt menünün ortasındaki Ekle sekmesi: yazarak ("kahve 90") veya mikrofon ile sesli ekleme.
- Ücretsiz katmanda günlük kayıt hakkı bitince isteğe bağlı ödüllü reklam izlenerek ek hak kazanılır.
- Pro abonelik: Profil > Üyelik (Google Play Billing).
- Destek: Profil > Ayarlar > Bize Yaz. Hesap silme: Profil > Ayarlar > Hesabı Sil.
Not: Sunucu ilk istekte birkaç saniye geç yanıt verebilir.
```

---

## Reklamlar (App content → Ads)
**Evet, uygulamam reklam içeriyor.** (Yalnız kullanıcının kendi başlattığı ödüllü video — Google AdMob.)

## Reklam kimliği (App content → Advertising ID)
**Evet** → Kullanım amacı: **Reklam veya pazarlama**. (AdMob SDK, `AD_ID` izni manifest'te.)

## Hedef kitle ve içerik (Target audience)
Yaş grubu: **18 ve üzeri** · Çocuklara hitap ediyor mu: **Hayır**

## İçerik derecelendirmesi (IARC anketi)
- E-posta: info@nimustudio.com · Kategori: **"Diğer tüm uygulama türleri"** (oyun değil)
- Şiddet, cinsellik, küfür, uyuşturucu, kumar, korku: **Hayır**
- Kullanıcılar birbiriyle iletişim kuruyor / içerik paylaşıyor mu: **Hayır**
  (hane paylaşımı yalnız davet edilen kişiler arasında işlem görme; mesajlaşma yok)
- Kullanıcının konumunu paylaşıyor mu: **Hayır** · Dijital ürün satın alımı: **Evet** (abonelik)
- Beklenen sonuç: **3+ / PEGI 3 / Genel**

## Finansal özellikler beyanı (App content → Financial features)
Paraİzi; banka hesabı, kredi, ödeme, para transferi, yatırım işlemi, kripto alım-satımı
**sunmaz**. Kişisel bütçe/harcama kaydı tutar. → "Uygulamam bu finansal özelliklerin hiçbirini
sunmuyor" (formda "kişisel finans yönetimi/bütçe" seçeneği varsa onu işaretle).

## Diğer beyanlar
Devlet uygulaması: Hayır · Sağlık: Hayır · Haber: Hayır · COVID-19: Hayır ·
Veri güvenliği: `GOOGLE-PLAY-REHBERI.md` §3.3 tablosu

---

## Production erişimi başvurusu (14 günlük kapalı testten sonra) — taslak cevaplar
- **Test kullanıcılarını nasıl buldun?** Arkadaş, aile ve iş çevresinden Android kullanan gönüllüler.
- **Test sırasında neleri denediler?** Kayıt/giriş (e-posta ve Google), yazılı ve sesli işlem
  ekleme, bütçe ve hedefler, analiz grafikleri, ödüllü reklam ve Pro abonelik akışı.
- **Geri bildirim ve değişiklikler:** *(test sürecinde gelenleri buraya not al)*
- **Hedef kitle:** Harcamalarını hızlıca kaydetmek isteyen Türkiye'deki yetişkin kullanıcılar ve küçük işletme sahipleri.
- **Uygulamanın değeri:** Yazarak veya konuşarak saniyeler içinde kayıt; banka bağlantısı gerektirmeyen gizlilik odaklı bütçe takibi.

---

## English store listing (Play Console → Main store listing → Manage translations → English (United States) — en-US; also add en-GB, en-AU, en-CA, en-IN by copying)

> Hazırlandı: 2026-11-30 · build 12 (İngilizce arayüz, USD varsayılan, yerel 21:00 bildirimi, UMP).
> İngilizce cihazda uygulama otomatik İngilizce açılır ve para birimi USD olur (Ayarlar → Para birimi'nden
> EUR/GBP/TRY seçilebilir). Gizlilik politikası alanı tek URL kabul eder: Türkçe adres kalabilir,
> sayfanın üstünde "English" bağlantısı var. İstersen İngilizce adres: https://nimustudio.com/paraizi/privacy

**App name** (30/30): `Paraİzi: Voice Expense Tracker`

**Short description** (75/80):
```
Say your expense, AI logs it. Budget and expense tracker in one simple app.
```

**Full description:**
```
Say it, Paraİzi saves it. Just say "Groceries 85, gas yesterday 40" — AI finds the amount, the category and the date, and you confirm with one tap. Tracking your spending has never been this fast.

Paraİzi is a personal finance assistant that brings budgeting, expense tracking and income vs. expense insights together in one simple app. No spreadsheets, no long forms, no typing in every receipt.

Voice and text entry
• Speak or type — AI turns your words into entries in seconds
• Several expenses in one sentence: log groceries and gas at once
• Understands dates like "yesterday" or "May 3"; add income just as easily
• Review everything before saving and fix anything you like
• Quick add for the expenses you enter most
• Prefer a classic form? Add entries manually too

Budgets, limits and goals
• Set a limit or a goal for any category: a cap on spending, or a target to save toward
• A monthly spending limit, with alerts as you get close and when you go over
• Get notified when you reach a goal
• Set a monthly saving and investing goal and track your progress

Insights and summaries
• Income and expense charts by day, week, month, year or any date range
• Category comparison: how much each category went up or down vs. the last period
• Tap a category to see every expense in it and its 6-month trend
• A summary of your day every evening at 9 PM, and a weekly recap every Sunday
• Search your history; filter by date range, category and type

Rent, bills and subscriptions on autopilot
• Recurring entries are added automatically on the same day every month

Your currency
• USD, EUR, GBP or TRY — pick the one you use

Personal, business and investments kept apart
Run your own business? Keep business expenses separate from personal spending. Track investments under their own heading. Edit categories any way you like.

Family budget (Pro)
Create a shared household with your partner or family and track home expenses and the family budget together.

Excel and PDF export (Pro)
Export all your entries, or a single category, for any date range as Excel or PDF and share it.

Free and Pro
• Free: 3 entries a day, insights, limits and goals, 3 recurring entries. When you run out, optionally watch a short rewarded video to earn more.
• Pro: Unlimited entries, no ads, family sharing, Excel/PDF export and unlimited recurring entries. Monthly or yearly subscription; cancel anytime from your Google Play account.

Privacy first
• Never connects to your bank or card; never asks for card or account details
• Voice recordings are processed only to be transcribed and are never stored
• We don't sell your data. Delete your account and all your data right from the app

Paraİzi is not a banking or investment advice service; its summaries are for information only.

Questions or ideas: info@nimustudio.com
```

**Release notes (What's new) — en-US:**
```
• Paraİzi now speaks English! The app follows your phone's language.
• Your currency: USD, EUR, GBP or TRY
• A summary of your day every evening at 9 PM, plus a weekly recap on Sundays
• Voice entry understands English
```
**Sürüm notları — tr-TR:**
```
• Uygulama artık İngilizce de kullanılabiliyor (telefonun diline göre)
• Akşam özeti artık her akşam 21:00'de, telefonunun saatine göre geliyor
• Hata düzeltmeleri ve iyileştirmeler
```

**App access (demo hesap) talimatı — English:**
```
Enter the email and password above on the sign-in screen and tap "Sign In". The account already has sample entries, a budget and a goal.
- To add an entry, use the Add tab in the middle of the bottom bar: type ("coffee 4") or tap the microphone to speak.
- On the Free tier, when the daily entry allowance runs out, an optional rewarded ad grants more entries.
- Pro subscription: Profile > Membership (Google Play Billing).
- Support: Profile > Settings > Contact us. Account deletion: Profile > Settings > Delete Account.
Note: the server may take a few seconds to respond to the first request.
```

### Ülkeler (Play Console → Test and release → Production → Countries / regions → Add countries)
Karar (2026-12-01): **anadili İngilizce olan ülkeler.** İlk yayın build 17 (versionCode 17) ile.
**1. dalga — onay penceresi gerektirmeyenler:** United States, Canada, Australia, New Zealand,
Jamaica, Trinidad and Tobago, Bahamas, Barbados, Belize, Guyana, Antigua and Barbuda, Saint Lucia,
Grenada, Saint Vincent and the Grenadines, Saint Kitts and Nevis, Dominica.
**2. dalga — AdMob'da GDPR (UMP) mesajı yayınlandıktan sonra:** United Kingdom, Ireland.
Uygulama UMP penceresini zaten gösteriyor (build 12+); eksik olan AdMob → Privacy & messaging →
European regulations → mesajı oluştur → **Publish**. Yayınlanmadan bu iki ülkeye açılırsa reklam gelmez
ve politika riski olur.
(Sonra istenirse: Singapur, Hindistan, Filipinler, Güney Afrika vb. İngilizce kullanılan pazarlar.)

### Fiyat
Play Console → Monetize with Play → Products → Subscriptions → `pro_aylik` / `pro_yillik` → base plan →
**Edit prices** → ülkeleri ekle. Öneri (Türkiye ₺49,99 / ₺399,99 aynı kalır; RevenueCat'te değişiklik gerekmez):

| Ülke | Aylık | Yıllık | Not |
|---|---|---|---|
| ABD | $2.99 | $19.99 | vergi ödeme sırasında eklenir |
| Kanada | CA$3.99 | CA$27.99 | vergi ödeme sırasında eklenir |
| Avustralya | A$4.49 | A$29.99 | GST dahil fiyat |
| Yeni Zelanda | NZ$4.99 | NZ$32.99 | GST dahil fiyat |
| Birleşik Krallık | £2.49 | £16.99 | KDV dahil fiyat (2. dalga) |
| İrlanda | €2.99 | €19.99 | KDV dahil fiyat (2. dalga) |
| Karayipler | Google'ın ABD fiyatından otomatik çevirisi | | elle ayar gerekmez |

Yıllık ≈ 5,5 aylık fiyat (aylığa göre ~%44 indirim): uygulamadaki "ayda yalnız …" yazısı mağazanın
yerel fiyatından hesaplanır. Vergiyi (US sales tax, UK/IE KDV, AU/NZ GST) Google tahsil edip öder.
