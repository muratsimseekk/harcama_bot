import Ionicons from "@expo/vector-icons/Ionicons";
import { ScrollView, StyleSheet, View } from "react-native";
import { AyarGrup, AyarSatir } from "@/components/base";
import { Metin as Text } from "@/components/Metin";
import { useUyari } from "@/components/Uyari";
import { api } from "@/lib/api";
import { _t } from "@/lib/dil";
import { ANA_PARALAR, anaParaSec, type Para, paraAdi, SEMBOL, useAnaPara } from "@/lib/paraBirimi";
import { SP, useRenkler } from "@/lib/theme";

/** Hesabın para birimi: yeni kayıtlar, bütçeler ve hedefler bu parayla tutulur. */
export default function ParaEkrani() {
  const renk = useRenkler();
  const uyari = useUyari();
  const secili = useAnaPara();

  const degistir = async (p: Para) => {
    await anaParaSec(p);
    // Bildirimler de yeni parayla gitsin; başarısızsa sonraki açılışta tekrar gönderilir.
    api.dilKaydet().catch(() => {});
  };

  const sor = (p: Para) => {
    if (p === secili) return;
    uyari(
      _t("Para birimi değişsin mi?"),
      _t("Geçmiş kayıtların tutarı çevrilmez, yalnız simgesi değişir. Yeni kayıtlar {0} olarak tutulur.", paraAdi(p)),
      [
        { yazi: _t("Vazgeç"), stil: "vazgec" },
        { yazi: _t("Değiştir"), onPress: () => void degistir(p) },
      ],
      { ikon: "cash-outline" },
    );
  };

  return (
    <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
      <AyarGrup baslik={_t("PARA BİRİMİ")}>
        {ANA_PARALAR.map((p, i) => (
          <AyarSatir
            key={p}
            ikon="cash-outline"
            baslik={`${SEMBOL[p]}  ${paraAdi(p)}`}
            son={i === ANA_PARALAR.length - 1}
            onPress={() => sor(p)}
            sag={
              secili === p ? (
                <Ionicons name="checkmark-circle" size={20} color={renk.aksan} />
              ) : (
                <View style={[s.bosDaire, { borderColor: renk.border }]} />
              )
            }
          />
        ))}
      </AyarGrup>
      <Text style={[s.not, { color: renk.textFaint }]}>
        {_t("Kayıtların, bütçelerin ve hedeflerin bu para biriminde tutulur. Sesle söylediğin tutarlar da bu para birimine kaydedilir.")}
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  icerik: { padding: SP.lg, gap: SP.md },
  bosDaire: { width: 20, height: 20, borderRadius: 10, borderWidth: 2 },
  not: { fontSize: 13, marginHorizontal: 4, lineHeight: 18 },
});
