import Ionicons from "@expo/vector-icons/Ionicons";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Kart, Sekmeli } from "@/components/base";
import { Metin as Text } from "@/components/Metin";
import { hakMetni } from "@/components/EnerjiSheet";
import { useUyari } from "@/components/Uyari";
import { PlanRozeti } from "@/components/PlanRozeti";
import { YuklemeHalkasi } from "@/components/YuklemeHalkasi";
import { olay } from "@/lib/analitik";
import { api } from "@/lib/api";
import { degerlendirmeIste } from "@/lib/degerlendirme";
import { useMe } from "@/lib/queries";
import { reklamAktif, reklamGoster } from "@/lib/reklam";
import {
  type EtkinPlan,
  type Paket,
  STATIK_FIYAT,
  geriYukle,
  satinAl,
  satinalmaAktif,
  teklifler,
} from "@/lib/satinalma";
import { R, SP, T, useRenkler } from "@/lib/theme";
import { hataMesaji } from "@/lib/hata";
import { _t } from "@/lib/dil";

type Hucre = boolean | string;
type Period = "aylik" | "yillik";

function ozellikler(gunlukEnerji: number): { ad: string; free: Hucre; pro: Hucre }[] {
  return [
    { ad: _t("Sesli / yazılı / elle kayıt"), free: _t("{0}/gün + reklamla", gunlukEnerji), pro: _t("Sınırsız") },
    { ad: _t("Tekrarlayan kayıt (kira, fatura)"), free: _t("3 adet"), pro: _t("Sınırsız") },
    { ad: _t("Excel / PDF dökümü"), free: false, pro: true },
    { ad: _t("Hane / aile paylaşımı"), free: false, pro: true },
    { ad: _t("Reklam"), free: _t("Ödüllü video (isteğe bağlı)"), pro: _t("Yok") },
    { ad: _t("Analiz, limit ve hedefler"), free: true, pro: true },
  ];
}

/** Pro ekranına nereden gelindi — başlık o anki ihtiyacı söyler (docs/BUYUME-ANALIZI.md §2). */
type Neden = "limit" | "disa-aktar" | "tekrarlayan" | "hane";
function nedenBaslik(
  neden: string | undefined,
  gunlukEnerji: number,
): { ikon: keyof typeof Ionicons.glyphMap; baslik: string; alt: string } {
  switch (neden as Neden | undefined) {
    case "limit":
      return {
        ikon: "flash-outline",
        baslik: _t("Bugünkü {0} kayıt hakkın doldu", gunlukEnerji),
        alt: _t("Pro ile her gün sınırsız kayıt. İstersen reklam izleyip bugün devam edebilirsin."),
      };
    case "disa-aktar":
      return {
        ikon: "document-text-outline",
        baslik: _t("Excel ve PDF dökümü Pro'da"),
        alt: _t("Seçtiğin tarih aralığındaki tüm kayıtlarını tek dokunuşla indir, paylaş, sakla."),
      };
    case "tekrarlayan":
      return {
        ikon: "repeat-outline",
        baslik: _t("Sınırsız tekrarlayan kayıt Pro'da"),
        alt: _t("Free planda 3 tekrarlayan kural var. Pro'da kira, fatura, abonelik… hepsi kendiliğinden eklensin."),
      };
    case "hane":
      return {
        ikon: "people-outline",
        baslik: _t("Aile paylaşımı Pro'da"),
        alt: _t("Eşin ya da ailenle ortak bütçe: herkes kendi telefonundan ekler, toplam tek yerde görünür."),
      };
    default:
      return {
        ikon: "sparkles-outline",
        baslik: _t("Paraİzi Pro"),
        alt: _t("Sınırsız kayıt, aile paylaşımı, Excel/PDF dökümü ve reklamsız kullanım."),
      };
  }
}

