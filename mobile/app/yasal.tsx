import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { Metin as Text } from "@/components/Metin";
import { SP, useRenkler } from "@/lib/theme";
import { _t, aktifDil } from "@/lib/dil";
import { GIZLILIK_METNI, KOSULLAR_METNI, PRIVACY_TEXT, TERMS_TEXT, YASAL_URL, YASAL_URL_EN } from "@/lib/yasal";

export default function Yasal() {
  const renk = useRenkler();
  const { belge } = useLocalSearchParams<{ belge?: string }>();
  const kosullar = belge === "kosullar";
  const en = aktifDil() === "en";
  const metin = kosullar ? (en ? TERMS_TEXT : KOSULLAR_METNI) : en ? PRIVACY_TEXT : GIZLILIK_METNI;
  const adres = en ? YASAL_URL_EN : YASAL_URL;
  const url = kosullar ? adres.kosullar : adres.gizlilik;

  return (
    <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
      <Text style={{ color: renk.text, fontSize: 14, lineHeight: 21 }}>{metin}</Text>
      <Pressable onPress={() => Linking.openURL(url)} style={{ paddingVertical: SP.md }}>
        <Text style={{ color: renk.aksan, fontSize: 13, fontWeight: "700" }}>
          {_t("Güncel sürümü web'de aç →")}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  icerik: { padding: SP.lg, paddingBottom: 60 },
});
