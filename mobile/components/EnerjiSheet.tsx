import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef } from "react";
import { Animated, BackHandler, Easing, Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Metin as Text } from "@/components/Metin";
import { YuklemeHalkasi } from "@/components/YuklemeHalkasi";
import { golge, R, SP, T, useRenkler } from "@/lib/theme";
import { reklamOnYukle } from "@/lib/reklam";
import type { Ben } from "@/lib/types";
import { _t, _tn } from "@/lib/dil";

/**
 * Ekle / Elle gir ekranlarının üstünde duran, günlük kayıt hakkını gösteren küçük
 * rozet. Dokununca `EnerjiSheet` açılır — reklam izleyip ek hak kazanmak ya da
 * Pro'ya geçmek için tek giriş noktası.
 */
export function EnerjiRozeti({ ben, onPress }: { ben?: Ben; onPress: () => void }) {
  const renk = useRenkler();
  const azaldi = !!ben && ben.plan !== "pro" && kalanHak(ben) <= 1;
  // Hak bitmek üzere → reklamı şimdiden yükle, "Reklam İzle"de beklemesin.
  useEffect(() => {
    if (azaldi) reklamOnYukle();
  }, [azaldi]);
  if (!ben) return null;

  const pro = ben.plan === "pro";
  // Kalan hak günlük tabana göre gösterilir (3/3 → 1/3 → bitti); çubuk da kalanla dolu
  const kalan = kalanHak(ben);
  const oran = pro ? 0 : Math.min(1, kalan / Math.max(1, ben.gunluk_enerji));
  const dolu = !pro && kalan === 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.rozet,
        { backgroundColor: renk.card },
        golge(1),
        pressed && { opacity: 0.8 },
      ]}
    >
      <View style={[s.ikonKutu, { backgroundColor: pro ? renk.aksan : dolu ? renk.dangerSoft : renk.aksanSoft }]}>
        <Ionicons
          name={pro ? "star" : "flash"}
          size={16}
          color={pro ? renk.aksanUstu : dolu ? renk.danger : renk.aksan}
        />
      </View>
      <View style={s.metinSar}>
        <Text style={{ color: dolu ? renk.danger : renk.text, fontSize: 13, fontWeight: "700" }}>
          {pro ? _t("Sınırsız kayıt hakkı") : hakMetni(ben)}
        </Text>
        {dolu ? (
          <Text style={{ color: renk.textMuted, fontSize: 12, fontWeight: "600" }}>
            {_t("Reklam izle, hak kazan")}
          </Text>
        ) : (
          !pro && (
            <View style={[s.bar, { backgroundColor: renk.border }]}>
              <View style={[s.barDolu, { backgroundColor: renk.aksan, width: `${oran * 100}%` }]} />
            </View>
          )
        )}
      </View>
      <Ionicons name="chevron-forward" size={16} color={renk.textFaint} />
    </Pressable>
  );
}

/** Bugün kalan kayıt hakkı (eksiye düşmez). */
export function kalanHak(ben: Ben): number {
  return Math.max(0, ben.gunluk_limit - ben.gun_kayit);
}

/**
 * Kalan hakkın kullanıcıya gösterilen metni. Payda her zaman günlük taban (3) ve
 * gösterilen sayı 3'ü geçmez — reklamla kazanılan hak "0/4, 0/11" ya da "4/3" gibi
 * görünmesin (kararlaştırıldı 2026-10-20).
 */
export function hakMetni(ben: Ben): string {
  const kalan = kalanHak(ben);
  if (kalan === 0) return _t("Kayıt hakkın bitti");
  return _t("Bugün {0}/{1} kayıt hakkın kaldı", Math.min(kalan, ben.gunluk_enerji), ben.gunluk_enerji);
}

/** `EnerjiSheet`'in reklam akışındaki geçici durumu — normal görünümün yerini alır. */
export type EnerjiSheetDurum =
  | null
  | { tip: "yukleniyor"; yazi: string }
  | { tip: "basarili"; yazi: string };

