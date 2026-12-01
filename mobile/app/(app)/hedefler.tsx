import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Kart, Sekmeli } from "@/components/base";
import { EkranBasligi } from "@/components/EkranBasligi";
import { HedefHalkasi } from "@/components/HedefHalkasi";
import { Metin as Text } from "@/components/Metin";
import { TutarDialog } from "@/components/TutarDialog";
import { useUyari } from "@/components/Uyari";
import { YatirimAltHedefler } from "@/components/YatirimAltHedefler";
import { YuklemeHalkasi } from "@/components/YuklemeHalkasi";
import { kategoriIkon } from "@/lib/kategoriIkon";
import { useKategoriRenk } from "@/lib/kategoriRenk";
import { useLimitHedef } from "@/lib/limitHedef";
import {
  useBudgets,
  useCategories,
  useSetBudget,
  useSetGoal,
  useSummary,
} from "@/lib/queries";
import { FONT, R, SP, T, useRenkler } from "@/lib/theme";
import { type LimitTur, TIP_ETIKET, type Tip } from "@/lib/types";
import { hataMesaji } from "@/lib/hata";
import { _t } from "@/lib/dil";
import { anaPara, paraYaz, SEMBOL } from "@/lib/paraBirimi";
import { yuzde } from "@/lib/format";

// Yatırım kategorileri üst sınır (limit) değil hedef alır → "Yatırım hedeflerin" kartında.
const TIPLER: Tip[] = ["kisisel", "isletme"];

