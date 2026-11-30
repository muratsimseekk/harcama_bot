import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Alan } from "@/components/Alan";
import { Buton } from "@/components/Buton";
import { SosyalGirisSatiri } from "@/components/SosyalGirisSatiri";
import { Metin as Text } from "@/components/Metin";
import { useUyari } from "@/components/Uyari";
import { supabase } from "@/lib/supabase";
import { R, SP, T, useRenkler } from "@/lib/theme";
import { hataMesaji } from "@/lib/hata";
import { _t } from "@/lib/dil";

export default function Giris() {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);

  async function girisYap() {
    setYukleniyor(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: sifre });
    setYukleniyor(false);
    if (error) uyari(_t("Giriş başarısız"), hataMesaji(error));
  }

  return (
    <View style={[s.kok, { backgroundColor: renk.bg }]}>
      <SafeAreaView edges={["top"]} style={s.ust}>
        <Text style={[T.display, { color: renk.text, textAlign: "center" }]}>{_t("Hoş Geldin")}</Text>
      </SafeAreaView>

      <KeyboardAvoidingView
        style={[s.mint, { backgroundColor: renk.bg }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={s.form}>
          <Alan
            etiket={_t("E-posta")}
            placeholder={_t("ornek@eposta.com")}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <Alan etiket={_t("Şifre")} sifre placeholder="••••••••" value={sifre} onChangeText={setSifre} />

          <Buton
            yazi={_t("Giriş Yap")}
            onPress={girisYap}
            yukleniyor={yukleniyor}
            pasif={!email.trim() || sifre.length < 6}
            style={{ marginTop: SP.md }}
          />
          <Pressable onPress={() => router.push("/(auth)/sifre-sifirla")}>
            <Text style={[s.link, { color: renk.text }]}>{_t("Şifremi unuttum?")}</Text>
          </Pressable>

          <Buton yazi={_t("Kayıt Ol")} varyant="ikincil" onPress={() => router.push("/(auth)/kayit")} />

          <SosyalGirisSatiri onHata={(mesaj) => uyari(_t("Giriş başarısız"), mesaj)} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  kok: { flex: 1 },
  ust: { paddingVertical: SP.xxl, justifyContent: "center" },
  mint: { flex: 2.2, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl },
  form: { padding: SP.xl, gap: SP.lg, paddingTop: SP.xxl },
  link: { textAlign: "center", fontSize: 13.5, fontWeight: "700" },
});