/** "₺1.299,99" → 1299.99, "$19.99" → 19.99. Çözülemezse null. */
function fiyatSayi(fiyat: string | undefined): number | null {
  const m = fiyat?.match(/\d[\d.,]*/);
  if (!m) return null;
  let sayi = m[0];
  const son = Math.max(sayi.lastIndexOf(","), sayi.lastIndexOf("."));
  if (son >= 0 && sayi.length - son - 1 <= 2) {
    sayi = sayi.slice(0, son).replace(/[.,]/g, "") + "." + sayi.slice(son + 1);
  } else {
    sayi = sayi.replace(/[.,]/g, "");
  }
  const n = Number(sayi);
  return n > 0 ? n : null;
}

/** Yıllık planın aylığa göre indirimi (%), mağazanın yerel fiyatlarından — ülkeden ülkeye değişir. */
export function yillikIndirim(aylik: string | undefined, yillik: string | undefined): number | null {
  const a = fiyatSayi(aylik);
  const y = fiyatSayi(yillik);
  if (!a || !y) return null;
  const o = Math.round((1 - y / (a * 12)) * 100);
  return o > 0 && o < 90 ? o : null;
}

/** "₺399,99" → "₺33,33" (yıllık fiyatın aylık karşılığı). Biçim çözülemezse null. */
export function aylikKarsilik(fiyat: string): string | null {
  const m = fiyat.match(/\d[\d.,]*/);
  if (!m) return null;
  let sayi = m[0];
  const son = Math.max(sayi.lastIndexOf(","), sayi.lastIndexOf("."));
  // Son ayraçtan sonra 1-2 hane varsa ondalık, yoksa binlik ayracı
  if (son >= 0 && sayi.length - son - 1 <= 2) {
    sayi = sayi.slice(0, son).replace(/[.,]/g, "") + "." + sayi.slice(son + 1);
  } else {
    sayi = sayi.replace(/[.,]/g, "");
  }
  const n = Number(sayi);
  if (!(n > 0)) return null;
  const aylik = Math.floor((n / 12) * 100) / 100;
  const ondalik = fiyat.includes(",") ? "," : ".";
  return fiyat.replace(m[0], aylik.toFixed(2).replace(".", ondalik));
}

// Mağazadan teklif gelmezse gösterilecek referans (STATIK_FIYAT'tan türetilir)
function statikPaket(period: Period): Paket {
  const id = `pro_${period}`;
  return { id, plan: "pro", period, fiyat: STATIK_FIYAT[id] ?? "", _rc: null };
}

