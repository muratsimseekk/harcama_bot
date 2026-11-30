import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Buton } from "@/components/Buton";
import { EnerjiRozeti, EnerjiSheet, type EnerjiSheetDurum } from "@/components/EnerjiSheet";
import { IslemFormu, type IslemAlanlari } from "@/components/IslemFormu";
import { IslemKatmani, useIslemKatmani } from "@/components/IslemKatmani";
import { Metin as Text } from "@/components/Metin";
import { useUyari } from "@/components/Uyari";
import { olay } from "@/lib/analitik";
import { ApiError, api } from "@/lib/api";
import { useIslemSil } from "@/lib/islemSil";
import { kayitSonrasi } from "@/lib/kayitSonrasi";
import { reklamIzleVeTekrarDene } from "@/lib/kullanim402";
import { useMe, usePatchTransaction, useSaveTransactions, useTekrarlayanlar } from "@/lib/queries";
import { reklamAktif } from "@/lib/reklam";
import { R, SP, T, useRenkler } from "@/lib/theme";
import type { Islem, Tip, Yon } from "@/lib/types";
import { hataMesaji } from "@/lib/hata";
import { _t } from "@/lib/dil";
import { anaPara } from "@/lib/paraBirimi";

function bugun(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function IslemForm() {
  const renk = useRenkler();
  const router = useRouter();
  const qc = useQueryClient();
  // islem: düzenleme · sablon: hızlı ekle çipi (son kayıtlardan dolu, tarih bugün) · tekrar=1: "Her ay tekrarla" açık başlar
  const { islem, sablon, tekrar: tekrarParam } = useLocalSearchParams<{ islem?: string; sablon?: string; tekrar?: string }>();
  const mevcut: Islem | null = islem ? JSON.parse(String(islem)) : null;
  const tohum: Partial<{ aciklama: string; tutar: number; kategori: string; tip: Tip; direction: Yon }> =
    mevcut ?? (sablon ? JSON.parse(String(sablon)) : {});
  const patch = usePatchTransaction();
  const kaydetYeni = useSaveTransactions();
  const islemSil = useIslemSil();
  const [tekrar, setTekrar] = useState(tekrarParam === "1");
  const tekrarHata = useRef<unknown>(null);

  const [alan, setAlan] = useState<IslemAlanlari>({
    aciklama: tohum.aciklama ?? "",
    tutar: tohum.tutar ?? 0,
    kategori: tohum.kategori ?? "",
    tip: tohum.tip ?? "kisisel",
    direction: tohum.direction ?? "gider",
    tarih: mevcut?.tarih ?? bugun(),
  });
  const uyari = useUyari();
  const katman = useIslemKatmani();
  const mesgul = katman.durum !== null;
  const me = useMe();
  const [sheetAcik, setSheetAcik] = useState(false);
  const [sheetDurum, setSheetDurum] = useState<EnerjiSheetDurum>(null);
  // Free planda en çok 3 aktif tekrarlayan (api/routes/tekrarlayan.py) — sınırı baştan göster
  const tekrarlayanlar = useTekrarlayanlar();
  const FREE_TEKRAR = 3;
  const aktifTekrar = (tekrarlayanlar.data ?? []).filter((k) => k.aktif).length;
  const tekrarSiniri = !!me.data && me.data.plan !== "pro" && !!tekrarlayanlar.data;

  const guncelle = (yama: Partial<IslemAlanlari>) => setAlan((e) => ({ ...e, ...yama }));

  async function kaydet() {
    if (!(alan.tutar > 0)) return uyari(_t("Geçersiz tutar"), _t("Tutar 0'dan büyük olmalı."));
    if (!alan.aciklama.trim()) return uyari(_t("Başlık gerekli"));
    const oncekiToplam = me.data?.toplam_kayit;
    try {
      await katman.calistir({
        bekleyen: mevcut ? _t("Güncelleniyor") : _t("Kaydediliyor"),
        basarili: mevcut ? _t("Güncellendi") : _t("Kaydedildi"),
        is: async () => {
          if (mevcut) return patch.mutateAsync({ id: mevcut.id, alanlar: alan });
          await kaydetYeni.mutateAsync([{ ...alan, para_birimi: anaPara(), emin: true, inceleme_sebepleri: [] }]);
          tekrarHata.current = null;
          if (tekrar) {
            // Kayıt zaten eklendi: kural bu ayı "eklendi" sayar, bir sonraki ay aynı gün ekler.
            // Kural kurulamazsa kayıt yine kalır — ayrı uyarılır, kullanıcı tekrar kaydetmesin.
            try {
              await api.tekrarlayanEkle({
                aciklama: alan.aciklama.trim(),
                tutar: alan.tutar,
                kategori: alan.kategori,
                tip: alan.tip,
                direction: alan.direction,
                gun: Number(alan.tarih.slice(8, 10)),
                baslangic: alan.tarih,
                son_eklenen: alan.tarih,
              });
              qc.invalidateQueries({ queryKey: ["tekrarlayan"] });
              olay("recurring_created", { yer: "elle_ekle" });
            } catch (e) {
              tekrarHata.current = e;
            }
          }
        },
        sonra: () => {
          router.back();
          const e = tekrarHata.current;
          if (!e) return;
          if (e instanceof ApiError && e.status === 402) {
            uyari(_t("Kayıt eklendi, tekrar kurulmadı"), _t("Free planda en çok 3 tekrarlayan kayıt olabilir. Pro'da sınır yok."), [
              { yazi: _t("Tamam"), stil: "vazgec" },
              { yazi: _t("Pro'ya bak"), onPress: () => router.push({ pathname: "/uyelik", params: { neden: "tekrarlayan" } }) },
            ]);
          } else {
            uyari(_t("Kayıt eklendi, tekrar kurulmadı"), hataMesaji(e, undefined, { ekran: "islem-form" }));
          }
        },
      });
      if (!mevcut) kayitSonrasi({ adet: 1, girdi: sablon ? "hizli" : "elle", oncekiToplam });
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        olay("daily_limit_reached", { bekleyen: 1, yer: "elle_ekle" });
        await qc.invalidateQueries({ queryKey: ["me"] });
        setSheetAcik(true);
        return;
      }
      uyari(_t("Kaydedilemedi"), hataMesaji(e, undefined, { ekran: "islem-form" }));
    }
  }

  async function reklamIzle() {
    await reklamIzleVeTekrarDene(
      qc,
      async () => {
        setSheetAcik(false);
        await kaydet();
      },
      uyari,
      setSheetDurum,
    );
  }

  function silSor() {
    if (!mevcut) return;
    uyari(mevcut.aciklama, _t("Bu kayıt silinsin mi?"), [
      { yazi: _t("Vazgeç"), stil: "vazgec" },
      {
        yazi: _t("Sil"),
        stil: "tehlike",
        // Altta "Geri al" çıkar (bkz lib/islemSil) — önceki ekranda görünür
        onPress: async () => {
          if (await islemSil(mevcut, "islem-form")) router.back();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: renk.bg }]} edges={["top", "bottom"]}>
      <View style={s.baslikSatir}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={{ color: renk.textMuted, fontSize: 15, fontWeight: "600" }}>{_t("Vazgeç")}</Text>
        </Pressable>
        <Text style={[T.heading, { color: renk.text }]}>{mevcut ? _t("İşlemi düzenle") : _t("Elle ekle")}</Text>
        {mevcut ? (
          <Pressable onPress={silSor} hitSlop={12}>
            <Text style={{ color: renk.danger, fontSize: 15, fontWeight: "600" }}>{_t("Sil")}</Text>
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.icerik} keyboardShouldPersistTaps="handled">
          {!mevcut && <EnerjiRozeti ben={me.data} onPress={() => setSheetAcik(true)} />}
          <IslemFormu deger={alan} guncelle={guncelle} />
          {!mevcut && (
            <Pressable
              onPress={() => setTekrar((t) => !t)}
              style={[s.tekrar, { backgroundColor: renk.cardAlt }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: renk.text, fontSize: 15, fontWeight: "700" }}>{_t("Her ay tekrarla")}</Text>
                <Text style={{ color: renk.textMuted, fontSize: 12.5, marginTop: 2 }}>
                  {tekrar
                    ? _t("Her ayın {0}. günü otomatik eklenir", Number(alan.tarih.slice(8, 10)))
                    : _t("Kira, fatura, abonelik, maaş gibi her ay aynı olanlar için")}
                </Text>
                {tekrarSiniri && (
                  <Text
                    style={{
                      color: aktifTekrar >= FREE_TEKRAR ? renk.danger : renk.textFaint,
                      fontSize: 12,
                      marginTop: 4,
                      fontWeight: "600",
                    }}
                  >
                    {aktifTekrar >= FREE_TEKRAR
                      ? _t("Free planda {0} tekrarlayan hakkın doldu · Pro'da sınırsız", FREE_TEKRAR)
                      : _t("{0}/{1} tekrarlayan kullanıldı (Free)", aktifTekrar, FREE_TEKRAR)}
                  </Text>
                )}
              </View>
              <Switch
                value={tekrar}
                onValueChange={setTekrar}
                trackColor={{ true: renk.aksan, false: renk.border }}
                thumbColor="#fff"
              />
            </Pressable>
          )}
          <Buton
            yazi={mevcut ? _t("Kaydet") : _t("Ekle")}
            onPress={kaydet}
            yukleniyor={mesgul}
            style={{ marginTop: SP.md }}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <IslemKatmani durum={katman.durum} />
      <EnerjiSheet
        acik={sheetAcik}
        onKapat={() => setSheetAcik(false)}
        ben={me.data}
        reklamGosterilebilir={reklamAktif()}
        durum={sheetDurum}
        onReklamIzle={reklamIzle}
        onProGec={() => {
          setSheetAcik(false);
          router.push({ pathname: "/uyelik", params: { neden: "limit" } });
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  baslikSatir: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SP.lg,
    paddingVertical: SP.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "transparent",
  },
  icerik: { padding: SP.lg, gap: SP.md, paddingBottom: 60 },
  _r: { borderRadius: R.md },
  tekrar: { flexDirection: "row", alignItems: "center", gap: SP.md, borderRadius: R.md, padding: SP.md },
});
