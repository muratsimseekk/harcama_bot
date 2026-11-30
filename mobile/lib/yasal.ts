// Uygulama içi yasal metinler. Kanonik (güncel) sürüm YASAL_URL'de yayınlanır;
// mağaza inceleme ekibi ve çevrimdışı kullanım için burada da tutulur.
// Değiştirdiğinde docs/gizlilik-politikasi.md ve docs/kullanim-kosullari.md ile eşitle.

export const YASAL_URL = {
  gizlilik: "https://nimustudio.com/paraizi/gizlilik",
  kosullar: "https://nimustudio.com/paraizi/kosullar",
  hesapSilme: "https://nimustudio.com/paraizi/hesap-silme",
};

/** İngilizce sürümler (Türkçe adresler değişmez; bunlar ek sayfalar). */
export const YASAL_URL_EN = {
  gizlilik: "https://nimustudio.com/paraizi/privacy",
  kosullar: "https://nimustudio.com/paraizi/terms",
  hesapSilme: "https://nimustudio.com/paraizi/account-deletion",
};

export const DESTEK_EPOSTA = "info@nimustudio.com";

export const GIZLILIK_METNI = `GİZLİLİK POLİTİKASI
Son güncelleme: 2026-11-30
Geliştirici: nimustudio · Veri sorumlusu: Murat Şimşek, Şehitkamil / Gaziantep

Bu politika, "Paraİzi" uygulamasını kullandığında hangi kişisel verilerini, neden ve nasıl
işlediğimizi; kimlerle paylaştığımızı ve haklarını açıklar. Uygulama 6698 sayılı KVKK ve —
AB'deki kullanıcılar için — GDPR kapsamında yürütülür.

1) TOPLADIĞIMIZ VERİLER
• E-posta adresi — kimlik doğrulama, giriş, şifre sıfırlama (e-posta/şifre veya Google ile giriş).
• Ad (isteğe bağlı) — uygulama içinde seni/hane üyelerini tanımlamak.
• Şifre — bize açık metin ulaşmaz; kimlik sağlayıcımız (Supabase) tek yönlü şifreleyerek saklar.
• Harcama/gelir kayıtların — tutar, kategori, tarih, açıklama, not. Bütçe takibi ve özet için.
• Sesli/yazılı işlem girdileri — metne çevirmek ve tutar/kategori/tarih çıkarmak için.
• Kategori, bütçe ve hedef ayarların.
• Hane bilgisi — bir haneye katılır/oluşturursan, üyelerle harcamaları ortak görmek için.
• Dil, para birimi ve saat dilimi tercihin — metinleri, tutarları ve günleri doğru göstermek için.
• Bildirimler — izin verirsen akşam özeti ve hatırlatmalar cihazında yerel olarak planlanır.
  (Eski sürümler bütçe/hedef bildirimleri için cihaz bildirim jetonunu sunucuya kaydeder.)
• Reklam kimliği ve genel cihaz bilgisi — Free katmanda ödüllü reklam izlersen, Google
  AdMob'un reklam sunması ve ödülü doğrulaması için.
• Kısa süreli teknik/hata kayıtları (çökme raporu, cihaz modeli, işletim sistemi, uygulama
  sürümü) — hata teşhisi ve kötüye kullanımı önlemek için.
• Kullanım istatistikleri — hangi ekranın açıldığı, bir özelliğin kullanılıp kullanılmadığı
  gibi adlandırılmış olaylar; kimlik olarak yalnız rastgele kullanıcı numaran. Tutar, açıklama,
  kategori adı, e-posta, ad ve konum GÖNDERİLMEZ; ekran kaydı yapılmaz. Ayarlar → "Kullanım
  istatistikleri"nden kapatabilirsin. AEA, İngiltere ve İsviçre'de varsayılan olarak kapalıdır;
  yalnız sen açarsan başlar.

TOPLAMADIKLARIMIZ: Konum, kişi listesi, banka/kart bilgisi. Uygulama hiçbir bankaya veya
ödeme sistemine bağlanmaz. Verini satmıyoruz.

2) SESLİ GİRDİLER
Sesli işlem eklediğinde ses kaydın, metne çevrilmek üzere yapay zeka sağlayıcımıza gönderilir.
Ses dosyası işlendikten hemen sonra sunucularımızdan SİLİNİR; kalıcı saklanmaz. Yalnızca
çevrilen metinden çıkarılan işlem kaydı, onayınla hesabına kaydedilir.

3) PAYLAŞIM (VERİ İŞLEYENLER)
Verini üçüncü kişilere satmayız. Uygulamanın çalışması için:
• Supabase, Inc. (ABD) — kimlik doğrulama + veritabanı.
• Groq, Inc. (ABD) — yapay zeka: ses→metin ve işlem çıkarımı.
• Render Inc. (ABD) — uygulama sunucusu.
• Expo/EAS (ABD) — uygulama güncellemeleri ve eski sürümlerde push bildirim iletimi.
• Functional Software, Inc. / Sentry (AB) — hata/çökme raporlama.
• PostHog Inc. (AB) — kullanım istatistikleri.
• Google (ABD) — Google ile giriş ve AdMob reklamları.
• Apple / Google — uygulama dağıtımı ve abonelik ödemeleri.
Yurt dışına (ABD) aktarım, hizmetin sağlanması için gereklidir ve kayıt olurken açık
rızanla gerçekleşir. Yasal zorunluluk hâlinde yetkili mercilerle paylaşabiliriz.

4) REKLAM (GOOGLE ADMOB)
Free katmanda günlük ortak kayıt hakkın (elle veya sesli/yazılı yapay zeka ile eklediğin
her kayıt bu haktan düşer) dolunca isteğe bağlı, tavansız ödüllü video reklam izleyerek ek
hak kazanabilirsin — hak her gece yarısı sıfırlanır. Pro üyelikte hiç reklam gösterilmez,
hak sınırsızdır. Reklamları Google AdMob sağlar; reklam gösterimi ve ödül doğrulaması için
AdMob'a reklam kimliğin ve genel cihaz bilgisi iletilir. iOS'ta ilk reklamdan önce İzleme
Şeffaflığı izni istenir — izin vermesen de reklam izleyip kredi kazanabilirsin. AEA,
İngiltere ve İsviçre'de reklamlardan önce Google'ın onay penceresi (UMP) gösterilir; seçimini
Ayarlar → "Reklam gizlilik seçenekleri"nden değiştirebilirsin. Ödül, sunucu tarafında (AdMob
Server-Side Verification) doğrulanır.

5) SAKLAMA SÜRESİ
Hesap ve işlem verilerin, hesabın aktif olduğu sürece saklanır. Hesabını sildiğinde tüm
kayıtların ve kimlik bilgilerin kalıcı olarak silinir (en geç 30 gün içinde yedeklerden de).
Ses kayıtları saklanmaz.

6) HAKLARIN (KVKK m.11 / GDPR)
Verilerinin işlenip işlenmediğini öğrenme, erişme ve kopyasını alma, düzeltme, SİLME
(uygulama içinden "Ayarlar → Hesabı Sil" ile kendin yapabilirsin; uygulamaya
erişemiyorsan: ${YASAL_URL.hesapSilme}), işlemeye itiraz, rızanı geri çekme.
Talepler için: ${DESTEK_EPOSTA} — en geç 30 gün içinde yanıtlarız.

7) GÜVENLİK
Tüm veri aktarımı HTTPS/TLS ile şifrelenir. Şifren tek yönlü şifrelenir. Veritabanı erişimi
yetkili sunucularımızla sınırlıdır.

8) ÇOCUKLAR
Uygulama 18 yaş altına yönelik değildir; bilerek 18 yaş altından veri toplamayız.

9) DEĞİŞİKLİKLER
Politikayı güncelleyebiliriz; önemli değişiklikleri uygulama içinde bildiririz. Güncel sürüm
${YASAL_URL.gizlilik} adresinde yayınlanır.

10) İLETİŞİM
Veri sorumlusu: Murat Şimşek (nimustudio), Şehitkamil / Gaziantep, Türkiye
E-posta: ${DESTEK_EPOSTA}
`;

