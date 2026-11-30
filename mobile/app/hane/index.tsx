import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Alan } from "@/components/Alan";
import { Kart } from "@/components/base";
import { YuklemeHalkasi } from "@/components/YuklemeHalkasi";
import { Buton } from "@/components/Buton";
import { Metin as Text } from "@/components/Metin";
import { useUyari } from "@/components/Uyari";
import { useAuth } from "@/lib/auth";
import {
  useHane,
  useHaneAd,
  useHaneKatil,
  useHaneKod,
  useHaneOlustur,
  useHaneSil,
  useHaneUyeCikar,
  useHaneUyeRol,
} from "@/lib/queries";
import { useMe } from "@/lib/queries";
import { golge, R, SP, T, useRenkler } from "@/lib/theme";
import type { HaneRol } from "@/lib/types";
import { hataMesaji as hataMetni } from "@/lib/hata";
import { _t, _tn } from "@/lib/dil";

const ROL_ETIKET = (): Record<HaneRol, string> => ({
  owner: _t("Kurucu"),
  editor: _t("Düzenleyici"),
  viewer: _t("Görüntüleyici"),
});
const ROL_SIRA: HaneRol[] = ["viewer", "editor"];

function hataMesaji(e: unknown): string {
  return hataMetni(e, undefined, { ekran: "hane" });
}

export default function HaneEkrani() {
  const renk = useRenkler();
  const { session } = useAuth();
  const hane = useHane();
  const me = useMe();

  const uyeAdi =
    (session?.user?.user_metadata?.ad as string | undefined)?.trim() ||
    session?.user?.email?.split("@")[0] ||
    _t("Üye");
  const pro = me.data?.plan === "pro";

  if (hane.isLoading) return <YuklemeHalkasi yukseklik={300} />;

  return (
    <ScrollView style={{ backgroundColor: renk.bg }} contentContainerStyle={s.icerik}>
      {hane.data ? (
        <Hanede hane={hane.data} uyeAdi={uyeAdi} />
      ) : (
        <Hanesiz pro={pro} uyeAdi={uyeAdi} />
      )}
    </ScrollView>
  );
}

/* ---------------- hanede değil ---------------- */

function Hanesiz({ pro, uyeAdi }: { pro: boolean; uyeAdi: string }) {
  const renk = useRenkler();
  const uyari = useUyari();
  const router = useRouter();
  const [ad, setAd] = useState("");
  const [kod, setKod] = useState("");
  const olustur = useHaneOlustur();
  const katil = useHaneKatil();

  return (
    <>
      <Kart>
        <Text style={[T.heading, { color: renk.text }]}>{_t("Hane Oluştur")}</Text>
        <Text style={{ color: renk.textMuted, fontSize: 13, marginTop: 4, marginBottom: SP.md }}>
          {_t("Aile üyeleri bir kodla katılır; harcamalar tek yerde birleşir.")}
        </Text>
        {pro ? (
          <>
            <Alan
              etiket={_t("Hane adı")}
              value={ad}
              onChangeText={setAd}
              placeholder={_t("ör. Evimiz")}
              maxLength={40}
            />
            <View style={{ height: SP.md }} />
            <Buton
              yazi={_t("Oluştur")}
              yukleniyor={olustur.isPending}
              onPress={() =>
                ad.trim() &&
                olustur.mutate(
                  { ad: ad.trim(), uyeAdi },
                  { onError: (e) => uyari(_t("Oluşturulamadı"), hataMesaji(e)) },
                )
              }
            />
          </>
        ) : (
          <>
            <View style={[s.proKutu, { backgroundColor: renk.aksanSoft }]}>
              <Ionicons name="lock-closed" size={16} color={renk.aksan} />
              <Text style={{ color: renk.aksan, fontSize: 13, flex: 1, fontWeight: "600" }}>
                {_t("Hane oluşturmak Pro üyelik gerektirir. Bir haneye katılmak ücretsiz.")}
              </Text>
            </View>
            <View style={{ height: SP.sm }} />
            <Buton yazi={_t("Pro'ya Geç")} onPress={() => router.push({ pathname: "/uyelik", params: { neden: "hane" } })} />
          </>
        )}
      </Kart>

      <Kart>
        <Text style={[T.heading, { color: renk.text }]}>{_t("Bir Haneye Katıl")}</Text>
        <Text style={{ color: renk.textMuted, fontSize: 13, marginTop: 4, marginBottom: SP.md }}>
          {_t("Hane kurucusundan aldığın 6 haneli kodu gir.")}
        </Text>
        <Alan
          etiket={_t("Katılım kodu")}
          value={kod}
          onChangeText={(v) => setKod(v.toUpperCase())}
          placeholder="ABC234"
          autoCapitalize="characters"
          maxLength={8}
        />
        <View style={{ height: SP.md }} />
        <Buton
          yazi={_t("Katıl")}
          varyant="ikincil"
          yukleniyor={katil.isPending}
          onPress={() =>
            kod.trim().length >= 4 &&
            katil.mutate(
              { kod: kod.trim(), uyeAdi },
              { onError: (e) => uyari(_t("Katılınamadı"), hataMesaji(e)) },
            )
          }
        />
      </Kart>
    </>
  );
}

