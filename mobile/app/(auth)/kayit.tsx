import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Alan } from "@/components/Alan";
import { Buton } from "@/components/Buton";
import { SosyalGirisSatiri } from "@/components/SosyalGirisSatiri";
import { Metin as Text } from "@/components/Metin";
import { useUyari } from "@/components/Uyari";
import { supabase } from "@/lib/supabase";
import { R, SP, T, useRenkler } from "@/lib/theme";
import { hataMesaji } from "@/lib/hata";
import { _t, aktifDil } from "@/lib/dil";

export default function Kayit() {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const [ad, setAd] = useState("");
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [sifre2, setSifre2] = useState("");
  const [onay, setOnay] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(false);

  const gecerli =
    ad.trim() &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    sifre.length >= 6 &&
    sifre === sifre2 &&
    onay;

  async function kayitOl() {
    setYukleniyor(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: sifre,
      options: {
        data: { ad: ad.trim() },
        // Doğrulama sonrası Türkçe "doğrulandı" sayfası (api/routes/sayfalar.py) — doğrudan
        // paraizi:/// bilgisayarda/uygulama yokken boş sayfa gösteriyordu.
        emailRedirectTo: `${process.env.EXPO_PUBLIC_API_URL}/dogrulandi`,
      },
    });
    setYukleniyor(false);
    if (error) return uyari(_t("Kayıt başarısız"), hataMesaji(error));

    // Supabase, e-posta zaten kayıtlıysa (enumeration koruması) user döndürür
    // ama identities boş olur ve hiçbir e-posta gitmez.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      return uyari(_t("Bu e-posta zaten kayıtlı"), _t("Giriş ekranından şifrenle devam et."), [
        { yazi: _t("Giriş Yap"), onPress: () => router.replace("/(auth)/giris") },
      ]);
    }

    if (data.session) {
      router.replace("/(app)");
      return;
    }

    uyari(_t("Neredeyse tamam"), _t("E-postana gönderilen bağlantıyla hesabını onayla, sonra giriş yap."), [
      { yazi: _t("Tamam"), onPress: () => router.replace("/(auth)/giris") },
    ]);
  }

  return (
    <View style={[s.kok, { backgroundColor: renk.bg }]}>
      <SafeAreaView edges={["top"]} style={s.ust}>
        <Text style={[T.display, { color: renk.text, textAlign: "center" }]}>{_t("Hesap Oluştur")}</Text>
      </SafeAreaView>

      <KeyboardAvoidingView
        style={[s.mint, { backgroundColor: renk.bg }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={s.form} keyboardShouldPersistTaps="handled">
          <Alan etiket={_t("Ad")} placeholder={_t("Adın")} value={ad} onChangeText={setAd} />
          <Alan
            etiket={_t("E-posta")}
            placeholder={_t("ornek@eposta.com")}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <Alan etiket={_t("Şifre")} sifre placeholder={_t("en az 6 karakter")} value={sifre} onChangeText={setSifre} />
          <Alan etiket={_t("Şifre (tekrar)")} sifre placeholder="••••••••" value={sifre2} onChangeText={setSifre2} />

          <Pressable style={s.onaySatir} onPress={() => setOnay((v) => !v)}>
            <Ionicons
              name={onay ? "checkbox" : "square-outline"}
              size={22}
              color={onay ? renk.aksan : renk.textFaint}
            />
            <Text style={[s.sart, { color: renk.textMuted }]}>
              {aktifDil() === "en" ? "I have read and accept the " : ""}
              <Text
                style={{ color: renk.aksan, fontWeight: "700" }}
                onPress={() => router.push("/yasal?belge=gizlilik")}
              >
                {_t("Gizlilik Politikası")}
              </Text>
              {_t(" ve ")}
              <Text
                style={{ color: renk.aksan, fontWeight: "700" }}
                onPress={() => router.push("/yasal?belge=kosullar")}
              >
                {_t("Kullanım Koşulları")}
              </Text>
              {_t("'nı okudum, kabul ediyorum. Hizmetin sunulabilmesi için verilerimin, uygulamanın kullandığı güvenli bulut altyapısında (yurt dışı sunucular) işlenmesine onay veriyorum.")}
            </Text>
          </Pressable>
          <Buton yazi={_t("Kayıt Ol")} onPress={kayitOl} yukleniyor={yukleniyor} pasif={!gecerli} />
          <Pressable onPress={() => router.replace("/(auth)/giris")}>
            <Text style={[s.link, { color: renk.text }]}>{_t("Zaten hesabın var mı? Giriş Yap")}</Text>
          </Pressable>

          <SosyalGirisSatiri onHata={(mesaj) => uyari(_t("Kayıt başarısız"), mesaj)} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  kok: { flex: 1 },
  ust: { paddingVertical: SP.xl, justifyContent: "center" },
  mint: { flex: 3, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl },
  form: { padding: SP.xl, gap: SP.md, paddingBottom: 60 },
  onaySatir: { flexDirection: "row", alignItems: "flex-start", gap: SP.sm, marginTop: SP.sm },
  sart: { flex: 1, fontSize: 12, lineHeight: 17 },
  link: { textAlign: "center", fontSize: 13.5, fontWeight: "700", marginTop: SP.sm },
});