export const KOSULLAR_METNI = `KULLANIM KOŞULLARI
Son güncelleme: 2026-10-09

"Paraİzi" uygulamasını kullanarak bu koşulları kabul etmiş olursun.

1) HİZMET
Uygulama, harcama ve gelirlerini elle veya sesle kaydedip bütçe/hedef takibi ve özet/analiz
sunan bir kişisel finans aracıdır. Bir bankacılık, yatırım danışmanlığı veya para transferi
hizmeti DEĞİLDİR. Sunduğu özetler bilgilendirme amaçlıdır; finansal kararlarından sen
sorumlusun.

2) HESAP
Kayıt için geçerli bir e-posta ve şifre ya da bir Google hesabı gerekir. Hesap güvenliğinden ve hesabında yapılan
işlemlerden sen sorumlusun. 18 yaşından büyük olmalısın. Hesabını istediğin zaman
"Ayarlar → Hesabı Sil" ile silebilirsin.

3) ÜYELİK VE ÖDEMELER
Uygulama iki katmanda sunulur: Free (reklamlı, ücretsiz) ve ücretli Pro. Free katmanda
günlük ortak bir kayıt hakkın vardır — elle veya sesli/yazılı yapay zeka ile eklediğin her
kayıt bu haktan düşer, hak her gece yarısı sıfırlanır; isteğe bağlı ödüllü video reklam
izleyerek ek hak kazanabilirsin. Pro'da bu sınır yoktur. TÜM ÖDEMELER YALNIZCA App Store
(Apple) veya Google Play üzerinden alınır; uygulama dışında ödeme yöntemi sunmayız.
Abonelikler iptal edilmezse dönem sonunda otomatik yenilenir (bitiminden en az 24 saat önce
iptal edilmezse). Abonelik yönetimi/iptali cihazının App Store / Google Play ayarlarından
yapılır. İadeler Apple/Google politikalarına tabidir.

4) KABUL EDİLEBİLİR KULLANIM
Uygulamayı yasa dışı amaçlarla, başkalarının haklarını ihlal ederek, sistemi kötüye
kullanarak veya otomatik araçlarla kullanamazsın.

5) İÇERİĞİN
Girdiğin veriler sana aittir. Uygulamayı çalıştırmak için (saklama, işleme, yapay zeka ile
analiz) bize sınırlı kullanım izni vermiş olursun. Ayrıntı: Gizlilik Politikası.

6) HİZMETİN SUNUMU
Uygulamayı "olduğu gibi" sunuyoruz; kesintisiz/hatasız çalışacağını garanti etmiyoruz.
Yapay zeka çıkarımları hatalı olabilir; kaydetmeden önce kontrol etmek senin sorumluluğun.

7) SORUMLULUĞUN SINIRLANMASI
Yasaların izin verdiği ölçüde, kullanımdan doğan dolaylı zararlardan sorumlu değiliz.

8) FESİH
Koşulları ihlal edersen hesabını askıya alabilir/kapatabiliriz. Sen de hesabını silerek
ayrılabilirsin.

9) UYGULANACAK HUKUK
Türkiye Cumhuriyeti hukuku uygulanır. Uyuşmazlıklarda Gaziantep mahkemeleri ve icra
daireleri yetkilidir.

10) İLETİŞİM
Murat Şimşek (nimustudio) — Şehitkamil / Gaziantep — ${DESTEK_EPOSTA}
`;

