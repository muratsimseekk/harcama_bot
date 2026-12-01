import { aktifDil } from "./dil";

/**
 * Varsayılan kategorilerin iki dildeki adları. Kayıtlarda ve kategori tablosunda saklanan ad
 * değişmez; yalnız gösterim çevrilir, böylece dil değişince eski kayıtlar da okunur. Kullanıcının
 * kendi oluşturduğu kategori olduğu gibi kalır. Sunucudaki karşılığı: core/varsayilan_kategoriler.py.
 */
const CIFTLER: [string, string][] = [
  ["Market", "Groceries"],
  ["Faturalar", "Bills"],
  ["Kafe/Restoran", "Cafe/Restaurant"],
  ["Ulaşım", "Transport"],
  ["Sağlık", "Health"],
  ["Giyim", "Clothing"],
  ["Eğlence", "Entertainment"],
  ["Sigara/İçecek", "Tobacco/Alcohol"],
  ["Kira", "Rent"],
  ["Personel", "Staff"],
  ["Malzeme/Stok", "Materials/Stock"],
  ["İşyeri Faturaları", "Business Bills"],
  ["Vergi/Muhasebe", "Tax/Accounting"],
  ["BES/Emeklilik", "Retirement"],
  ["Hisse Senedi", "Stocks"],
  ["Kripto Para", "Crypto"],
  ["Altın/Döviz", "Gold/Forex"],
  ["Yatırım Fonu", "Funds"],
  ["Tahvil/Bono", "Bonds"],
  ["Maaş", "Salary"],
  ["İşçilik", "Labor"],
  ["Kira Geliri", "Rental Income"],
  ["Çek Tahsilatı", "Check Received"],
  ["Senet Tahsilatı", "Promissory Note"],
  ["Faiz Geliri", "Interest Income"],
  ["Tahsilat", "Customer Payment"],
  ["Satış", "Sales"],
  ["Diğer Gelir", "Other Income"],
  ["Diğer", "Other"],
  ["Diğer İşletme", "Other Business"],
  ["Diğer Yatırım", "Other Investment"],
];
const TR_EN = new Map(CIFTLER);
const EN_TR = new Map(CIFTLER.map(([tr, en]) => [en, tr]));

/** Varsayılan bir kategorinin İngilizce adıysa Türkçe karşılığı (simge eşlemesi Türkçe adlarla çalışır). */
export function turkceKategoriAdi(ad: string): string {
  return EN_TR.get(ad) ?? ad;
}

export function kategoriAdi(ad: string): string {
  return (aktifDil() === "en" ? TR_EN.get(ad) : EN_TR.get(ad)) ?? ad;
}