function BasariliGoster({ yazi }: { yazi: string }) {
  const renk = useRenkler();
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    v.setValue(0);
    const a = Animated.timing(v, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.back(2)),
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [v]);

  return (
    <View style={s.isleniyor}>
      <Animated.View
        style={[
          s.ikonBuyuk,
          {
            backgroundColor: renk.success + "22",
            opacity: v.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: "clamp" }),
            transform: [
              { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1], extrapolate: "clamp" }) },
            ],
          },
        ]}
      >
        <Ionicons name="checkmark-circle" size={40} color={renk.success} />
      </Animated.View>
      <Animated.View
        style={{
          opacity: v.interpolate({ inputRange: [0.3, 0.8], outputRange: [0, 1], extrapolate: "clamp" }),
          transform: [
            { translateY: v.interpolate({ inputRange: [0.3, 1], outputRange: [8, 0], extrapolate: "clamp" }) },
          ],
        }}
      >
        <Text style={[T.heading, { color: renk.success, textAlign: "center" }]}>{yazi}</Text>
      </Animated.View>
    </View>
  );
}

/**
 * Alttan yukarı kayan, günlük kayıt hakkı için tek elden panel. Hem proaktif
 * (rozete dokunarak) hem reaktif (kayıt hakkı bitince) aynı bileşen açılır.
 * `durum` doluysa (yükleniyor/başarılı) arka plana dokununca kapanmaz — yanlışlıkla
 * akışı yarıda kesmesin.
 */
