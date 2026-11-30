import { useRouter } from "expo-router";
import { Karsilama } from "@/components/Karsilama";
import { _t } from "@/lib/dil";

/** Ayarlar → Uygulama Tanıtımı: karşılama ekranlarını oturum açıkken yeniden gösterir. */
export default function Tanitim() {
  const router = useRouter();
  return <Karsilama onBitir={() => router.back()} bitirYazi={_t("Uygulamaya Dön")} />;
}
