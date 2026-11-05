import { useRouter } from "expo-router";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { AyarGrup, AyarSatir } from "@/components/base";
import { IslemKatmani, useIslemKatmani } from "@/components/IslemKatmani";
import { useUyari } from "@/components/Uyari";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useTemaMod } from "@/lib/tema";
import { SP, useRenkler } from "@/lib/theme";
import { DEV_NOAUTH } from "@/app/_layout";
import { hataMesaji } from "@/lib/hata";
import { DESTEK_EPOSTA } from "@/lib/yasal";
import { _t } from "@/lib/dil";

const TEMA = () => ({ system: _t("Sistem"), light: _t("Açık"), dark: _t("Koyu") });

export default function Ayarlar() {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const { mod } = useTemaMod();
  const katman = useIslemKatmani();

  async function hesabiSil() {
    try {
      await katman.calistir({
        bekleyen: _t("Hesabın siliniyor"),
        basarili: _t("Hesabın silindi"),
        is: () => api.hesapSil(),
        // Oturum kapanınca _layout otomatik giriş ekranına yönlendirir.
        sonra: () => void supabase.auth.signOut(),
      });
    } catch (e) {
      uyari(_t("Silinemedi"), hataMesaji(e, undefined, { ekran: "hesap-sil" }));
    }
  }

  // Telefonda e-posta uygulaması yoksa openURL reddeder → adresi göster
  const destegeYaz = () =>
    Linking.openURL(`mailto:${DESTEK_EPOSTA}?subject=${encodeURIComponent(_t("Paraİzi destek"))}`).catch(() =>
      uyari(_t("Bize yaz"), _t("Soru, öneri ve sorunların için: {0}", DESTEK_EPOSTA)),
    );

  const silOnayi = () =>
    uyari(
      _t("Hesabı Sil"),
      _t("Tüm işlemlerin, kategorilerin, bütçelerin ve hesabın kalıcı olarak silinir. ") +
        _t("Bu işlem geri alınamaz."),
      [
        { yazi: _t("Vazgeç"), stil: "vazgec" },
        {
          yazi: _t("Hesabı Sil"),
          stil: "tehlike",
          onPress: () =>
            uyari(_t("Emin misin?"), _t("Son onay. Devam edilsin mi?"), [
              { yazi: _t("Vazgeç"), stil: "vazgec" },
              { yazi: _t("Evet, sil"), stil: "tehlike", onPress: hesabiSil },
            ]),
        },
      ],
    );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
        <AyarGrup baslik={_t("GENEL")}>
          <AyarSatir
            ikon="color-palette-outline"
            baslik={_t("Görünüm")}
            deger={TEMA()[mod]}
            onPress={() => router.navigate("/ayarlar/gorunum")}
          />
          <AyarSatir
            ikon="sparkles-outline"
            baslik={_t("Uygulama Tanıtımı")}
            son
            onPress={() => router.navigate("/tanitim")}
          />
        </AyarGrup>

        <AyarGrup baslik={_t("DESTEK")}>
          <AyarSatir
            ikon="mail-outline"
            baslik={_t("Bize Yaz")}
            deger={DESTEK_EPOSTA}
            son
            onPress={destegeYaz}
          />
        </AyarGrup>

        <AyarGrup baslik={_t("YASAL")}>
          <AyarSatir
            ikon="shield-checkmark-outline"
            baslik={_t("Gizlilik Politikası")}
            onPress={() => router.navigate("/yasal?belge=gizlilik")}
          />
          <AyarSatir
            ikon="document-text-outline"
            baslik={_t("Kullanım Koşulları")}
            son
            onPress={() => router.navigate("/yasal?belge=kosullar")}
          />
        </AyarGrup>

        {!DEV_NOAUTH && (
          <AyarGrup baslik={_t("HESAP")}>
            <AyarSatir
              ikon="key-outline"
              baslik={_t("Şifre Değiştir")}
              onPress={() => router.navigate("/ayarlar/guvenlik")}
            />
            <AyarSatir
              ikon="log-out-outline"
              baslik={_t("Çıkış Yap")}
              onPress={() => supabase.auth.signOut()}
            />
            <AyarSatir
              ikon="trash-outline"
              baslik={_t("Hesabı Sil")}
              tehlike
              son
              onPress={katman.durum ? undefined : silOnayi}
            />
          </AyarGrup>
        )}
      </ScrollView>
      <IslemKatmani durum={katman.durum} />
    </View>
  );
}

const s = StyleSheet.create({ icerik: { padding: SP.lg, gap: SP.lg } });
