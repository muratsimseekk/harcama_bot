import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { _t, aktifDil } from "@/lib/dil";
import { turkceTutar, tutarKisa } from "@/lib/format";

/**
 * İki ayrı kavram:
 *  - Ana para (hesabın para birimi): kayıtlar bu parayla tutulur. İlk açılışta dile göre seçilir
 *    (Türkçe → TRY, İngilizce → USD), cihazda saklanır ve dil değişince DEĞİŞMEZ; Ayarlar'dan
 *    değiştirilebilir. Her istekte `X-Para` olarak sunucuya gider.
 *  - Gösterim parası (₺ / $ / €): yalnız TL hesaplarda. Sunucu her TL işlemi kendi gününün TCMB
 *    kuruyla çevirir (`?para=USD`); bütçe limitleri ve hedefler TL kalır. TL dışı hesapta gösterim
 *    parası her zaman ana paradır.
 */
export type Para = "TRY" | "USD" | "EUR" | "GBP";
/** Gösterim (kur çevirisi) seçenekleri — TL hesaplar için. */
export const PARALAR: Para[] = ["TRY", "USD", "EUR"];
/** Hesap para birimi seçenekleri. */
export const ANA_PARALAR: Para[] = ["TRY", "USD", "EUR", "GBP"];
export const SEMBOL: Record<Para, string> = { TRY: "₺", USD: "$", EUR: "€", GBP: "£" };

export function paraAdi(p: Para): string {
  return { TRY: _t("Türk Lirası"), USD: _t("ABD Doları"), EUR: _t("Euro"), GBP: _t("İngiliz Sterlini") }[p];
}

const ANA_ANAHTAR = "ana_para";
const GOSTERIM_ANAHTAR = "gosterim_para";
const gecerli = (v: unknown): v is Para => typeof v === "string" && (ANA_PARALAR as string[]).includes(v);

let ana: Para = "TRY";
let secili: Para = "TRY";
const dinleyiciler = new Set<() => void>();
const bildir = () => dinleyiciler.forEach((f) => f());

/**
 * Kayıtlı ana parayı ve gösterim parasını okur. Açılışta arayüz çizilmeden önce bir kez, dil
 * yüklendikten SONRA çağrılır: kayıt yoksa (ilk açılış) dile göre seçilip saklanır.
 */
export async function paraYukle(): Promise<void> {
  try {
    const [a, g] = await Promise.all([AsyncStorage.getItem(ANA_ANAHTAR), AsyncStorage.getItem(GOSTERIM_ANAHTAR)]);
    if (gecerli(a)) {
      ana = a;
    } else {
      ana = aktifDil() === "en" ? "USD" : "TRY";
      await AsyncStorage.setItem(ANA_ANAHTAR, ana);
    }
    if (g === "USD" || g === "EUR") secili = g;
  } catch {
    /* depo okunamazsa TL */
  }
  bildir();
}

export function anaPara(): Para {
  return ana;
}

/** Hesabın para birimini değiştirir. Geçmiş kayıtların tutarı çevrilmez, yalnız simgesi değişir. */
export async function anaParaSec(p: Para): Promise<void> {
  if (p === ana) return;
  ana = p;
  try {
    await AsyncStorage.setItem(ANA_ANAHTAR, p);
  } catch {
    /* kaydedilemezse seçim bu oturum için geçerli kalır */
  }
  bildir();
}

/** Sunucudaki hesap tercihiyle eşitler (başka cihazda seçilmiş olabilir). */
export async function anaParaEsitle(p: string | null | undefined): Promise<void> {
  if (gecerli(p) && p !== ana) await anaParaSec(p);
}

export function paraSec(p: Para) {
  if (p === secili) return;
  secili = p;
  AsyncStorage.setItem(GOSTERIM_ANAHTAR, p).catch(() => {});
  bildir();
}

function abone(f: () => void) {
  dinleyiciler.add(f);
  return () => dinleyiciler.delete(f);
}

function gosterim(): Para {
  return ana === "TRY" ? secili : ana;
}

/** Ekranda gösterilecek para birimi (değişince bileşen yeniden çizilir). */
export function usePara(): Para {
  return useSyncExternalStore(abone, gosterim, gosterim);
}

/** Ana para (değişince bileşen yeniden çizilir). */
export function useAnaPara(): Para {
  return useSyncExternalStore(abone, anaPara, anaPara);
}

/** Kur çevirisi (₺ → $ / €) yalnız TL hesaplarda var. */
export function kurCevirisiVar(): boolean {
  return ana === "TRY";
}

/** "1.234,56 ₺" (Türkçe) / "$1,234.56" (İngilizce). */
export function paraMetni(x: number, p: Para, kisa = false): string {
  const sayi = kisa ? tutarKisa(x) : turkceTutar(x);
  return aktifDil() === "en" ? `${SEMBOL[p]}${sayi}` : `${sayi} ${SEMBOL[p]}`;
}

/** Ana parayla tutar: bütçe limitleri, hedefler, uyarılar. */
export function paraYaz(x: number, kisa = false): string {
  return paraMetni(x, ana, kisa);
}

/** Kur gösterimi: 50.2282 → "50,23". */
export function kurMetni(x: number): string {
  return x.toLocaleString(aktifDil() === "en" ? "en-US" : "tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** İşlemin gösterilecek tutarı: dövizde kendi gününün kuruyla karşılığı (yoksa ana parada). */
export function islemTutari(t: { tutar: number; cevrilmis?: number | null }, p: Para): { deger: number; para: Para } {
  if (p !== ana && t.cevrilmis != null) return { deger: t.cevrilmis, para: p };
  return { deger: t.tutar, para: ana };
}
