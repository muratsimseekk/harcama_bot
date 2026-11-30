import "react-native-url-polyfill/auto";
import "@/lib/cryptoPolyfill"; // createClient'tan önce: PKCE için SHA-256 + güvenli rastgele
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { hataMesaji } from "@/lib/hata";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

if (!url || !anon) {
  console.warn("EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY tanımlı değil (.env).");
}

export const supabase = createClient(url, anon, {
  auth: {
    storage: Platform.OS === "web" ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: "pkce", // şifre sıfırlama derin bağlantısı ?code= ile gelir → exchangeCodeForSession
  },
});

// PKCE kodu tek kullanımlık. Android'de OAuth dönüşü hem openAuthSessionAsync'e hem de
// uygulamanın Linking dinleyicisine (_layout) aynı ?code= ile düşüyor — ikisi de takas
// etmeye çalışınca ikincisi "invalid flow state" alıyordu. Aynı kod için tek istek at,
// tüm çağıranlar onun sonucunu paylaşsın.
const takaslar = new Map<string, Promise<{ hata: string | null }>>();

export function koduOturumaCevir(code: string): Promise<{ hata: string | null }> {
  let p = takaslar.get(code);
  if (!p) {
    p = supabase.auth
      .exchangeCodeForSession(code)
      .then(({ error }) => ({ hata: error ? hataMesaji(error) : null }));
    takaslar.set(code, p);
  }
  return p;
}