/* ---------------- hanede ---------------- */

function Hanede({
  hane,
  uyeAdi: _uyeAdi,
}: {
  hane: NonNullable<ReturnType<typeof useHane>["data"]>;
  uyeAdi: string;
}) {
  const renk = useRenkler();
  const uyari = useUyari();
  const adM = useHaneAd();
  const kodM = useHaneKod();
  const rolM = useHaneUyeRol();
  const cikarM = useHaneUyeCikar();
  const silM = useHaneSil();
  const [adDuzenle, setAdDuzenle] = useState(false);
  const [yeniAd, setYeniAd] = useState(hane.ad);

  const kodKopyala = async () => {
    await Clipboard.setStringAsync(hane.kod);
    uyari(_t("Kopyalandı"), _t("Katılım kodu: {0}", hane.kod));
  };

  const ayril = () => {
    const ben = hane.uyeler.find((u) => u.ben);
    uyari(_t("Haneden Ayrıl"), _t("Kendi harcamaların artık paylaşılmayacak."), [
      { yazi: _t("Vazgeç"), stil: "vazgec" },
      {
        yazi: _t("Ayrıl"),
        stil: "tehlike",
        onPress: () => ben && cikarM.mutate(ben.user_id, { onError: (e) => uyari(_t("Hata"), hataMesaji(e)) }),
      },
    ]);
  };

  const sil = () =>
    uyari(_t("Haneyi Sil"), _t("Hane silinecek, üyeler çıkarılacak. Kayıtlar silinmez."), [
      { yazi: _t("Vazgeç"), stil: "vazgec" },
      { yazi: _t("Sil"), stil: "tehlike", onPress: () => silM.mutate(undefined, { onError: (e) => uyari(_t("Hata"), hataMesaji(e)) }) },
    ]);

  return (
    <>
      <Kart>
        {adDuzenle && hane.owner ? (
          <>
            <Alan etiket={_t("Hane adı")} value={yeniAd} onChangeText={setYeniAd} maxLength={40} />
            <View style={{ height: SP.sm }} />
            <View style={{ flexDirection: "row", gap: SP.sm }}>
              <View style={{ flex: 1 }}>
                <Buton
                  yazi={_t("Kaydet")}
                  yukleniyor={adM.isPending}
                  onPress={() =>
                    adM.mutate(yeniAd.trim(), { onSuccess: () => setAdDuzenle(false) })
                  }
                />
              </View>
              <Buton yazi={_t("Vazgeç")} varyant="hayalet" onPress={() => setAdDuzenle(false)} />
            </View>
          </>
        ) : (
          <Pressable
            onPress={() => hane.owner && setAdDuzenle(true)}
            style={{ flexDirection: "row", alignItems: "center", gap: SP.sm }}
          >
            <Ionicons name="people" size={22} color={renk.aksan} />
            <Text style={[T.title, { color: renk.text, flex: 1 }]}>{hane.ad}</Text>
            {hane.owner && <Ionicons name="pencil" size={16} color={renk.textFaint} />}
          </Pressable>
        )}
        <Text style={{ color: renk.textMuted, fontSize: 13, marginTop: 4 }}>
          {_tn(hane.uyeler.length, "{0} kişi · ortak harcama görünümü")}
        </Text>
      </Kart>

      <Kart>
        <Text style={[T.label, { color: renk.textMuted }]}>{_t("Katılım kodu")}</Text>
        <View style={s.kodSatir}>
          <Text style={[s.kod, { color: renk.text }]}>{hane.kod}</Text>
          <Pressable onPress={kodKopyala} style={[s.kodBtn, { backgroundColor: renk.aksan }]}>
            <Ionicons name="copy-outline" size={16} color={renk.aksanUstu} />
            <Text style={{ color: renk.aksanUstu, fontWeight: "700", fontSize: 13 }}>{_t("Kopyala")}</Text>
          </Pressable>
        </View>
        {hane.owner && (
          <Pressable
            onPress={() =>
              uyari(_t("Kodu Yenile"), _t("Eski kod geçersiz olur."), [
                { yazi: _t("Vazgeç"), stil: "vazgec" },
                { yazi: _t("Yenile"), onPress: () => kodM.mutate(undefined) },
              ])
            }
            disabled={kodM.isPending}
            style={{ marginTop: SP.sm, flexDirection: "row", alignItems: "center", gap: 6 }}
          >
            <Text style={{ color: renk.aksan, fontSize: 13, fontWeight: "600" }}>{_t("Kodu yenile")}</Text>
            {kodM.isPending && <ActivityIndicator size={13} color={renk.aksan} />}
          </Pressable>
        )}
      </Kart>

      <View style={{ gap: SP.sm }}>
        <Text style={[T.overline, { color: renk.textFaint, marginLeft: SP.xs }]}>{_t("ÜYELER")}</Text>
        {hane.uyeler.map((u) => (
          <View key={u.user_id} style={[s.uye, { backgroundColor: renk.card }, golge(1)]}>
            <View style={[s.uyeDaire, { backgroundColor: renk.aksanSoft }]}>
              <Ionicons name="person" size={16} color={renk.aksan} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: renk.text, fontWeight: "600", fontSize: 14.5 }}>
                {u.ad}
                {u.ben ? _t("  (sen)") : ""}
              </Text>
              <Text style={{ color: renk.textFaint, fontSize: 12 }}>{ROL_ETIKET()[u.rol]}</Text>
            </View>
            {hane.owner && !u.ben && (
              <View style={{ flexDirection: "row", gap: SP.sm, alignItems: "center" }}>
                <Pressable
                  onPress={() => {
                    const sonraki = ROL_SIRA[(ROL_SIRA.indexOf(u.rol as HaneRol) + 1) % ROL_SIRA.length];
                    rolM.mutate({ uid: u.user_id, rol: sonraki });
                  }}
                  disabled={rolM.isPending}
                  hitSlop={8}
                >
                  {rolM.isPending && rolM.variables?.uid === u.user_id ? (
                    <ActivityIndicator size={18} color={renk.textMuted} />
                  ) : (
                    <Ionicons name="swap-horizontal" size={18} color={renk.textMuted} />
                  )}
                </Pressable>
                <Pressable
                  onPress={() =>
                    uyari(_t("Üyeyi Çıkar"), _t("{0} haneden çıkarılsın mı?", u.ad), [
                      { yazi: _t("Vazgeç"), stil: "vazgec" },
                      { yazi: _t("Çıkar"), stil: "tehlike", onPress: () => cikarM.mutate(u.user_id) },
                    ])
                  }
                  disabled={cikarM.isPending}
                  hitSlop={8}
                >
                  {cikarM.isPending && cikarM.variables === u.user_id ? (
                    <ActivityIndicator size={19} color={renk.danger} />
                  ) : (
                    <Ionicons name="close-circle-outline" size={19} color={renk.danger} />
                  )}
                </Pressable>
              </View>
            )}
          </View>
        ))}
      </View>

      <View style={{ marginTop: SP.md }}>
        {hane.owner ? (
          <Buton yazi={_t("Haneyi Sil")} varyant="hayalet" onPress={sil} yukleniyor={silM.isPending} />
        ) : (
          <Buton yazi={_t("Haneden Ayrıl")} varyant="hayalet" onPress={ayril} yukleniyor={cikarM.isPending} />
        )}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  icerik: { padding: SP.lg, gap: SP.md, paddingBottom: 60 },
  proKutu: { flexDirection: "row", alignItems: "center", gap: SP.sm, padding: SP.md, borderRadius: R.md },
  kodSatir: { flexDirection: "row", alignItems: "center", gap: SP.md, marginTop: 6 },
  kod: { flex: 1, fontSize: 26, fontWeight: "800", letterSpacing: 4 },
  kodBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: R.pill,
  },
  uye: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: 12, borderRadius: R.md },
  uyeDaire: { width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
