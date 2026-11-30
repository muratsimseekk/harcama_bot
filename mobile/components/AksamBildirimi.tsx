import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/lib/auth";
import { aksamBildirimleriniKur, aksamBildirimleriniSil } from "@/lib/aksamBildirimi";

/**
 * Akşam 21:00 bildirimlerini güncel tutar (bkz lib/aksamBildirimi): oturum açılınca, uygulama öne
 * gelince / arka plana geçince ve bir kayıt eklenip silindikten kısa süre sonra yeniden kurar.
 * Dil ya da para birimi değişince DilKabi ağacı yeniden kurduğu için metinler de yenilenir.
 */
export function AksamBildirimi() {
  const { session } = useAuth();
  const qc = useQueryClient();
  const uid = session?.user?.id;

  useEffect(() => {
    if (!uid) {
      void aksamBildirimleriniSil();
      return;
    }
    void aksamBildirimleriniKur();
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active" || s === "background") void aksamBildirimleriniKur();
    });
    let zaman: ReturnType<typeof setTimeout> | undefined;
    const mut = qc.getMutationCache().subscribe((e) => {
      if (e.type !== "updated" || e.mutation.state.status !== "success") return;
      clearTimeout(zaman);
      zaman = setTimeout(() => void aksamBildirimleriniKur(), 2000);
    });
    return () => {
      app.remove();
      mut();
      clearTimeout(zaman);
    };
  }, [uid, qc]);

  return null;
}
