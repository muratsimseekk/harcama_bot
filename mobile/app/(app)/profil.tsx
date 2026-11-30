import Ionicons from "@expo/vector-icons/Ionicons";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DEV_NOAUTH } from "@/app/_layout";
import { Metin as Text } from "@/components/Metin";
import { hakMetni } from "@/components/EnerjiSheet";
import { useUyari } from "@/components/Uyari";
import { PlanRozeti } from "@/components/PlanRozeti";
import { kullaniciAdi, useAuth } from "@/lib/auth";
import { useMe, useNotifications } from "@/lib/queries";
import { supabase } from "@/lib/supabase";
import { golge, R, SERIF, SP, T, useRenkler } from "@/lib/theme";
import { _t, _tn, yerelKod } from "@/lib/dil";

type Satir = {
  ikon: keyof typeof Ionicons.glyphMap;
  ad: string;
  git?: string;
  tehlike?: boolean;
  onPress?: () => void;
};

export default function Profil() {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const { session } = useAuth();
  const me = useMe();
  const bildirim = useNotifications();
  const uyariVar = (bildirim.data?.bildirimler ?? []).some((b) => b.tur === "uyari");

  const cikis = () =>
    uyari(_t("Çıkış"), _t("Çıkış yapılsın mı?"), [
      { yazi: _t("Vazgeç"), stil: "vazgec" },
      { yazi: _t("Çıkış"), stil: "tehlike", onPress: () => supabase.auth.signOut() },
    ]);

  const satirlar: Satir[] = [
    { ikon: "person-outline", ad: _t("Profili Düzenle"), git: "/ayarlar/profil-duzenle" },
    { ikon: "star-outline", ad: _t("Üyelik"), git: "/uyelik" },
    { ikon: "people-outline", ad: _t("Hane"), git: "/hane" },
    { ikon: "pricetags-outline", ad: _t("Kategoriler"), git: "/kategori-yonet" },
    { ikon: "repeat-outline", ad: _t("Tekrarlayan kayıtlar"), git: "/tekrarlayan" },
    { ikon: "shield-checkmark-outline", ad: _t("Güvenlik"), git: "/ayarlar/guvenlik" },
    { ikon: "language-outline", ad: _t("Dil (Language)"), git: "/ayarlar/dil" },
    { ikon: "settings-outline", ad: _t("Ayarlar"), git: "/ayarlar" },
    ...(DEV_NOAUTH ? [] : [{ ikon: "log-out-outline" as const, ad: _t("Çıkış"), tehlike: true, onPress: cikis }]),
  ];

  return (
    <View style={[s.kok, { backgroundColor: renk.bg }]}>
      <SafeAreaView edges={["top"]} style={s.ust}>
        <View style={s.baslikSatir}>
          <View style={{ width: 26 }} />
          <Text style={[T.title, { color: renk.text }]}>{_t("Profil")}</Text>
          <Pressable onPress={() => router.navigate("/bildirimler")} style={[s.zil, { backgroundColor: renk.cardAlt }]}>
            <Ionicons name="notifications-outline" size={19} color={renk.text} />
            {uyariVar && <View style={[s.nokta, { backgroundColor: renk.danger, borderColor: renk.bg }]} />}
          </Pressable>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={s.icerik} showsVerticalScrollIndicator={false}>
        <View style={s.avatarSar}>
          <View style={[s.avatar, { backgroundColor: renk.aksanSoft }]}>
            <Ionicons name="person" size={44} color={renk.aksan} />
          </View>
          <Text style={[s.isim, { color: renk.text }]}>
            {DEV_NOAUTH ? _t("Yönetici") : kullaniciAdi(session) || _t("Kullanıcı")}
          </Text>
          {!DEV_NOAUTH && <PlanRozeti ben={me.data} />}
          <Text style={[s.id, { color: renk.textMuted }]}>
            {me.data
              ? _tn(me.data.toplam_kayit, "{0} kayıt · {1}", me.data.gunluk_limit >= 1_000_000 ? _t("sınırsız kayıt hakkı") : hakMetni(me.data).toLocaleLowerCase(yerelKod()))
              : "…"}
          </Text>
        </View>

        <View style={s.liste}>
          {satirlar.map((r) => (
            <Pressable
              key={r.ad}
              onPress={r.onPress ?? (() => r.git && router.navigate(r.git as never))}
              style={({ pressed }) => [s.satir, { backgroundColor: renk.card }, golge(1), pressed && { opacity: 0.6 }]}
            >
              <View style={[s.ikonKutu, { backgroundColor: r.tehlike ? renk.dangerSoft : renk.aksanSoft }]}>
                <Ionicons name={r.ikon} size={20} color={r.tehlike ? renk.danger : renk.aksan} />
              </View>
              <Text style={[s.satirAd, { color: r.tehlike ? renk.danger : renk.text }]}>{r.ad}</Text>
              <Ionicons name="chevron-forward" size={18} color={renk.textFaint} />
            </Pressable>
          ))}
        </View>

        {/* Hangi build'in yüklü olduğunu test sırasında tek bakışta görmek için */}
        <Text style={[s.surum, { color: renk.textFaint }]}>
          {_t("Sürüm")} {Constants.expoConfig?.version ?? "?"}
          {Application.nativeBuildVersion ? ` (${Application.nativeBuildVersion})` : ""}
        </Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  kok: { flex: 1 },
  // Küçük ekranlarda son satırlar (Ayarlar, Çıkış) alt menünün altında kalmasın.
  icerik: { paddingBottom: SP.xxl * 2 },
  ust: { paddingHorizontal: SP.lg },
  baslikSatir: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: SP.sm },
  zil: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  nokta: { position: "absolute", top: 6, right: 6, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  avatarSar: { alignItems: "center", paddingTop: SP.lg, paddingBottom: SP.xl, gap: 6 },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SP.sm,
  },
  isim: { fontSize: 22, fontFamily: SERIF["700"] },
  id: { fontSize: 13, marginTop: 2 },
  liste: { padding: SP.lg, gap: SP.sm },
  satir: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: SP.md, borderRadius: R.md },
  ikonKutu: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  satirAd: { flex: 1, fontSize: 16, fontWeight: "600" },
  surum: { textAlign: "center", fontSize: 12, marginTop: SP.sm },
});
