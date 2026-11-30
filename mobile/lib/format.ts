import { _t, aktifDil, yerelKod } from "@/lib/dil";
export function turkceTutar(x: number): string {
  return x.toLocaleString(yerelKod(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const YUZDE_BIRLER: Record<number, string> = { 1: "i", 2: "si", 3: "ü", 4: "ü", 5: "i", 6: "sı", 7: "si", 8: "i", 9: "u" };
const YUZDE_ONLAR: Record<number, string> = { 1: "u", 2: "si", 3: "u", 4: "ı", 5: "si", 6: "ı", 7: "i", 8: "i", 9: "ı" };

/** Yüzde + Türkçe iyelik eki, okunuşa göre: 96 → "%96'sı", 84 → "%84'ü", 100 → "%100'ü". */
/** Cümle içi yüzde: Türkçede iyelik ekiyle ("%96'sı"), İngilizcede "96%". */
export function yuzdeEki(n: number): string {
  const k = Math.round(n);
  if (aktifDil() === "en") return `${k}%`;
  const m = Math.abs(k);
  let ek: string;
  if (m === 0) ek = "ı";
  else if (m % 10) ek = YUZDE_BIRLER[m % 10];
  else if (m % 100) ek = YUZDE_ONLAR[Math.floor(m / 10) % 10];
  else if (m % 1000) ek = "ü";
  else ek = "i";
  return `%${k}'${ek}`;
}

export function tutarKisa(x: number): string {
  return x.toLocaleString(yerelKod(), { maximumFractionDigits: 0 });
}

const AYLAR = {
  tr: ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
const AYLAR_KISA = {
  tr: ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
// Pazar = 0 (Date.getDay ile aynı)
const GUNLER = {
  tr: ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const GUNLER_KISA = {
  tr: ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

export const ayAdi = (ay0: number): string => AYLAR[aktifDil()][ay0];
export const ayKisa = (ay0: number): string => AYLAR_KISA[aktifDil()][ay0];
export const gunKisa = (gun0: number): string => GUNLER_KISA[aktifDil()][gun0];

/** "4 Kasım 2026" / "November 4, 2026" */
export function tarihYaz(y: number, ay0: number, g: number): string {
  return aktifDil() === "en" ? `${ayAdi(ay0)} ${g}, ${y}` : `${g} ${ayAdi(ay0)} ${y}`;
}

/** "4 Kas" / "Nov 4" */
export function tarihKisa(ay0: number, g: number): string {
  return aktifDil() === "en" ? `${ayKisa(ay0)} ${g}` : `${g} ${ayKisa(ay0)}`;
}

export function tarihEtiket(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return tarihYaz(y, m - 1, d);
}

export function bugunISO(): string {
  const d = new Date();
  const tz = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return tz.toISOString().slice(0, 10);
}

export function yuzde(x: number): string {
  return aktifDil() === "en" ? `${Math.round(x)}%` : `%${Math.round(x)}`;
}

export function selamlama(): string {
  const s = new Date().getHours();
  if (s < 6) return _t("İyi geceler");
  if (s < 12) return _t("Günaydın");
  if (s < 18) return _t("İyi günler");
  return _t("İyi akşamlar");
}

export function bugunUzun(): string {
  const d = new Date();
  const gun = GUNLER[aktifDil()][d.getDay()];
  return aktifDil() === "en"
    ? `${gun}, ${ayAdi(d.getMonth())} ${d.getDate()}`
    : `${gun}, ${d.getDate()} ${ayAdi(d.getMonth())}`;
}

/** Aynı isimli kategori satırlarını (farklı tür) tek satırda birleştirir. */
export function birlestirKategori<T extends { kategori: string; tutar: number; oran: number }>(
  liste: T[],
): { ad: string; tutar: number; oran: number }[] {
  const map = new Map<string, { ad: string; tutar: number; oran: number }>();
  for (const k of liste) {
    const v = map.get(k.kategori);
    if (v) {
      v.tutar += k.tutar;
      v.oran += k.oran;
    } else {
      map.set(k.kategori, { ad: k.kategori, tutar: k.tutar, oran: k.oran });
    }
  }
  return [...map.values()].sort((a, b) => b.tutar - a.tutar);
}

/**
 * Dağılım için ilk 7 kategori + artıklar "Diğer" olarak. `kategoriler`, satırın kapsadığı gerçek
 * kategori adlarıdır — katlanmış "Diğer"in detayı içindeki tüm kategorileri göstersin diye.
 */
export function katlaKategori<T extends { kategori: string; tutar: number; oran: number }>(
  liste: T[],
): { ad: string; tutar: number; oran: number; kategoriler: string[] }[] {
  const hepsi = birlestirKategori(liste).map((d) => ({ ...d, kategoriler: [d.ad] }));
  if (hepsi.length <= 8) return hepsi;
  const ilk = hepsi.slice(0, 7);
  const kalan = hepsi.slice(7);
  const artikTutar = kalan.reduce((s, d) => s + d.tutar, 0);
  const artikOran = kalan.reduce((s, d) => s + d.oran, 0);
  const artikAdlar = kalan.map((d) => d.ad);
  // "Diğer" ilk 7'de zaten varsa artığı ona kat (çift "Diğer" satırı olmasın)
  const mevcut = ilk.find((d) => d.ad === "Diğer" || d.ad === "Other");
  if (mevcut) {
    mevcut.tutar += artikTutar;
    mevcut.oran += artikOran;
    mevcut.kategoriler.push(...artikAdlar);
    return ilk.sort((a, b) => b.tutar - a.tutar);
  }
  return [...ilk, { ad: "Diğer", tutar: artikTutar, oran: artikOran, kategoriler: artikAdlar }];
}

/** İki değeri kıyaslar → "+%12" / "−%8" / "yeni" */
export function kiyas(bu: number, onceki: number): { yazi: string; yon: 1 | 0 | -1 } {
  if (onceki <= 0) return { yazi: bu > 0 ? _t("yeni") : "—", yon: 0 };
  const fark = ((bu - onceki) / onceki) * 100;
  const yon = fark > 1 ? 1 : fark < -1 ? -1 : 0;
  const isaret = fark > 0 ? "+" : fark < 0 ? "−" : "";
  return { yazi: `${isaret}${yuzde(Math.abs(fark))}`, yon };
}
