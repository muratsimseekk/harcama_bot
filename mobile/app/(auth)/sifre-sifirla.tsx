import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Alan } from "@/components/Alan";
import { Buton } from "@/components/Buton";
import { Metin as Text } from "@/components/Metin";
import { useUyari } from "@/components/Uyari";
import { supabase } from "@/lib/supabase";
import { R, SP, T, useRenkler } from "@/lib/theme";
import { hataMesaji } from "@/lib/hata";
import { _t } from "@/lib/dil";

export default function SifreSifirla() {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);

  async function gonder() {
    setYukleniyor(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      // Türkçe ara sayfa (api/routes/sayfalar.py): telefonda uygulamayı açar, bilgisayarda
      // "telefonundan aç" der — doğrudan paraizi:// bilgisayarda boş sayfa gösteriyordu.
      redirectTo: `${process.env.EXPO_PUBLIC_API_URL}/sifre-yenile`,
    });
    setYukleniyor(false);
    uyari(
      error ? _t("Gönderilemedi") : _t("Gönderildi"),
      error ? hataMesaji(error) : _t("Şifre sıfırlama bağlantısı e-postana gönderildi."),
      [{ yazi: _t("Tamam"), onPress: () => !error && router.back() }],
    );
  }

  return (
    <View style={[s.kok, { backgroundColor: renk.bg }]}>
      <SafeAreaView edges={["top"]} style={s.ust}>
        <Text style={[T.display, { color: renk.text, textAlign: "center" }]}>{_t("Şifre Sıfırla")}</Text>
      </SafeAreaView>
      <KeyboardAvoidingView
        style={[s.mint, { backgroundColor: renk.bg }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={s.form}>
          <Text style={[s.aciklama, { color: renk.textMuted }]}>
            {_t("Hesabına bağlı e-postayı gir; sıfırlama bağlantısı gönderelim.")}
          </Text>
          <Alan
            etiket={_t("E-posta")}
            placeholder={_t("ornek@eposta.com")}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <Buton
            yazi={_t("Bağlantı Gönder")}
            onPress={gonder}
            yukleniyor={yukleniyor}
            pasif={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
            style={{ marginTop: SP.md }}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  kok: { flex: 1 },
  ust: { paddingVertical: SP.xxl, justifyContent: "center" },
  mint: { flex: 2.4, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl },
  form: { padding: SP.xl, gap: SP.lg, paddingTop: SP.xxl },
  aciklama: { fontSize: 14, lineHeight: 20 },
});
