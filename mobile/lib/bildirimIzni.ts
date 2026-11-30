import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { olay } from "./analitik";
import { bildirimDurumu, type BildirimDurumu, izinVeToken } from "./bildirim";
import { aksamBildirimleriniKur } from "./aksamBildirimi";

/**
 * Bildirim izni artık giriş anında değil, değer görüldükten sonra istenir (ilk kayıttan sonra,
 * başlangıç listesinden ya da Ayarlar'dan). Bkz docs/BUYUME-ANALIZI.md §3.2.
 */

/** Kullanıcı "Evet" dediğinde: sistem izni + akşam bildirimlerinin kurulumu. İzin verildi mi döner. */
export async function bildirimAc(yer: string): Promise<boolean> {
  await izinVeToken(true);
  const durum = await bildirimDurumu();
  olay("push_permission_result", { izin: durum === "granted", yer });
  if (durum === "granted") await aksamBildirimleriniKur();
  return durum === "granted";
}

/** Ekran öne gelince tazelenen izin durumu (Ayarlar'dan değiştirilip dönülmüş olabilir). */
export function useBildirimDurumu(): [BildirimDurumu | null, () => void] {
  const [durum, setDurum] = useState<BildirimDurumu | null>(null);
  const yenile = useCallback(() => {
    bildirimDurumu().then(setDurum, () => setDurum("yok"));
  }, []);
  useEffect(() => {
    yenile();
    const sub = AppState.addEventListener("change", (s) => s === "active" && yenile());
    return () => sub.remove();
  }, [yenile]);
  return [durum, yenile];
}