export const PRIVACY_TEXT = `PRIVACY POLICY
Last updated: 2026-11-30
Developer: nimustudio · Data controller: Murat Şimşek, Şehitkamil / Gaziantep, Türkiye

This policy explains what personal data we process when you use the "Paraİzi" app, why and how
we process it, who we share it with, and your rights. The app is operated in line with the
Turkish Personal Data Protection Law (KVKK No. 6698), the EU GDPR and the UK GDPR, and applicable
US state privacy laws (including the CCPA/CPRA).

1) DATA WE COLLECT
• Email address — authentication, sign-in and password reset (email/password or Google sign-in).
• Name (optional) — to identify you and household members inside the app.
• Password — never reaches us in plain text; our identity provider (Supabase) stores it hashed.
• Your expense/income entries — amount, category, date, description, note. For budgeting and summaries.
• Voice/text entry inputs — to transcribe them and extract amount, category and date.
• Your category, budget and goal settings.
• Language, currency and time zone preferences — to show texts, amounts and days correctly.
• Notifications — if you allow them, the evening summary and reminders are scheduled locally on
  your device. (Older app versions store a device push token on our server for budget/goal alerts.)
• Advertising ID and general device information — if you watch a rewarded ad on the Free tier,
  so Google AdMob can serve the ad and verify the reward.
• Short-lived technical/error logs (crash reports, device model, OS, app version) — to diagnose
  errors and prevent abuse.
• Usage statistics — named events such as which screen was opened or whether a feature was used;
  identified only by a random user number. Amounts, descriptions, category names, email, name and
  location are NOT sent; no screen recording. You can turn this off under Settings → "Usage
  statistics". In the EEA, the UK and Switzerland it is OFF by default and starts only if you turn it on.

WHAT WE DON'T COLLECT: location, contacts, bank or card details. The app does not connect to any
bank or payment system. We do not sell your data and we do not "share" it for cross-context
behavioral advertising.

2) VOICE INPUT
When you add an entry by voice, your recording is sent to our AI provider to be transcribed.
The audio is DELETED from our servers right after processing and is never stored. Only the entry
extracted from the transcript is saved to your account, after you confirm it.

3) SHARING (PROCESSORS)
We don't sell your data. To run the app we use:
• Supabase, Inc. (USA) — authentication + database.
• Groq, Inc. (USA) — AI: speech-to-text and entry extraction.
• Render Inc. (USA) — application server.
• Expo/EAS (USA) — app updates and push delivery in older versions.
• Functional Software, Inc. / Sentry (EU) — error/crash reporting.
• PostHog Inc. (EU) — usage statistics.
• Google (USA) — Google sign-in and AdMob ads.
• Apple / Google — app distribution and subscription payments.
Transfers outside your country (e.g. to the USA) are necessary to provide the service and take
place with your explicit consent given at sign-up; for EEA/UK users they rely on the European
Commission's Standard Contractual Clauses / UK addendum or adequacy decisions. We may disclose
data to competent authorities where legally required.

4) ADVERTISING (GOOGLE ADMOB)
On the Free tier you have a shared daily entry allowance (every entry you add manually or with
voice/text AI counts toward it). When it runs out you can optionally watch rewarded video ads,
without limit, to earn more — the allowance resets every midnight. Pro has no ads and no limit.
Ads are provided by Google AdMob; your advertising ID and general device information are sent to
AdMob to serve ads and verify rewards. On iOS, App Tracking Transparency permission is requested
before the first ad — you can still watch ads and earn entries without it. In the EEA, the UK and
Switzerland, Google's consent form (UMP) is shown before ads; you can change your choice under
Settings → "Ad privacy options". Rewards are verified server-side (AdMob Server-Side Verification).

5) RETENTION
Account and entry data are kept while your account is active. When you delete your account, all
entries and identity data are permanently deleted (from backups within 30 days at the latest).
Voice recordings are not stored.

6) YOUR RIGHTS
Depending on where you live (KVKK, GDPR/UK GDPR, CCPA/CPRA and similar laws) you can: know whether
your data is processed, access it and get a copy, correct it, DELETE it (in the app under
"Settings → Delete Account"; if you can't access the app: ${YASAL_URL_EN.hesapSilme}), object to
or restrict processing, withdraw consent, and lodge a complaint with your data protection
authority. We will not discriminate against you for exercising your rights.
Requests: ${DESTEK_EPOSTA} — we reply within 30 days at the latest.

7) SECURITY
All data in transit is encrypted with HTTPS/TLS. Passwords are hashed. Database access is
restricted to our authorized servers.

8) CHILDREN
The app is not intended for anyone under 18; we do not knowingly collect data from minors.

9) CHANGES
We may update this policy; we will notify you in the app of significant changes. The current
version is published at ${YASAL_URL_EN.gizlilik}.

10) CONTACT
Data controller: Murat Şimşek (nimustudio), Şehitkamil / Gaziantep, Türkiye
Email: ${DESTEK_EPOSTA}
`;

