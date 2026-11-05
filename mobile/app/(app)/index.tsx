import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Kart, Sekmeli, Yukleniyor } from "@/components/base";
import { YuklemeHalkasi } from "@/components/YuklemeHalkasi";
import { PastaGrafik } from "@/components/charts";
import { EkranBasligi } from "@/components/EkranBasligi";
import { IslemSatiri } from "@/components/IslemSatiri";
import { Metin as Text } from "@/components/Metin";
import { ayAdi, katlaKategori, selamlama, turkceTutar } from "@/lib/format";
import { useHane, useMevcut, useSummary, useTransactions } from "@/lib/queries";
import { SP, T, useRenkler } from "@/lib/theme";
import type { Granularity, Yon } from "@/lib/types";
import { _t } from "@/lib/dil";

const GRAN: Granularity[] = ["week", "month", "year"];
const ETIKET = (): Record<Granularity, string> => ({ week: _t("Haftalık"), month: _t("Aylık"), year: _t("Yıllık") });
const MEVCUT_DONEMLER = ["1", "3", "6", "12"] as const;
type MevcutDonem = (typeof MEVCUT_DONEMLER)[number];
const MEVCUT_ETIKET = (): Record<MevcutDonem, string> => ({ "1": _t("Bu ay"), "3": _t("Son 3 ay"), "6": _t("Son 6 ay"), "12": _t("Son 1 yıl") });

/** "2026-09-01".."2026-11-30" → "Eylül – Kasım 2026"; yıl değişiyorsa ikisi de yazılır. */
function aralikEtiket(bas: string, bit: string): string {
  const [y1, m1] = bas.split("-").map(Number);
  const [y2, m2] = bit.split("-").map(Number);
  if (y1 === y2 && m1 === m2) return `${ayAdi(m2 - 1)} ${y2}`;
  return `${ayAdi(m1 - 1)}${y1 === y2 ? "" : ` ${y1}`} – ${ayAdi(m2 - 1)} ${y2}`;
}

/**
 * Dağılım kartı başlığı — dönemi adıyla söyler: "Eylül ayı harcamaları",
 * "2026 yılı gelirleri". Tarih özetten (baslangic) gelir; henüz yüklenmediyse
 * bugüne düşer.
 */
function dagilimBaslik(gran: Granularity, yon: Yon, baslangic?: string): string {
  const d = baslangic ? new Date(`${baslangic}T00:00:00`) : new Date();
  const gelir = yon === "gelir";
  if (gran === "month") {
    return _t(gelir ? "{0} ayı gelirleri" : "{0} ayı harcamaları", ayAdi(d.getMonth()));
  }
  if (gran === "year") return _t(gelir ? "{0} yılı gelirleri" : "{0} yılı harcamaları", d.getFullYear());
  return yon === "gelir" ? _t("Haftalık gelirlerim") : _t("Haftalık harcamalarım");
}

