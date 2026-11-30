import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { CEVIRI_EN } from "./ceviri-en";

/**
 * Uygulama dili. Kaynak metin Türkçedir ve aynı zamanda anahtardır: `_t("Kaydet")`, İngilizce
 * karşılığı lib/ceviri-en.ts'de. Yer tutucular: `_t("{0} kayıt", adet)`.
 *
 * `_t` çağrıldığı anda aktif dili okur, bu yüzden modül seviyesinde sabit olarak kullanılmaz
 * (import anında bir kez çalışır ve dil değişince eski kalır); fonksiyon içinde çağrılır.
 * Aynı Türkçe metin İngilizcede farklı anlamlara geliyorsa anahtara bağlam eki konur:
 * `_t("Açık§tema")` → "Açık" / "Light", `_t("Açık")` → "Açık" / "On".
 * Eksik çeviri ve modül seviyesi kullanım scripts/ceviri-kontrol.cjs ile denetlenir.
 */

export type Dil = "tr" | "en";
/** Kullanıcının seçimi: "otomatik" cihazın ülkesine ve diline göre belirlenir. */
export type DilTercihi = "otomatik" | Dil;

const ANAHTAR = "dil.tercih";

/** Türkiye'deki ya da Türkçe kullanan cihaz Türkçe açılır; desteklenmeyen dillerde İngilizce. */
export function cihazDili(
  yerel: { languageCode?: string | null; regionCode?: string | null } | undefined = getLocales()[0],
): Dil {
  const kod = yerel?.languageCode?.toLowerCase();
  const ulke = yerel?.regionCode?.toUpperCase();
  return kod === "tr" || ulke === "TR" ? "tr" : "en";
}

let tercih: DilTercihi = "otomatik";
let aktif: Dil = cihazDili();
const dinleyiciler = new Set<(dil: Dil) => void>();

export function aktifDil(): Dil {
  return aktif;
}

export function dilTercihi(): DilTercihi {
  return tercih;
}

/** Sayı ve tarih biçimleri için BCP 47 kodu. */
export function yerelKod(): string {
  return aktif === "en" ? "en-US" : "tr-TR";
}

export function _t(metin: string, ...degerler: (string | number)[]): string {
  let sablon = aktif === "en" ? (CEVIRI_EN[metin] ?? metin) : metin;
  // "Açık§tema": aynı Türkçe kelimenin farklı anlamları için bağlam eki; ekranda görünmez.
  if (sablon.includes("§")) sablon = sablon.replace(/§[^{}]*$/, "");
  if (!degerler.length) return sablon;
  return sablon.replace(/\{(\d+)\}/g, (_, i) => String(degerler[Number(i)] ?? ""));
}

/**
 * Adetli metin: `_tn(3, "{0} kayıt")`. {0} adet, sonraki yer tutucular `degerler`. İngilizcede adet
 * 1 ise katalogda `"{0} kayıt|1"` anahtarı aranır ("1 entry" / "3 entries").
 */
export function _tn(adet: number, metin: string, ...degerler: (string | number)[]): string {
  const tekil = aktif === "en" && adet === 1 ? CEVIRI_EN[`${metin}|1`] : undefined;
  return _t(tekil ?? metin, adet, ...degerler);
}

/** Kayıtlı tercihi okur. Açılışta arayüz çizilmeden önce bir kez çağrılır. */
export async function dilYukle(): Promise<void> {
  try {
    const kayitli = await AsyncStorage.getItem(ANAHTAR);
    if (kayitli === "tr" || kayitli === "en" || kayitli === "otomatik") tercih = kayitli;
  } catch {
    /* depo okunamazsa cihaz dili kullanılır */
  }
  aktif = tercih === "otomatik" ? cihazDili() : tercih;
}

export async function dilSec(yeni: DilTercihi): Promise<void> {
  tercih = yeni;
  aktif = yeni === "otomatik" ? cihazDili() : yeni;
  try {
    await AsyncStorage.setItem(ANAHTAR, yeni);
  } catch {
    /* kaydedilemezse seçim bu oturum için geçerli kalır */
  }
  dinleyiciler.forEach((d) => d(aktif));
}

export function dilDinle(dinleyici: (dil: Dil) => void): () => void {
  dinleyiciler.add(dinleyici);
  return () => {
    dinleyiciler.delete(dinleyici);
  };
}