export const TERMS_TEXT = `TERMS OF USE
Last updated: 2026-11-30

By using the "Paraİzi" app you agree to these terms.

1) THE SERVICE
The app is a personal finance tool that lets you record your expenses and income manually or by
voice, track budgets and goals, and see summaries and insights. It is NOT a banking, investment
advice or money transfer service. Its summaries are for information only; you are responsible
for your financial decisions.

2) ACCOUNT
You need a valid email and password or a Google account to sign up. You are responsible for
keeping your account secure and for activity in it. You must be 18 or older. You can delete your
account at any time under "Settings → Delete Account".

3) MEMBERSHIP AND PAYMENTS
The app comes in two tiers: Free (ad-supported) and paid Pro. On Free you have a shared daily
entry allowance — every entry you add manually or with voice/text AI counts toward it, and it
resets every midnight; you can optionally watch rewarded video ads to earn more. Pro has no such
limit. ALL PAYMENTS ARE TAKEN ONLY through the App Store (Apple) or Google Play; we offer no
payment method outside the app. Subscriptions renew automatically at the end of each period
unless cancelled at least 24 hours before it ends. You manage or cancel subscriptions in your
device's App Store / Google Play settings. Refunds are subject to Apple/Google policies.

4) ACCEPTABLE USE
You may not use the app for unlawful purposes, in ways that infringe others' rights, to abuse
the system, or with automated tools.

5) YOUR CONTENT
The data you enter belongs to you. You grant us a limited license to use it only to run the app
(storage, processing, AI analysis). Details: Privacy Policy.

6) AVAILABILITY
We provide the app "as is" and do not guarantee that it will run uninterrupted or error-free.
AI extractions can be wrong; checking them before saving is your responsibility.

7) LIMITATION OF LIABILITY
To the extent permitted by law, we are not liable for indirect damages arising from use. Nothing
in these terms limits rights you have under mandatory consumer protection laws of your country.

8) TERMINATION
We may suspend or close your account if you breach these terms. You can leave at any time by
deleting your account.

9) GOVERNING LAW
These terms are governed by the laws of the Republic of Türkiye; the courts and enforcement
offices of Gaziantep have jurisdiction, without prejudice to mandatory consumer protection rules
of your country of residence.

10) CONTACT
Murat Şimşek (nimustudio) — Şehitkamil / Gaziantep, Türkiye — ${DESTEK_EPOSTA}
`;