export default function AnaSayfa() {
  const renk = useRenkler();
  const router = useRouter();
  const [gran, setGran] = useState<Granularity>("month");
  const ozet = useSummary(gran);
  const ayOzet = useSummary("month");
  const sonlar = useTransactions({ limit: 5 });
  const hane = useHane();
  const [mevcutDonem, setMevcutDonem] = useState<MevcutDonem>("3");
  const mevcut = useMevcut(Number(mevcutDonem));

  const g = ozet.data?.bu_donem;
  const ay = ayOzet.data?.bu_donem;

  const gunlukOrt = useMemo(() => {
    if (!ay || ay.toplam_gider <= 0) return 0;
    const gun = Math.max(1, new Date().getDate());
    return ay.toplam_gider / gun;
  }, [ay]);

  const dilimler = useMemo(() => katlaKategori(g?.kategori_kirilim ?? []), [g?.kategori_kirilim]);
  const gelirDilimleri = useMemo(() => katlaKategori(g?.gelir_kirilim ?? []), [g?.gelir_kirilim]);

  const detayAc = (d: { ad: string; kategoriler: string[] }, yon: Yon) =>
    router.push({
      pathname: "/kategori-detay",
      params: { ad: d.ad, kategoriler: JSON.stringify(d.kategoriler), yon, gran },
    });

  const net = mevcut.data?.net ?? 0;

  return (
    <EkranBasligi
      baslik=""
      zil
      onRefresh={() => Promise.all([ozet.refetch(), ayOzet.refetch(), sonlar.refetch(), mevcut.refetch()])}
      ustAlan={
        <View style={s.selam}>
          <Text style={[T.title, { color: renk.text }]}>{selamlama()}</Text>
          <Text style={[s.selamAlt, { color: renk.textMuted }]}>
            {hane.data
              ? _t("{0} · {1} kişi · ortak görünüm", hane.data.ad, hane.data.uyeler.length)
              : _t("Tekrar hoş geldin")}
          </Text>
        </View>
      }
    >
      <Kart style={{ backgroundColor: renk.aksan }}>
        <Text style={[s.hcEtiket, { color: renk.aksanUstu }]}>{_t("Bu ay toplam harcama")}</Text>
        <Text style={[s.hcDeger, { color: renk.aksanUstu }]}>
          {turkceTutar(ay?.toplam_gider ?? 0)} ₺
        </Text>
        <View style={[s.hcAyrac, { backgroundColor: "rgba(255,255,255,0.25)" }]} />
        <View style={s.hcAlt}>
          <View>
            <Text style={[s.miniEtiket, { color: renk.aksanUstu }]}>{_t("İşlem")}</Text>
            <Text style={[s.miniDeger, { color: renk.aksanUstu }]}>{ay?.adet ?? 0}</Text>
          </View>
          <View>
            <Text style={[s.miniEtiket, { color: renk.aksanUstu }]}>{_t("Günlük ortalama")}</Text>
            <Text style={[s.miniDeger, { color: renk.aksanUstu }]}>{turkceTutar(gunlukOrt)} ₺</Text>
          </View>
        </View>
      </Kart>

      <Kart>
        <Text style={[T.heading, { color: renk.text }]}>{_t("Mevcut durum")}</Text>
        <Text style={[s.mevcutDonem, { color: renk.textFaint }]}>
          {mevcut.data ? `${aralikEtiket(mevcut.data.baslangic, mevcut.data.bitis)} · ` : ""}{_t("gelir − gider")}
        </Text>
        <Sekmeli
          secenekler={MEVCUT_DONEMLER}
          etiket={(x) => MEVCUT_ETIKET()[x]}
          secili={mevcutDonem}
          onSec={setMevcutDonem}
          kucuk
        />
        <View style={[s.mevcutSatir, { marginTop: SP.md }]}>
          <Text style={[s.mevcutEtiket, { color: renk.textMuted }]}>{_t("Gelir")}</Text>
          <Text style={[s.mevcutTutar, { color: renk.success }]}>+{turkceTutar(mevcut.data?.gelir ?? 0)} ₺</Text>
        </View>
        <View style={s.mevcutSatir}>
          <Text style={[s.mevcutEtiket, { color: renk.textMuted }]}>{_t("Gider")}</Text>
          <Text style={[s.mevcutTutar, { color: renk.blue }]}>−{turkceTutar(mevcut.data?.gider ?? 0)} ₺</Text>
        </View>
        <View style={[s.mevcutAyrac, { backgroundColor: renk.hairline }]} />
        <View style={s.mevcutSatir}>
          <Text style={[s.mevcutEtiket, { color: renk.text, fontWeight: "700" }]}>{_t("Mevcut")}</Text>
          <Text style={[s.mevcutNet, { color: net < 0 ? renk.danger : renk.success }]}>
            {net < 0 ? "−" : ""}
            {turkceTutar(Math.abs(net))} ₺
          </Text>
        </View>
      </Kart>

      <Sekmeli secenekler={GRAN} etiket={(x) => ETIKET()[x]} secili={gran} onSec={setGran} />

      <Kart>
        <Text style={[T.heading, { color: renk.text }]}>
          {dagilimBaslik(gran, "gider", ozet.data?.baslangic)}
        </Text>
        <Text style={[s.detayIpucu, { color: renk.textFaint }]}>
          {dilimler.length > 0 ? _t("Detayını görmek için kategoriye dokun") : " "}
        </Text>
        {ozet.isLoading ? (
          <YuklemeHalkasi boyut={64} yukseklik={190} />
        ) : (
          <PastaGrafik dilimler={dilimler} onDilimSec={(d) => detayAc(d, "gider")} />
        )}
      </Kart>

      {gelirDilimleri.length > 0 && (
        <Kart>
          <Text style={[T.heading, { color: renk.text, marginBottom: SP.md }]}>
            {dagilimBaslik(gran, "gelir", ozet.data?.baslangic)}
          </Text>
          <PastaGrafik dilimler={gelirDilimleri} onDilimSec={(d) => detayAc(d, "gelir")} />
        </Kart>
      )}

      <Text style={[T.heading, { color: renk.text, marginTop: SP.xs }]}>{_t("Son işlemler")}</Text>

      {sonlar.isLoading ? (
        <Yukleniyor yukseklik={120} />
      ) : (
        <View>
          {(sonlar.data ?? []).map((t) => (
            <IslemSatiri
              key={t.id}
              islem={t}
              onPress={() => router.push({ pathname: "/islem-form", params: { islem: JSON.stringify(t) } })}
            />
          ))}
          {(sonlar.data ?? []).length === 0 && (
            <Text style={{ color: renk.textFaint, textAlign: "center", paddingVertical: SP.xl }}>
              {_t("Henüz kayıt yok. Ekle sekmesinden başla.")}
            </Text>
          )}
        </View>
      )}
    </EkranBasligi>
  );
}

const s = StyleSheet.create({
  selam: {},
  selamAlt: { fontSize: 13, fontWeight: "500", marginTop: -2 },
  hcEtiket: { fontSize: 13, fontWeight: "600" },
  hcDeger: { fontSize: 30, fontWeight: "800", marginTop: 2, letterSpacing: -0.6 },
  hcAyrac: { height: 1, marginVertical: SP.md },
  hcAlt: { flexDirection: "row", justifyContent: "space-between" },
  miniEtiket: { fontSize: 12, fontWeight: "500" },
  miniDeger: { fontSize: 16, fontWeight: "700", marginTop: 2 },
  mevcutDonem: { fontSize: 12.5, fontWeight: "500", marginTop: 2, marginBottom: SP.md },
  mevcutSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  mevcutEtiket: { fontSize: 14, fontWeight: "600" },
  mevcutTutar: { fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  mevcutAyrac: { height: 1, marginVertical: SP.sm },
  mevcutNet: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3, fontVariant: ["tabular-nums"] },
  detayIpucu: { fontSize: 12.5, fontWeight: "500", marginTop: 2, marginBottom: SP.md },
});
