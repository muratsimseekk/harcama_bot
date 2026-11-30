import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { api } from "./api";
import { izinVeToken } from "./bildirim";
import { _t, _tn, aktifDil } from "./dil";
import { yuzde } from "./format";
import { kategoriAdi } from "./kategoriAdi";
import { paraYaz } from "./paraBirimi";
import { supabase } from "./supabase";
import type { Islem } from "./types";

/**
 * Akşam bildirimi — sunucusuz, cihazda kurulan yerel bildirimler (NetPusula hatırlatıcısıyla aynı
 * yaklaşım). Her kullanıcıya kendi telefonunun saatiyle 21:00'de gider; yurt dışında da doğru saat.
 *
 * Uygulama her açıldığında, arka plana geçtiğinde ve bir kayıt eklenip silindikten kısa süre sonra
 * önümüzdeki günlerin bildirimleri o anki veriyle baştan kurulur:
 *  - Bu akşam (21:00 henüz geçmediyse): günün özeti; bugün hiç kayıt yoksa "bugünkü harcamalarını
 *    ekledin mi?" hatırlatması. Pazar akşamı: haftanın (Pazartesi–Pazar) özeti.
 *  - Sonraki akşamlar (uygulama açılmazsa, verisi henüz yok): kısa hatırlatma. Son 14 günde hiç
 *    kayıt yoksa kurulmaz — uygulamayı bırakmış birini her akşam rahatsız etmeyelim. 7 gün sonra
 *    kendiliğinden susar.
 *
 * Eski sürümlerdeki sunucu push'u (akşam özeti) çift bildirim olmasın diye bu sürümde kapatılır:
 * cihazın push token'ı bir kez sunucudan silinir.
 */

let Notifications: typeof import("expo-notifications") | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Notifications = require("expo-notifications");
} catch {
  Notifications = null;
}

const SAAT = 21;
const GUN_SAYISI = 7;
const ID_ON = "aksam_";
const AKTIF_GUN = 14;
const KANAL = "default";
const TOKEN_SILINDI = "sunucu_push_kapali_v1";

const gunIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const gunEkle = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

