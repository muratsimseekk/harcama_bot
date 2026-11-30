import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Alan } from "@/components/Alan";
import { Buton } from "@/components/Buton";
import { supabase } from "@/lib/supabase";
import { SP, T, useRenkler } from "@/lib/theme";
import { Metin as Text } from "@/components/Metin";
import { useUyari } from "@/components/Uyari";
import { hataMesaji } from "@/lib/hata";
import { _t } from "@/lib/dil";

export default function Guvenlik() {
  const renk = useRenkler();
  const uyari = useUyari();
  const [yeni, setYeni] = useState("");
  const [yeni2, setYeni2] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);

  async function degistir() {
    if (yeni.length < 6 || yeni !== yeni2) {
      uyari(_t("Kontrol et"), _t("Şifreler eşleşmeli ve en az 6 karakter olmalı."));
      return;
    }
    setYukleniyor(true);
    const { error } = await supabase.auth.updateUser({ password: yeni });
    setYukleniyor(false);
    if (error) return uyari(_t("Şifre değiştirilemedi"), hataMesaji(error));
    setYeni("");
    setYeni2("");
    uyari(_t("Tamam"), _t("Şifren güncellendi."));
  }

  return (
    <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
      <Text style={[T.heading, { color: renk.text }]}>{_t("Şifre değiştir")}</Text>
      <Alan etiket={_t("Yeni şifre")} sifre placeholder={_t("en az 6 karakter")} value={yeni} onChangeText={setYeni} />
      <Alan etiket={_t("Yeni şifre (tekrar)")} sifre value={yeni2} onChangeText={setYeni2} />
      <Buton yazi={_t("Güncelle")} onPress={degistir} yukleniyor={yukleniyor} style={{ marginTop: SP.sm }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({ icerik: { padding: SP.lg, gap: SP.lg } });