export default function Uyelik() {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const { neden } = useLocalSearchParams<{ neden?: string }>();
  const gunlukEnerji = me.data?.gunluk_enerji ?? 3;
  const OZELLIKLER = ozellikler(gunlukEnerji);
  const mevcutPro = me.data?.plan === "pro";

  const [period, setPeriod] = useState<Period>("yillik");
  const [paket, setPaket] = useState<Paket | null>(null);
  const [indirim, setIndirim] = useState<number | null>(null);
  const [yukleniyor, setYukleniyor] = useState(satinalmaAktif());
  const [islemde, setIslemde] = useState<string | null>(null);
  const [reklamIslemde, setReklamIslemde] = useState(false);
  const goruldu = useRef(false);

  useEffect(() => {
    if (goruldu.current || !me.data) return;
    goruldu.current = true;
    olay("paywall_viewed", { yer: neden ?? "dogrudan", pro: me.data.plan === "pro" });
  }, [me.data, neden]);

  useEffect(() => {
    if (!satinalmaAktif()) return;
    teklifler()
      .then((liste) => {
        setPaket(liste.find((p) => p.period === period) ?? null);
        const ay = liste.find((p) => p.period === "aylik")?.fiyat;
        const yil = liste.find((p) => p.period === "yillik")?.fiyat;
        const o = yillikIndirim(ay, yil);
        if (o) setIndirim(o);
      })
      .finally(() => setYukleniyor(false));
  }, [period]);

  const aktifPaket = useCallback(
    (): Paket => paket ?? statikPaket(period),
    [paket, period],
  );

  async function planaGuncelle(sonuc: EtkinPlan, mesaj: string) {
    if (!sonuc) return;
    // Sunucu planı webhook'u beklemeden RevenueCat'ten çeksin; ekran Pro'ya dönsün.
    await api.rcSync().catch(() => {});
    await qc.invalidateQueries();
    const guncel = await me.refetch();
    if (guncel.data?.plan === "pro") {
      uyari(_t("Pro üyesin 🎉"), mesaj);
      setTimeout(() => degerlendirmeIste("pro"), 1500);
    } else {
      uyari(_t("İşleniyor"), _t("Ödemen alındı, üyeliğin birkaç dakika içinde etkinleşecek."));
    }
  }

  async function sec() {
    if (!satinalmaAktif()) {
      uyari(
        _t("Abonelikler yakında"),
        _t("Mağaza abonelikleri bir sonraki güncellemede açılacak."),
      );
      return;
    }
    const p = aktifPaket();
    if (!p._rc) {
      uyari(_t("Hata"), _t("Bu paket şu an mağazada bulunamadı. Daha sonra tekrar dene."));
      return;
    }
    setIslemde(p.id);
    try {
      const sonuc = await satinAl(p);
      olay(sonuc ? "purchase_completed" : "purchase_cancelled", { period: p.period, yer: neden ?? "dogrudan" });
      await planaGuncelle(sonuc, _t("Üyeliğin güncellendi."));
    } catch (e) {
      uyari(_t("Tamamlanamadı"), hataMesaji(e, _t("Satın alma tamamlanamadı. Lütfen tekrar dene."), { ekran: "uyelik" }));
    } finally {
      setIslemde(null);
    }
  }

  async function geriYukleBas() {
    if (!satinalmaAktif()) return;
    setIslemde("restore");
    try {
      const sonuc = await geriYukle();
      if (sonuc) await planaGuncelle(sonuc, _t("Aboneliğin geri yüklendi."));
      else uyari(_t("Bulunamadı"), _t("Bu hesapta geri yüklenecek aktif abonelik yok."));
    } finally {
      setIslemde(null);
    }
  }

  async function reklamIzle() {
    setReklamIslemde(true);
    try {
      const { sonuc, onaylandi } = await reklamGoster();
      if (sonuc === "hata") {
        uyari(_t("Reklam yüklenemedi"), _t("Birazdan tekrar dene."));
        return;
      }
      if (sonuc === "izlendi") {
        // Sunucu onayladıysa beklemeye gerek yok; onaylamadıysa SSV yedeğine kısa süre tanı.
        if (!onaylandi) await new Promise((r) => setTimeout(r, 2000));
        await qc.invalidateQueries({ queryKey: ["me"] });
        olay("rewarded_ad_completed", { yer: "uyelik" });
        uyari(_t("Teşekkürler"), _t("Kayıt hakkın eklendi."));
      }
    } finally {
      setReklamIslemde(false);
    }
  }

  const yillikMi = period === "yillik";
  const gunKayit = me.data?.gun_kayit ?? 0;
  const gunlukLimit = me.data?.gunluk_limit ?? gunlukEnerji;
  const limiteYakin = !mevcutPro && gunKayit >= gunlukLimit;
  const ust = nedenBaslik(neden, gunlukEnerji);

  return (
    <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
      {!mevcutPro && (
        <View style={{ alignItems: "center", gap: SP.sm }}>
          <View style={[s.ustIkon, { backgroundColor: renk.aksanSoft }]}>
            <Ionicons name={ust.ikon} size={28} color={renk.aksan} />
          </View>
          <Text style={[T.title, { color: renk.text, textAlign: "center" }]}>{ust.baslik}</Text>
          <Text style={{ color: renk.textMuted, fontSize: 14, lineHeight: 20, textAlign: "center" }}>{ust.alt}</Text>
        </View>
      )}
      <View style={{ alignItems: "center", gap: SP.sm }}>
        <PlanRozeti ben={me.data} />
        {mevcutPro && (
          <Text style={{ color: renk.aksan, fontSize: 13, fontWeight: "700" }}>{_t("Pro üyesin 🎉")}</Text>
        )}
        {!mevcutPro && me.data && (
          <Text style={{ color: renk.textMuted, fontSize: 13, textAlign: "center" }}>
            {limiteYakin
              ? _t("Bugünkü kayıt hakkının hepsini kullandın.")
              : `${hakMetni(me.data)}.`}
          </Text>
        )}
        {limiteYakin && reklamAktif() && (
          <Pressable onPress={reklamIzle} disabled={reklamIslemde} style={s.reklamBtn}>
            {reklamIslemde ? (
              <ActivityIndicator color={renk.aksan} />
            ) : (
              <>
                <Ionicons name="play-circle-outline" size={16} color={renk.aksan} />
                <Text style={{ color: renk.aksan, fontSize: 13, fontWeight: "700" }}>
                  {_t("Reklam izleyerek kayıt hakkı kazan")}
                </Text>
              </>
            )}
          </Pressable>
        )}
      </View>

      {!mevcutPro && (
        <>
          <Sekmeli
            secenekler={["aylik", "yillik"] as const}
            etiket={(x) => (x === "aylik" ? _t("Aylık") : _t("Yıllık · %{0} indirim", indirim ?? yillikIndirim(STATIK_FIYAT.pro_aylik, STATIK_FIYAT.pro_yillik) ?? 33))}
            secili={period}
            onSec={setPeriod}
          />

          {yukleniyor ? (
            <YuklemeHalkasi boyut={64} yazi={_t("Paketler alınıyor")} />
          ) : (
            <PlanKart
              paket={aktifPaket()}
              yillikMi={yillikMi}
              islemde={islemde}
              onSec={sec}
            />
          )}
        </>
      )}

      {mevcutPro && (
        <Kart>
          <Text style={[T.heading, { color: renk.text, marginBottom: SP.sm }]}>{_t("Pro ile neler yapabilirsin")}</Text>
          {(
            [
              { ikon: "people-outline", ad: _t("Haneni kur, ailenle ortak bütçe tut"), yol: "/hane" },
              { ikon: "document-text-outline", ad: _t("Analiz'den Excel / PDF dökümü al"), yol: "/(app)/analiz" },
              { ikon: "repeat-outline", ad: _t("Sabit giderlerini tekrarlat (sınırsız)"), yol: "/tekrarlayan" },
            ] as const
          ).map((k) => (
            <Pressable
              key={k.yol}
              onPress={() => router.push(k.yol)}
              style={({ pressed }) => [s.kisayol, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name={k.ikon} size={20} color={renk.aksan} />
              <Text style={{ flex: 1, color: renk.text, fontSize: 14.5, fontWeight: "600" }}>{k.ad}</Text>
              <Ionicons name="chevron-forward" size={16} color={renk.textFaint} />
            </Pressable>
          ))}
        </Kart>
      )}

      <Kart>
        <View style={s.tablo}>
          <View style={s.satir}>
            <Text style={[s.hucreAd, { color: renk.textFaint }]} />
            <Text style={[s.hucreBaslik, { color: renk.textMuted }]}>{_t("Free")}</Text>
            <Text style={[s.hucreBaslik, { color: renk.aksan }]}>{_t("Pro")}</Text>
          </View>
          {OZELLIKLER.map((o) => (
            <View key={o.ad} style={s.satir}>
              <Text style={[s.hucreAd, { color: renk.text }]}>{o.ad}</Text>
              <Isaret var={o.free} renk={renk} />
              <Isaret var={o.pro} renk={renk} />
            </View>
          ))}
        </View>
      </Kart>

      {satinalmaAktif() && (
        <Pressable
          onPress={geriYukleBas}
          disabled={!!islemde}
          style={{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6 }}
        >
          <Text style={{ color: renk.aksan, fontSize: 13, fontWeight: "700" }}>
            {_t("Satın Alımları Geri Yükle")}
          </Text>
          {islemde === "restore" && <ActivityIndicator size={13} color={renk.aksan} />}
        </Pressable>
      )}

      <Text style={s.kucukYazi}>
        {_t("Ödeme, onaylandığında mağaza hesabına yansır. Abonelik dönem sonunda otomatik yenilenir; yenilemeyi kapatmak için en az 24 saat önce mağaza hesabı ayarlarından iptal et.")}{" "}
        <Text style={{ color: renk.aksan }} onPress={() => router.push("/yasal?belge=kosullar")}>
          {_t("Kullanım Koşulları")}
        </Text>{" "}
        ·{" "}
        <Text style={{ color: renk.aksan }} onPress={() => router.push("/yasal?belge=gizlilik")}>
          {_t("Gizlilik")}
        </Text>
      </Text>
    </ScrollView>
  );
}

function PlanKart({
  paket,
  yillikMi,
  islemde,
  onSec,
}: {
  paket: Paket;
  yillikMi: boolean;
  islemde: string | null;
  onSec: () => void;
}) {
  const renk = useRenkler();
  const busy = islemde === paket.id;

  return (
    <View style={[s.plan, { backgroundColor: renk.card, borderColor: renk.aksan }]}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ color: renk.text, fontSize: 17, fontWeight: "800" }}>{_t("Pro")}</Text>
          <View style={[s.rozet, { backgroundColor: renk.aksanSoft }]}>
            <Text style={{ color: renk.aksan, fontSize: 10.5, fontWeight: "800" }}>{_t("ÖNERİLEN")}</Text>
          </View>
        </View>
        <Text style={{ color: renk.textMuted, fontSize: 12.5, marginTop: 2 }}>
          {_t("Sınırsız kayıt, aile paylaşımı, Excel/PDF, reklamsız")}
        </Text>
        <Text style={{ color: renk.text, fontSize: 20, fontWeight: "800", marginTop: 8 }}>
          {paket.fiyat}
          <Text style={{ color: renk.textFaint, fontSize: 13, fontWeight: "600" }}>
            {yillikMi ? _t(" / yıl") : _t(" / ay")}
          </Text>
        </Text>
        {yillikMi && aylikKarsilik(paket.fiyat) && (
          <Text style={{ color: renk.success, fontSize: 12.5, fontWeight: "700", marginTop: 2 }}>
            {_t("Ayda yalnız {0}", aylikKarsilik(paket.fiyat) ?? "")}
          </Text>
        )}
      </View>

      <Pressable
        onPress={onSec}
        disabled={!!islemde}
        style={[s.secBtn, { backgroundColor: renk.aksan }, !!islemde && { opacity: 0.5 }]}
      >
        {busy ? (
          <ActivityIndicator color={renk.aksanUstu} />
        ) : (
          <Text style={{ color: renk.aksanUstu, fontWeight: "800", fontSize: 14 }}>{_t("Seç")}</Text>
        )}
      </Pressable>
    </View>
  );
}

