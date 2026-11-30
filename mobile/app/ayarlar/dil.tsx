import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { AyarGrup, AyarSatir } from "@/components/base";
import { Metin as Text } from "@/components/Metin";
import { api } from "@/lib/api";
import { _t, cihazDili, dilSec, dilTercihi, type Dil, type DilTercihi } from "@/lib/dil";
import { SP, useRenkler } from "@/lib/theme";

// Dil adları kendi dilinde yazılır: yanlış dilde kalan kullanıcı da kendi dilini tanısın.
const DIL_ADI: Record<Dil, string> = { tr: "Türkçe", en: "English" };

export default function DilEkrani() {
  const renk = useRenkler();
  const [secili, setSecili] = useState<DilTercihi>(dilTercihi());

  const secenekler: { deger: DilTercihi; baslik: string; ikon: keyof typeof Ionicons.glyphMap }[] = [
    { deger: "otomatik", baslik: _t("Otomatik ({0})", DIL_ADI[cihazDili()]), ikon: "globe-outline" },
    { deger: "tr", baslik: DIL_ADI.tr, ikon: "language-outline" },
    { deger: "en", baslik: DIL_ADI.en, ikon: "language-outline" },
  ];

  const sec = async (deger: DilTercihi) => {
    setSecili(deger);
    await dilSec(deger);
    // Tercih bildirimlere de yansısın; başarısızsa sonraki açılışta tekrar gönderilir.
    api.dilKaydet().catch(() => {});
  };

  return (
    <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
      <AyarGrup baslik={_t("DİL")}>
        {secenekler.map((o, i) => (
          <AyarSatir
            key={o.deger}
            ikon={o.ikon}
            baslik={o.baslik}
            son={i === secenekler.length - 1}
            onPress={() => sec(o.deger)}
            sag={
              secili === o.deger ? (
                <Ionicons name="checkmark-circle" size={20} color={renk.aksan} />
              ) : (
                <View style={[s.bosDaire, { borderColor: renk.border }]} />
              )
            }
          />
        ))}
      </AyarGrup>
      <Text style={[s.not, { color: renk.textFaint }]}>
        {_t("Otomatik seçiliyken dil, telefonunun ülke ve dil ayarına göre belirlenir. Sesli kayıt da seçtiğin dilde çalışır.")}
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  icerik: { padding: SP.lg, gap: SP.md },
  bosDaire: { width: 20, height: 20, borderRadius: 10, borderWidth: 2 },
  not: { fontSize: 13, marginHorizontal: 4, lineHeight: 18 },
});