async function kanalKur() {
  if (!Notifications || Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(KANAL, {
    name: _t("Genel"),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function izinVar(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    const s = await Notifications.getPermissionsAsync();
    return s.granted || s.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  } catch {
    return false;
  }
}

async function eskileriSil() {
  if (!Notifications) return;
  const kurulu = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    kurulu.filter((b) => b.identifier.startsWith(ID_ON)).map((b) => Notifications!.cancelScheduledNotificationAsync(b.identifier)),
  );
}

function enCok(giderler: Islem[]): [string, number] | null {
  const t = new Map<string, number>();
  for (const i of giderler) t.set(i.kategori, (t.get(i.kategori) ?? 0) + i.tutar);
  let en: [string, number] | null = null;
  for (const kv of t) if (!en || kv[1] > en[1]) en = kv;
  return en;
}

const toplam = (l: Islem[]) => l.reduce((a, i) => a + i.tutar, 0);
const tutar = (x: number) => paraYaz(Math.round(x), true);

type Mesaj = { baslik: string; govde: string };

function hatirlatmaBugun(): Mesaj {
  return {
    baslik: _t("📝 Bugünkü harcamalarını ekledin mi?"),
    govde: _t("Bugün henüz bir kayıt girmedin. Unutmadan şimdi ekle, sesle söylemen yeterli 🎙️"),
  };
}

/** Günün özeti; bugün hiç kayıt yoksa hatırlatma. */
function gunlukMesaj(gun: string, giderler: Islem[], tumKayitlar: Islem[], aylikLimit: number | null): Mesaj {
  if (!tumKayitlar.some((i) => i.tarih === gun)) return hatirlatmaBugun();
  const o = giderler.filter((i) => i.tarih === gun);
  const ayBas = gun.slice(0, 8) + "01";
  const ay = toplam(giderler.filter((i) => i.tarih >= ayBas && i.tarih <= gun));
  const satir = o.length
    ? [_tn(o.length, "Bugün {0} harcama, toplam {1}.", tutar(toplam(o)))]
    : [_t("Bugün harcama yok 👏")];
  const en = enCok(o);
  if (en && o.length > 1) satir.push(_t("En çok: {0} ({1})", kategoriAdi(en[0]), tutar(en[1])));
  if (aylikLimit != null) {
    const kalan = aylikLimit - ay;
    satir.push(kalan > 0 ? _t("Bu ay bütçende {0} kaldı 💪", tutar(kalan)) : _t("Aylık bütçeni {0} aştın ⚠️", tutar(-kalan)));
  } else {
    satir.push(_t("Bu ay toplam {0} harcadın.", tutar(ay)));
  }
  satir.push(_t("Eklemeyi unuttuğun bir harcama varsa şimdi ekleyebilirsin."));
  return { baslik: _t("🌙 Bugünün özeti"), govde: satir.join("\n") };
}

/** Pazar akşamı: biten haftanın (Pazartesi–bugün) özeti. Haftada hiç harcama yoksa null. */
function haftalikMesaj(pazar: Date, giderler: Islem[]): Mesaj | null {
  const bas = gunIso(gunEkle(pazar, -6));
  const bit = gunIso(pazar);
  const oBas = gunIso(gunEkle(pazar, -13));
  const bu = giderler.filter((i) => i.tarih >= bas && i.tarih <= bit);
  if (!bu.length) return null;
  const onceki = toplam(giderler.filter((i) => i.tarih >= oBas && i.tarih < bas));
  const t = toplam(bu);
  const satir = [_tn(bu.length, "Bu hafta {0} harcama, toplam {1}.", tutar(t))];
  if (onceki > 0) {
    const fark = ((t - onceki) / onceki) * 100;
    if (fark <= -5) satir.push(_t("Geçen haftadan {0} daha az 👏", yuzde(-fark)));
    else if (fark >= 5) satir.push(_t("Geçen haftadan {0} daha fazla.", yuzde(fark)));
    else satir.push(_t("Geçen haftayla hemen hemen aynı."));
  }
  const en = enCok(bu);
  if (en) satir.push(_t("En çok: {0} ({1})", kategoriAdi(en[0]), tutar(en[1])));
  satir.push(_t("Yeni haftaya iyi başlangıçlar ✨"));
  return { baslik: _t("📊 Haftan nasıl geçti?"), govde: satir.join("\n") };
}

/** Verisi henüz olmayan akşamlar için sırayla değişen hatırlatmalar. */
function hatirlatma(gun: Date): Mesaj {
  const liste: Mesaj[] = [
    hatirlatmaBugun(),
    { baslik: _t("📝 Küçük bir hatırlatma"), govde: _t("Kahve, market, yol… Unuttuğun bir harcama varsa şimdi ekle.") },
    { baslik: _t("💰 Paranın izini sür"), govde: _t("Düzenli kayıt, ay sonunda net tablo demek. Bugünü eklemeyi unutma.") },
  ];
  return liste[Math.floor(gun.getTime() / 86_400_000) % liste.length];
}

/** Bu sürümle sunucunun akşam push'u kapanır: cihazın token'ı bir kez sunucudan silinir. */
async function sunucuPushKapat() {
  try {
    if (await AsyncStorage.getItem(TOKEN_SILINDI)) return;
    const token = await izinVeToken(false);
    if (token) await api.pushTokenSil(token);
    await AsyncStorage.setItem(TOKEN_SILINDI, "1");
  } catch {
    /* bir sonraki açılışta tekrar denenir */
  }
}

async function kur(): Promise<void> {
  if (!Notifications) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session || !(await izinVar())) {
    await eskileriSil();
    return;
  }
  await kanalKur();
  void sunucuPushKapat();

  const simdi = new Date();
  const bugun = gunIso(simdi);
  const ayBasi = gunIso(new Date(simdi.getFullYear(), simdi.getMonth(), 1));
  const enEski = gunIso(gunEkle(simdi, -15));
  const [kayitlar, butceler] = await Promise.all([
    api.listTransactions({ from: enEski < ayBasi ? enEski : ayBasi, to: bugun, limit: 500 }),
    api.listBudgets().catch(() => []),
  ]);
  const giderler = kayitlar.filter((i) => i.direction === "gider");
  const genel = butceler.find((b) => b.kapsam === "genel" && (b.tur ?? "limit") === "limit");
  const aktif = kayitlar.some((i) => i.tarih >= gunIso(gunEkle(simdi, -AKTIF_GUN)));
  if (!aktif) {
    await eskileriSil();
    return;
  }

  await eskileriSil();
  for (let k = 0; k < GUN_SAYISI; k++) {
    const an = gunEkle(simdi, k);
    an.setHours(SAAT, 0, 0, 0);
    if (an.getTime() <= simdi.getTime() + 60_000) continue;

    let m: Mesaj | null;
    if (gunIso(an) === bugun) {
      m = an.getDay() === 0 ? haftalikMesaj(an, giderler) : null;
      m ??= gunlukMesaj(bugun, giderler, kayitlar, genel?.limit_amount ?? null);
    } else {
      m = hatirlatma(an);
    }
    await Notifications.scheduleNotificationAsync({
      identifier: `${ID_ON}${gunIso(an)}`,
      content: { title: m.baslik, body: m.govde, data: { tur: "aksam", dil: aktifDil() } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: an, channelId: KANAL },
    });
  }
}

let suruyor: Promise<void> | null = null;
let tekrar = false;

/** Bildirimleri güncel veriyle yeniden kurar; aynı anda iki kurulum çakışmaz. Hata sessizce yutulur. */
export function aksamBildirimleriniKur(): Promise<void> {
  if (suruyor) {
    tekrar = true;
    return suruyor;
  }
  suruyor = kur()
    .catch(() => {})
    .finally(() => {
      suruyor = null;
      if (tekrar) {
        tekrar = false;
        void aksamBildirimleriniKur();
      }
    });
  return suruyor;
}

/** Çıkışta / hesap silinince bekleyen bildirimleri kaldırır. */
export async function aksamBildirimleriniSil(): Promise<void> {
  await eskileriSil().catch(() => {});
}