function Isaret({ var: v, renk }: { var: Hucre; renk: ReturnType<typeof useRenkler> }) {
  if (typeof v === "string") {
    return (
      <View style={s.hucre}>
        <Text style={{ color: renk.text, fontSize: 11, fontWeight: "700", textAlign: "center" }}>
          {v}
        </Text>
      </View>
    );
  }
  return (
    <View style={s.hucre}>
      <Ionicons
        name={v ? "checkmark-circle" : "remove"}
        size={18}
        color={v ? renk.success : renk.textFaint}
      />
    </View>
  );
}

const s = StyleSheet.create({
  icerik: { padding: SP.lg, gap: SP.lg, paddingBottom: 60 },
  plan: {
    flexDirection: "row",
    alignItems: "center",
    gap: SP.md,
    borderWidth: 1.5,
    borderRadius: R.lg,
    padding: SP.lg,
  },
  rozet: { borderRadius: R.pill, paddingHorizontal: 7, paddingVertical: 2 },
  secBtn: { borderRadius: R.pill, paddingHorizontal: 22, paddingVertical: 10, minWidth: 76, alignItems: "center" },
  ustIkon: { width: 60, height: 60, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  kisayol: { flexDirection: "row", alignItems: "center", gap: SP.md, paddingVertical: 10 },
  reklamBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  tablo: { gap: 2 },
  satir: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  hucreAd: { flex: 1, fontSize: 13.5, fontWeight: "500" },
  hucreBaslik: { width: 78, textAlign: "center", fontSize: 13, fontWeight: "800" },
  hucre: { width: 78, alignItems: "center", paddingHorizontal: 2 },
  kucukYazi: { color: "#8F8B80", fontSize: 11, lineHeight: 16, textAlign: "center" },
});