export function EnerjiSheet({
  acik,
  onKapat,
  ben,
  reklamGosterilebilir,
  durum,
  onReklamIzle,
  onProGec,
  gerekenReklam = 1,
  bekleyenKayit,
}: {
  acik: boolean;
  onKapat: () => void;
  ben?: Ben;
  reklamGosterilebilir: boolean;
  durum?: EnerjiSheetDurum;
  onReklamIzle: () => void;
  onProGec: () => void;
  /** Bekleyen kayıtları kaydetmek için art arda izlenecek reklam sayısı (402 akışı). */
  gerekenReklam?: number;
  bekleyenKayit?: number;
}) {
  const renk = useRenkler();

  useEffect(() => {
    if (acik && ben?.plan !== "pro") reklamOnYukle();
  }, [acik, ben?.plan]);

  useEffect(() => {
    if (!acik) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!durum) onKapat();
      return true;
    });
    return () => sub.remove();
  }, [acik, durum, onKapat]);

  const pro = ben?.plan === "pro";
  const dolu = !!ben && !pro && kalanHak(ben) === 0;

  return (
    <Modal visible={acik} transparent animationType="slide" onRequestClose={onKapat} statusBarTranslucent>
      <View style={s.kok}>
        <Pressable style={StyleSheet.absoluteFill} onPress={durum ? undefined : onKapat} />
        <View style={s.altSar} pointerEvents="box-none">
          <SafeAreaView
            edges={["bottom"]}
            style={[s.sheet, { backgroundColor: renk.card }]}
          >
            <View style={[s.tutamac, { backgroundColor: renk.border }]} />

            {durum?.tip === "yukleniyor" ? (
              <View style={s.isleniyor}>
                <YuklemeHalkasi boyut={64} yazi={durum.yazi} />
              </View>
            ) : durum?.tip === "basarili" ? (
              <BasariliGoster yazi={durum.yazi} />
            ) : (
              <>
                <View
                  style={[
                    s.ikonBuyuk,
                    { backgroundColor: pro ? renk.aksan : dolu ? renk.dangerSoft : renk.aksanSoft },
                  ]}
                >
                  <Ionicons
                    name={pro ? "star" : dolu ? "battery-dead-outline" : "flash"}
                    size={30}
                    color={pro ? renk.aksanUstu : dolu ? renk.danger : renk.aksan}
                  />
                </View>

                <Text style={[T.title, { color: renk.text, textAlign: "center" }]}>
                  {pro ? _t("Pro üyesin 🎉") : dolu ? _t("Kayıt hakkın bitti") : _t("Kayıt Hakkın")}
                </Text>

                {!!ben && !pro && (
                  <Text style={[T.body, { color: renk.textMuted, textAlign: "center", lineHeight: 21 }]}>
                    {gerekenReklam > 1 && bekleyenKayit
                      ? _tn(bekleyenKayit, "{0} kaydını eklemek için {1} reklam izlemen gerekiyor. ", gerekenReklam) +
                        _t("Reklamlar art arda oynatılır, bitince kayıtların otomatik kaydedilir. ") +
                        _t("İstersen Pro'ya geçip sınırı tamamen kaldırabilirsin.")
                      : `${dolu ? _t("Bugünkü kayıt hakkının hepsini kullandın.") : `${hakMetni(ben)}.`} ` +
                        _t("Reklam izleyerek hemen ek hak kazanabilir ya da Pro'ya geçip sınırı tamamen kaldırabilirsin.")}
                  </Text>
                )}
                {pro && (
                  <Text style={[T.body, { color: renk.textMuted, textAlign: "center" }]}>
                    {_t("Günlük kayıt sınırın yok, istediğin kadar ekleyebilirsin.")}
                  </Text>
                )}

                {!pro && (
                  <View style={s.butonlar}>
                    {reklamGosterilebilir && (
                      <Pressable
                        onPress={onReklamIzle}
                        style={({ pressed }) => [
                          s.buton,
                          { backgroundColor: renk.aksan },
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <Ionicons name="play-circle" size={19} color={renk.aksanUstu} />
                        <Text style={{ color: renk.aksanUstu, fontSize: 15.5, fontWeight: "800" }}>
                          {gerekenReklam > 1
                            ? _t("{0} Reklam İzle ve Kaydet", gerekenReklam)
                            : _t("Reklam İzle (+{0} limit)", ben?.reklam_kredi_adet ?? 1)}
                        </Text>
                      </Pressable>
                    )}
                    <Pressable
                      onPress={onProGec}
                      style={({ pressed }) => [
                        s.buton,
                        s.butonIkincil,
                        { borderColor: renk.aksan },
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Ionicons name="star" size={19} color={renk.aksan} />
                      <Text style={{ color: renk.aksan, fontSize: 15.5, fontWeight: "800" }}>
                        {_t("Pro'ya Geç — Sınırsız")}
                      </Text>
                    </Pressable>
                  </View>
                )}

                <Pressable onPress={onKapat} hitSlop={8} style={s.kapat}>
                  <Text style={{ color: renk.textFaint, fontSize: 13.5, fontWeight: "700" }}>{_t("Kapat§pencere")}</Text>
                </Pressable>
              </>
            )}
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  rozet: {
    flexDirection: "row",
    alignItems: "center",
    gap: SP.sm,
    padding: SP.sm,
    borderRadius: R.lg,
  },
  ikonKutu: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  metinSar: { flex: 1, gap: 5 },
  bar: { height: 4, borderRadius: 2, overflow: "hidden" },
  barDolu: { height: 4, borderRadius: 2 },

  kok: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  altSar: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: SP.xl,
    paddingBottom: SP.md,
    alignItems: "center",
    gap: SP.sm,
  },
  tutamac: { width: 40, height: 4, borderRadius: 2, marginTop: SP.sm, marginBottom: SP.sm },
  ikonBuyuk: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  isleniyor: { paddingVertical: SP.xxl * 1.4, alignItems: "center", gap: SP.md },
  butonlar: { alignSelf: "stretch", gap: SP.sm, marginTop: SP.md },
  buton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: R.pill,
    paddingVertical: 15,
  },
  butonIkincil: { backgroundColor: "transparent", borderWidth: 1.5 },
  kapat: { paddingVertical: 12, marginTop: 2 },
});
