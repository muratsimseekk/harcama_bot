import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Alan } from "@/components/Alan";
import { Buton } from "@/components/Buton";
import { useUyari } from "@/components/Uyari";
import { kullaniciAdi, useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { SP, useRenkler } from "@/lib/theme";
import { hataMesaji } from "@/lib/hata";
import { _t } from "@/lib/dil";

export default function ProfilDuzenle() {
  const renk = useRenkler();
  const uyari = useUyari();
  const { session } = useAuth();
  const [ad, setAd] = useState(kullaniciAdi(session));
  const [yukleniyor, setYukleniyor] = useState(false);

  async function kaydet() {
    setYukleniyor(true);
    const { error } = await supabase.auth.updateUser({ data: { ad: ad.trim() } });
    setYukleniyor(false);
    uyari(error ? _t("Kaydedilemedi") : _t("Kaydedildi"), error ? hataMesaji(error) : _t("Profil güncellendi."));
  }

  return (
    <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
      <Alan etiket={_t("Ad")} placeholder={_t("Adın")} value={ad} onChangeText={setAd} />
      <Alan
        etiket={_t("E-posta")}
        value={session?.user?.email ?? "—"}
        editable={false}
      />
      <Buton yazi={_t("Kaydet")} onPress={kaydet} yukleniyor={yukleniyor} style={{ marginTop: SP.md }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({ icerik: { padding: SP.lg, gap: SP.lg } });