export default function Hedefler() {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const ozet = useSummary("month", undefined, anaPara()); // limitler/hedefler ana parada (kur çevirisiz)
  const butceler = useBudgets();
  const kategoriler = useCategories();
  const setBudget = useSetBudget();
  const setGoal = useSetGoal();

  const hataGoster = {
    onError: (e: unknown) =>
      uyari(_t("Kaydedilemedi"), hataMesaji(e, undefined, { ekran: "hedefler" })),
  };
  // Tutar penceresi işlem bitene kadar açık kalır (Kaydet'te dönen daire) — hata
  // uyarısı burada gösterildiği için promise reddedilmez.
  const bekle = (p: Promise<unknown>) => p.then(() => {}, hataGoster.onError);

  // Kategori limitleri hem kategori listesine hem bütçe/özet verisine bağlı —
  // üçü de gelmeden satırlar "Limit yok" gösterip yanıltıyordu.
  const katYukleniyor = kategoriler.isLoading || butceler.isLoading || ozet.isLoading;

  const yatirim = ozet.data?.yatirim;
  const genel = butceler.data?.find((b) => b.kapsam === "genel");
  const genelH = ozet.data?.hedefler.find((h) => h.kapsam === "genel");

  function tutarSor(baslik: string, mevcut: number | undefined, kaydet: (n: number) => Promise<void>) {
    // Her platformda kendi dialog'umuz: Alert.prompt Android'de hiç çalışmıyor,
    // iOS'ta da native görünüyor — uygulama temasının dışında kalıyordu.
    setDialog({ baslik, deger: mevcut ? String(mevcut) : "", kaydet });
  }

  const [dialog, setDialog] = useState<{ baslik: string; deger: string; kaydet: (n: number) => Promise<void> } | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const dialogKapat = () => !kaydediliyor && setDialog(null);
  const [katTip, setKatTip] = useState<Tip>("kisisel");

  return (
    <EkranBasligi
      baslik={_t("Hedefler")}
      onRefresh={() => Promise.all([ozet.refetch(), butceler.refetch()])}
    >
      {/* Yatırım hedefi */}
      <Kart style={{ backgroundColor: renk.aksan }}>
        <View style={s.yatirimSatir}>
          <HedefHalkasi oran={yatirim?.oran ?? 0} ikon="trending-up-outline" boyut={92} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[s.kEtiket, { color: renk.aksanUstu }]}>{_t("Aylık yatırım hedefi")}</Text>
            <Text style={[s.kDeger, { color: renk.aksanUstu }]}>
              {yatirim && yatirim.hedef > 0 ? `${paraYaz(yatirim.hedef)}` : _t("belirlenmedi")}
            </Text>
            <Text style={[s.kAlt, { color: renk.aksanUstu }]}>
              {_t("Bu ay biriken: {0}", paraYaz(yatirim?.birikmis ?? 0))}
              {yatirim && yatirim.hedef > 0 ? _t(" · kalan {0}", paraYaz(yatirim.kalan)) : ""}
            </Text>
            <Pressable
              onPress={() => tutarSor(_t("Yatırım hedefi"), yatirim?.hedef, (n) => bekle(setGoal.mutateAsync(n)))}
              style={[s.miniBtn, { backgroundColor: renk.aksanSoft }]}
            >
              <Text style={{ color: renk.text, fontSize: 12.5, fontWeight: "700" }}>
                {yatirim && yatirim.hedef > 0 ? _t("Değiştir") : _t("Belirle")}
              </Text>
            </Pressable>
          </View>
        </View>
      </Kart>

      <YatirimAltHedefler yatirim={yatirim} tutarSor={tutarSor} bekle={bekle} onHata={hataGoster.onError} />

      {/* Genel aylık harcama hedefi */}
      <Kart>
        <View style={s.genelUst}>
          <Text style={[T.heading, { color: renk.text }]}>{_t("Aylık harcama sınırı")}</Text>
          <Pressable
            onPress={() =>
              tutarSor(_t("Aylık harcama sınırı"), genel?.limit_amount, (n) =>
                bekle(setBudget.mutateAsync({ kapsam: "genel", limit_amount: n })),
              )
            }
          >
            <Text style={{ color: renk.aksan, fontWeight: "700", fontSize: 13 }}>
              {genel ? _t("Değiştir") : _t("Belirle")}
            </Text>
          </Pressable>
        </View>
        {genelH ? (
          <>
            <View style={[s.ray, { backgroundColor: renk.hairline }]}>
              <View
                style={{
                  width: `${Math.min(100, Math.max(3, genelH.oran))}%`,
                  height: "100%",
                  borderRadius: R.pill,
                  backgroundColor: genelH.durum === "asti" ? renk.danger : genelH.durum === "yaklasti" ? renk.warn : renk.aksan,
                }}
              />
            </View>
            <Text style={{ color: renk.textMuted, fontSize: 12.5, marginTop: 6 }}>
              {paraYaz(genelH.harcanan)} / {paraYaz(genelH.limit)} · {yuzde(genelH.oran)}
            </Text>
          </>
        ) : (
          <Text style={{ color: renk.textFaint, fontSize: 13, marginTop: 4 }}>
            {_t("Ay boyunca toplam harcama üst sınırı koy; sınıra yaklaşınca bildirim gelsin.")}
          </Text>
        )}
      </Kart>

      {/* Kategori limitleri */}
      <View style={s.katBaslikSatir}>
        <Text style={[T.heading, { color: renk.text }]}>{_t("Kategori limit ve hedefleri")}</Text>
        <Pressable onPress={() => router.navigate("/kategori-yonet")}>
          <Text style={{ color: renk.aksan, fontWeight: "700", fontSize: 13 }}>{_t("Kategorileri düzenle")}</Text>
        </Pressable>
      </View>

      <Sekmeli
        secenekler={TIPLER}
        etiket={(t) => TIP_ETIKET()[t]}
        secili={katTip}
        onSec={setKatTip}
        kucuk
      />

      <View style={{ gap: SP.sm }}>
        {katYukleniyor && <YuklemeHalkasi boyut={64} yukseklik={200} />}
        {!katYukleniyor &&
          (kategoriler.data ?? []).filter((k) => k.tip === katTip).length === 0 && (
            <Text style={{ color: renk.textFaint, fontSize: 13, paddingVertical: SP.md, textAlign: "center" }}>
              {_t("Bu türde kategori yok.")}
            </Text>
          )}
        {!katYukleniyor &&
          (kategoriler.data ?? [])
            .filter((k) => k.tip === katTip)
            .map((k) => <KategoriKuralSatiri key={k.id} ad={k.name} />)}
      </View>

      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={dialogKapat}>
        <Pressable style={s.dialogArka} onPress={dialogKapat}>
          <Pressable style={[s.dialog, { backgroundColor: renk.card }]} onPress={() => {}}>
            <Text style={[T.heading, { color: renk.text }]}>{dialog?.baslik}</Text>
            <TextInput
              style={[s.dialogInput, { color: renk.text, backgroundColor: renk.aksanSoft }]}
              keyboardType="numeric"
              autoFocus
              defaultValue={dialog?.deger}
              onChangeText={(v) => dialog && setDialog({ ...dialog, deger: v })}
              placeholder={_t("{0} tutar", SEMBOL[anaPara()])}
              placeholderTextColor={renk.textFaint}
            />
            <View style={{ flexDirection: "row", gap: SP.sm }}>
              <Pressable style={[s.dialogBtn, { borderColor: renk.border }]} onPress={dialogKapat}>
                <Text style={{ color: renk.textMuted, fontWeight: "700" }}>{_t("Vazgeç")}</Text>
              </Pressable>
              <Pressable
                style={[s.dialogBtn, { backgroundColor: renk.aksan }]}
                disabled={kaydediliyor}
                onPress={async () => {
                  const n = Number((dialog?.deger ?? "").replace(",", "."));
                  if (n > 0 && dialog) {
                    setKaydediliyor(true);
                    await dialog.kaydet(n);
                    setKaydediliyor(false);
                  }
                  setDialog(null);
                }}
              >
                {kaydediliyor ? (
                  <ActivityIndicator size="small" color={renk.aksanUstu} />
                ) : (
                  <Text style={{ color: renk.aksanUstu, fontWeight: "700" }}>{_t("Kaydet")}</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </EkranBasligi>
  );
}

/** Kategori satırı: limit ya da hedef (dokununca seçerek koy/değiştir). */
function KategoriKuralSatiri({ ad }: { ad: string }) {
  const renk = useRenkler();
  const uyari = useUyari();
  const katRenk = useKategoriRenk();
  const lh = useLimitHedef(ad, "gider");
  const [acik, setAcik] = useState(false);
  const [tur, setTur] = useState<LimitTur>("limit");
  const [siliniyor, setSiliniyor] = useState(false);
  const m = lh.mevcut;
  const hedefMi = m?.tur === "hedef";
  const oran = m?.oran ?? 0;
  const kalan = m ? m.tutar - m.harcanan : 0;
  const barRenk = hedefMi ? renk.success : oran >= 100 ? renk.danger : oran >= 80 ? renk.warn : renk.aksan;
  const hata = (e: unknown) => uyari(_t("Kaydedilemedi"), hataMesaji(e, undefined, { ekran: "hedefler" }));

  return (
    <>
      <Pressable
        onPress={() => {
          setTur(lh.varsayilanTur);
          setAcik(true);
        }}
        style={[s.katSatir, { backgroundColor: renk.card }]}
      >
        <View style={[s.katIkon, { backgroundColor: katRenk(ad) + "26" }]}>
          <Ionicons name={kategoriIkon(ad)} size={18} color={katRenk(ad)} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={s.katUst}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
              <Text style={{ color: renk.text, fontWeight: "600", fontSize: 14.5 }} numberOfLines={1}>
                {ad}
              </Text>
              {m && (
                <View style={[s.turEtiket, { backgroundColor: hedefMi ? renk.success + "22" : renk.cardAlt }]}>
                  <Text style={{ color: hedefMi ? renk.success : renk.textMuted, fontSize: 10.5, fontWeight: "800" }}>
                    {hedefMi ? _t("HEDEF") : _t("LİMİT")}
                  </Text>
                </View>
              )}
            </View>
            {m && <Text style={{ color: barRenk, fontSize: 13, fontWeight: "800" }}>{yuzde(oran)}</Text>}
          </View>
          {m ? (
            <>
              <View style={[s.katRay, { backgroundColor: renk.hairline }]}>
                <View
                  style={{
                    width: `${Math.min(100, Math.max(2, oran))}%`,
                    height: "100%",
                    borderRadius: R.pill,
                    backgroundColor: barRenk,
                  }}
                />
              </View>
              <Text style={{ color: renk.textMuted, fontSize: 11.5, marginTop: 3 }}>
                {paraYaz(m.harcanan)} / {paraYaz(m.tutar)}
                <Text style={{ color: !hedefMi && kalan < 0 ? renk.danger : hedefMi && kalan <= 0 ? renk.success : renk.textMuted }}>
                  {"  ·  "}
                  {hedefMi
                    ? kalan > 0
                      ? _t("hedefe {0} kaldı", paraYaz(kalan))
                      : _t("hedefe ulaştın 🎉")
                    : kalan >= 0
                      ? _t("{0} kaldı", paraYaz(kalan))
                      : _t("{0} aşıldı", paraYaz(-kalan))}
                </Text>
              </Text>
            </>
          ) : (
            <Text style={{ color: renk.textFaint, fontSize: 12, marginTop: 2 }}>
              {_t("Limit ya da hedef yok — dokunup ekle")}
            </Text>
          )}
        </View>
        {m && (
          <Pressable
            onPress={async () => {
              setSiliniyor(true);
              try {
                await lh.kaldir();
              } catch (e) {
                hata(e);
              } finally {
                setSiliniyor(false);
              }
            }}
            disabled={siliniyor}
            hitSlop={10}
          >
            {siliniyor ? (
              <ActivityIndicator size={20} color={renk.textFaint} />
            ) : (
              <Ionicons name="close-circle" size={20} color={renk.textFaint} />
            )}
          </Pressable>
        )}
      </Pressable>
      <TutarDialog
        acik={acik}
        baslik={tur === "hedef" ? _t("{0} — aylık hedef", ad) : _t("{0} — aylık limit", ad)}
        baslangic={m?.tutar}
        tur={tur}
        onTur={setTur}
        onKapat={() => setAcik(false)}
        kaydet={(n) => lh.kaydet(n, tur).catch(hata)}
      />
    </>
  );
}

const s = StyleSheet.create({
  turEtiket: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: R.pill },
  yatirimSatir: { flexDirection: "row", alignItems: "center", gap: SP.lg },
  kEtiket: { fontSize: 12.5, fontWeight: "600" },
  kDeger: { fontSize: 18, fontWeight: "800" },
  kAlt: { fontSize: 12, opacity: 0.85 },
  miniBtn: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, marginTop: 4 },
  genelUst: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: SP.md },
  ray: { height: 10, borderRadius: R.pill, overflow: "hidden" },
  katBaslikSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: SP.xs },
  katSatir: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: SP.md, borderRadius: R.md },
  katIkon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  katUst: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  katRay: { height: 6, borderRadius: R.pill, overflow: "hidden", marginTop: 5 },
  dialogArka: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    padding: SP.xl,
  },
  dialog: { width: "100%", borderRadius: R.lg, padding: SP.lg, gap: SP.md },
  dialogInput: { borderRadius: R.sm, padding: 12, fontSize: 16, fontFamily: FONT["600"] },
  dialogBtn: { flex: 1, borderWidth: 1, borderRadius: R.sm, paddingVertical: 12, alignItems: "center" },
});
