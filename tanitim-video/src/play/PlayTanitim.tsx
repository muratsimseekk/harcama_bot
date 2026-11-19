/**
 * Google Play tanıtım videosu — 1920×1080, gerçek ekran kayıtlarıyla.
 *
 * Sahneler aşağıdaki SAHNELER dizisinde; her sahne sırayla oynayan "öğe"lerden oluşur (ekran kaydından bir
 * parça ya da görsel). Klip zamanları kayıttaki işaretlere göre verilir (klipler.json, ses/play_hazirla.py yazar),
 * böylece yeniden çekimde sayılar elle değişmez. Sesler (seslendirme + kullanıcının "konuşması" + müzik) en üst
 * düzeyde, hesaplanan genel karelere yerleşir; müzik konuşma sırasında kısılır.
 */
import { fade } from "@remotion/transitions/fade";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { Fragment, type ReactNode } from "react";
import {
  AbsoluteFill,
  Audio,
  Freeze,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Giris, Ikon, R, SANS, SERIF, Simge, useYay } from "../tema";
import veri from "./klipler.json";

const FPS = 30;
const GECIS = 9; // sahneler arası yumuşak geçiş (kare)
const W = 444; // telefon ekranı genişliği (px)
const H = Math.round((W * 2532) / 1170);

type KlipAd = keyof typeof veri.klip;
type Zaman = number | [string, number]; // saniye ya da [işaret, kayma]; işaret "bitis" = dosyanın sonu
type Ses = { dosya: string; sure: number; gecikme?: number; uzat?: boolean; kazanc?: number; kirp?: number };
type Oge = { klip?: { ad: KlipAd; bas: Zaman; son: Zaman; hiz?: number }; resim?: string; ses?: Ses[]; enAz?: number };
type Ozel = "kanca" | "doviz" | "aktar" | "kapanis";
type Sahne = { etiket?: string; ikon?: string; baslik?: string; alt?: string; ogeler: Oge[]; ozel?: Ozel; enAz?: number };

const zaman = (ad: KlipAd, z: Zaman): number => {
  const k = veri.klip[ad];
  if (typeof z === "number") return z;
  const [i, kay] = z;
  const t = i === "bitis" ? k.sure : (k.isaret as Record<string, number>)[i];
  if (t === undefined) throw new Error(`${ad}: işaret yok: ${i}`);
  return Math.max(0, Math.min(k.sure - 0.05, t + kay));
};
const V = (i: number, gecikme = 0.15, uzat = true): Ses => ({
  dosya: `play/vo/${String(i).padStart(2, "0")}.wav`,
  sure: (veri.vo as Record<string, number>)[String(i).padStart(2, "0")],
  gecikme,
  uzat,
});
// Mikrofon seslerinin başında ~0,55 sn, sonunda ~1,35 sn sessizlik var (hızlandırılmış hâlde) → kırp
const MIK_BAS = 0.5;
const MIK = (ad: keyof typeof veri.mik, gecikme = 0.1): Ses => ({
  dosya: veri.mik[ad].dosya,
  sure: veri.mik[ad].sure - MIK_BAS - 1.3,
  kirp: MIK_BAS,
  gecikme,
  kazanc: 0.9,
});

// ------------------------------------------------------------------ senaryo
// Kural: her akış son hareketten ~1 sn sonra biter; bekleme/yükleme anları kırpılır.
const SAHNELER: Sahne[] = [
  { ozel: "kanca", ogeler: [{ ses: [V(0, 0.2)], enAz: 1.2 }] },
  {
    etiket: "Sesle kayıt", ikon: "mic", baslik: "Söylemen yeterli",
    alt: "Birden çok harcamayı tek cümlede söyle; tutarı, kategoriyi ve tarihi kendisi çıkarır.",
    ogeler: [
      { klip: { ad: "s1_market_benzin", bas: ["mik_basla", -0.3], son: ["mik_basla", 5.1] }, ses: [MIK("market_benzin", 0.2)] },
      { klip: { ad: "s1_market_benzin", bas: ["mik_dur", 0.4], son: ["mik_dur", 0.9] } },
      { klip: { ad: "s1_market_benzin", bas: ["onay_ekrani", -0.1], son: ["onay_ekrani", 4.0] }, ses: [V(2, 0.15)] },
    ],
  },
  {
    etiket: "Yatırım", ikon: "trending-up", baslik: "Birikimin de kayıtta",
    alt: "Altın, döviz, hisse, kripto… Her yatırım türüne ayrı hedef koy, ne kadar kaldığını gör.",
    ogeler: [
      { klip: { ad: "s2_altin", bas: ["mik_basla", -0.3], son: ["mik_basla", 2.8] }, ses: [MIK("altin", 0.2)] },
      { klip: { ad: "s2_altin", bas: ["mik_dur", 0.4], son: ["mik_dur", 0.9] } },
      { klip: { ad: "s2_altin", bas: ["onay_ekrani", -0.1], son: ["onayla", 0.2], hiz: 1.5 }, ses: [V(3, 0.1, false)] },
      { klip: { ad: "s2_altin", bas: ["hedefler", 0.9], son: ["hedefler", 3.6], hiz: 1.5 } },
    ],
  },
  {
    etiket: "Akıllı kategori", ikon: "sparkles", baslik: "Kategori yoksa önerir",
    alt: "“Evcil Hayvan olsun mu?” Tek dokunuşla oluşur, sonraki kayıtlarda kendiliğinden seçilir.",
    ogeler: [
      { klip: { ad: "s3_kedi", bas: ["mik_basla", -0.3], son: ["mik_basla", 2.7] }, ses: [MIK("kedi", 0.2)] },
      { klip: { ad: "s3_kedi", bas: ["mik_dur", 0.4], son: ["mik_dur", 0.9] } },
      { klip: { ad: "s3_kedi", bas: ["onay_ekrani", -0.1], son: ["onayla", 0.6], hiz: 2.2 }, ses: [V(4, 0.1, false)] },
    ],
  },
  {
    ozel: "doviz", etiket: "Döviz karşılığı", ikon: "swap-horizontal", baslik: "Paranın gerçek değeri",
    alt: "Her kayıt kendi gününün TCMB kuruyla dolara ya da euroya çevrilir.",
    ogeler: [
      { klip: { ad: "e5_doviz", bas: ["para", -0.1], son: ["dolar", 2.4], hiz: 1.6 }, ses: [V(6, 0.15, false)] },
      { klip: { ad: "e5_doviz", bas: ["sonuc", 3.0], son: ["sonuc", 4.5] } },
    ],
  },
  {
    etiket: "Bütçe", ikon: "flag", baslik: "Limit koy, hedef belirle",
    alt: "Harcamaya sınır, birikime hedef. Sınıra yaklaşınca uyarır, hedefe ulaşınca kutlar.",
    ogeler: [
      { klip: { ad: "e6_butce", bas: ["hedefler", 0.2], son: ["son", -0.3], hiz: 3.8 }, ses: [V(7, 0.1)] },
    ],
  },
  {
    etiket: "Bildirimler", ikon: "notifications", baslik: "Özetin cebinde",
    alt: "Bu ay en çok neye harcadın, geçen hafta nasıl geçti — limit uyarılarıyla birlikte.",
    ogeler: [{ klip: { ad: "e7_bildirim", bas: ["zil", 0], son: ["son", -0.5], hiz: 4.2 }, enAz: 3.3 }],
  },
  {
    ozel: "aktar", etiket: "Paylaşım ve döküm", ikon: "people", baslik: "Ailecek ortak bütçe",
    alt: "Hane kur, birlikte kaydedin. İstediğin dönemi Excel ya da PDF olarak al.",
    ogeler: [
      { klip: { ad: "e8_hane", bas: ["hane", -0.1], son: ["hane", 3.2], hiz: 1.6 }, ses: [V(8, 0.1, false)] },
      { klip: { ad: "e9_aktar", bas: ["aktar", -0.3], son: ["aktar", 1.4] }, enAz: 2.6 },
    ],
  },
  {
    etiket: "Kategoriler", ikon: "pricetags", baslik: "Kategoriler senin",
    alt: "Ekle, yeniden adlandır, sil. Anahtar kelimelerle kayıtlar doğru kategoriye düşer.",
    ogeler: [
      { klip: { ad: "e11a_ekle", bas: ["ekle", 0], son: ["son", -0.8], hiz: 4.0 }, ses: [V(9, 0.1, false)] },
      { klip: { ad: "e11b_duzenle", bas: ["duzenle", 0], son: ["son", -0.9], hiz: 3.5 } },
      { klip: { ad: "e11c_sil", bas: ["sil", -0.3], son: ["sil", 2.6], hiz: 2.4 } },
    ],
  },
  { ozel: "kapanis", ogeler: [{ ses: [V(10, 0.3)], enAz: 1.6 }] },
];

// ------------------------------------------------------------------ zamanlama
const kare = (s: number) => Math.round(s * FPS);
const klipSure = (o: Oge) => {
  if (!o.klip) return 0;
  const { ad, bas, son, hiz = 1 } = o.klip;
  return Math.max(0, zaman(ad, son) - zaman(ad, bas)) / hiz;
};
const ogeSure = (o: Oge) =>
  Math.max(
    klipSure(o),
    o.enAz ?? 0,
    ...(o.ses ?? []).filter((s) => s.uzat !== false).map((s) => (s.gecikme ?? 0) + s.sure + 0.2),
  );

type Plan = { sahne: Sahne; ogeler: { oge: Oge; bas: number; sure: number }[]; sure: number };
const PLAN: Plan[] = SAHNELER.map((sahne) => {
  let t = 0;
  const ogeler = sahne.ogeler.map((oge) => {
    const sure = kare(ogeSure(oge));
    const o = { oge, bas: t, sure };
    t += sure;
    return o;
  });
  // uzatmayan seslerin bitişi + sahne sonu payı
  let son = t;
  for (const o of ogeler)
    for (const s of o.oge.ses ?? []) son = Math.max(son, o.bas + kare((s.gecikme ?? 0) + s.sure + 0.25));
  son = Math.max(son, kare(sahne.enAz ?? 0)) + GECIS;
  ogeler[ogeler.length - 1].sure += son - t;
  return { sahne, ogeler, sure: son };
});
const BASLAR = PLAN.map((_, i) => PLAN.slice(0, i).reduce((t, p) => t + p.sure - GECIS, 0));
export const PLAY_TOPLAM = BASLAR[BASLAR.length - 1] + PLAN[PLAN.length - 1].sure;

const MUZIK_KARE = kare(veri.muzik);

type SesOlay = { dosya: string; bas: number; sure: number; kazanc: number; kirp: number };
const SES_OLAYLARI: SesOlay[] = PLAN.flatMap((p, i) =>
  p.ogeler.flatMap((o) =>
    (o.oge.ses ?? []).map((s) => ({
      dosya: s.dosya,
      bas: BASLAR[i] + o.bas + kare(s.gecikme ?? 0),
      sure: kare(s.sure),
      kazanc: s.kazanc ?? 1,
      kirp: kare(s.kirp ?? 0),
    })),
  ),
);

/** Müzik seviyesi: konuşma varken kısık, yokken açık; geçişler yumuşak. */
const muzikSeviye = (f: number) => {
  const ACIK = 0.2;
  const KISIK = 0.09;
  let yakinlik = 0; // 1 = konuşmanın içinde
  for (const s of SES_OLAYLARI) {
    const once = interpolate(f, [s.bas - 12, s.bas], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const sonra = interpolate(f, [s.bas + s.sure, s.bas + s.sure + 20], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    yakinlik = Math.max(yakinlik, Math.min(once, sonra));
  }
  const bitis = interpolate(f, [PLAY_TOPLAM - 40, PLAY_TOPLAM], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const giris = interpolate(f, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  return (ACIK + (KISIK - ACIK) * yakinlik) * bitis * giris;
};

// ------------------------------------------------------------------ görsel parçalar
const Zemin: React.FC = () => (
  <AbsoluteFill style={{ background: R.krem }}>
    <div
      style={{
        position: "absolute", width: 1000, height: 1000, borderRadius: "50%", right: -60, top: 40,
        background: `radial-gradient(circle, ${R.seftaliAcik} 0%, ${R.krem} 68%)`,
      }}
    />
  </AbsoluteFill>
);

const Telefon: React.FC<{ children: ReactNode }> = ({ children }) => {
  const c = 13;
  return (
    <div
      style={{
        position: "absolute", left: 1185, top: (1080 - H - 2 * c) / 2, width: W + 2 * c, height: H + 2 * c, padding: c,
        background: "#18181A", borderRadius: 64,
        boxShadow: "0 50px 90px rgba(40,20,10,0.30), 0 12px 26px rgba(40,20,10,0.18)",
      }}
    >
      <div style={{ width: W, height: H, borderRadius: 52, overflow: "hidden", position: "relative", background: R.krem }}>
        {children}
      </div>
    </div>
  );
};

const Klip: React.FC<{ o: Oge; sure: number }> = ({ o, sure }) => {
  if (o.resim) return <Img src={staticFile(o.resim)} style={{ width: W, height: H, objectFit: "cover" }} />;
  if (!o.klip) return null;
  const { ad, bas, son, hiz = 1 } = o.klip;
  const src = staticFile(veri.klip[ad].dosya);
  const b = zaman(ad, bas);
  const oynat = Math.min(sure, Math.max(1, kare((zaman(ad, son) - b) / hiz)));
  // klip bittiyse ve öğe sürüyorsa: kaydın akışı sürerse oradan devam, yoksa son karede dur
  const devam = Math.max(0, Math.min(sure - oynat, kare((veri.klip[ad].sure - 0.1 - zaman(ad, son)) / hiz)));
  const sonKare = kare(zaman(ad, son) + (devam * hiz) / FPS);
  // Emülatör (e*) kayıtları 1080×2400 ve üstte ~126 px durum çubuğu var → kırp, ekranı doldur
  const emu = ad.startsWith("e");
  const eg = Math.round((H * 1080) / (2400 - 126));
  const stil = emu
    ? { width: eg, height: Math.round((eg * 2400) / 1080), marginLeft: (W - eg) / 2, marginTop: -Math.round((eg * 126) / 1080) }
    : { width: W, height: H };
  return (
    <>
      <Sequence durationInFrames={oynat + devam} layout="none">
        <OffthreadVideo src={src} startFrom={kare(b)} playbackRate={hiz} muted style={stil} />
      </Sequence>
      {sure > oynat + devam && (
        <Sequence from={oynat + devam} layout="none">
          <Freeze frame={0}>
            <OffthreadVideo src={src} startFrom={Math.max(0, sonKare - 1)} muted style={stil} />
          </Freeze>
        </Sequence>
      )}
    </>
  );
};

const SolMetin: React.FC<{ s: Sahne }> = ({ s }) => (
  <div style={{ position: "absolute", left: 130, top: 0, bottom: 0, width: 900, display: "flex", flexDirection: "column", justifyContent: "center" }}>
    {s.etiket && (
      <Giris gecikme={4} kay={20} olcek0={1}>
        <div
          style={{
            display: "inline-flex", alignItems: "center", gap: 12, padding: "12px 24px", borderRadius: 999,
            background: R.seftali, color: R.turuncuKoyu, fontFamily: SANS, fontWeight: 700, fontSize: 28,
          }}
        >
          {s.ikon && <Ikon ad={s.ikon} boyut={28} renk={R.turuncuKoyu} />}
          {s.etiket}
        </div>
      </Giris>
    )}
    {s.baslik && (
      <Giris gecikme={8} kay={40} olcek0={1}>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 92, lineHeight: 1.05, color: R.yazi, marginTop: 30, letterSpacing: -1.5 }}>
          {s.baslik}
        </div>
      </Giris>
    )}
    {s.alt && (
      <Giris gecikme={16} kay={24} olcek0={1}>
        <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 36, lineHeight: 1.4, color: R.soluk, marginTop: 28, maxWidth: 820 }}>
          {s.alt}
        </div>
      </Giris>
    )}
  </div>
);

/** Döviz sahnesi: Şubat ve Kasım'daki aynı 10.000 ₺'nin dolar karşılığı. */
// Kartlar seslendirmeye göre: "Şubatta…" başta, "Kasımda…" ~%42'de, sonuç ~%72'de
const DovizKarti: React.FC<{ gecikme: number; sure: number }> = ({ gecikme, sure }) => {
  const s = useYay(gecikme + Math.round(sure * 0.72));
  const satir = (ay: string, usd: string, g: number, vurgu = false) => (
    <Giris gecikme={gecikme + g} kay={24} olcek0={0.96}>
      <div
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 30px", borderRadius: 24,
          background: R.beyaz, boxShadow: "0 14px 34px rgba(40,20,10,0.10)", marginTop: 12, width: 760,
          border: vurgu ? `3px solid ${R.turuncu}` : "3px solid transparent",
        }}
      >
        <div style={{ fontFamily: SANS, fontSize: 30, fontWeight: 600, color: R.soluk }}>{ay}</div>
        <div style={{ fontFamily: SANS, fontSize: 34, fontWeight: 700, color: R.yazi }}>
          10.000 ₺ <span style={{ color: R.soluk, fontWeight: 500 }}>=</span>{" "}
          <span style={{ color: vurgu ? R.turuncu : R.yazi }}>{usd}</span>
        </div>
      </div>
    </Giris>
  );
  return (
    <div style={{ position: "absolute", left: 130, top: 720 }}>
      {satir("Şubat 2026", "229 $", 0)}
      {satir("Kasım 2026", "199 $", Math.round(sure * 0.42), true)}
      <div
        style={{
          marginTop: 22, fontFamily: SERIF, fontWeight: 700, fontSize: 54, color: R.kirmizi,
          opacity: s, transform: `translateY(${(1 - s) * 20}px)`,
        }}
      >
        Aynı 10.000 ₺, %13 eridi.
      </div>
    </div>
  );
};

/** Dışa aktarma: gerçek PDF ve Excel çıktıları telefonun yanında belirir. */
const Belgeler: React.FC<{ gecikme: number }> = ({ gecikme }) => {
  const kagit = (src: string, x: number, y: number, don: number, g: number, gen: number) => {
    const s = useYay(gecikme + g, { damping: 14 });
    return (
      <div
        style={{
          position: "absolute", left: x, top: y, width: gen, height: 520, overflow: "hidden", borderRadius: 18,
          background: R.beyaz, boxShadow: "0 30px 60px rgba(40,20,10,0.25)",
          transform: `translateY(${(1 - s) * 140}px) rotate(${don * s}deg)`, opacity: Math.min(1, s * 1.5),
        }}
      >
        <Img src={staticFile(src)} style={{ width: gen, display: "block" }} />
      </div>
    );
  };
  return (
    <>
      {kagit("play/excel.png", 300, 740, -4, 0, 600)}
      {kagit("play/pdf.png", 720, 760, 4, 10, 420)}
    </>
  );
};

const Kanca: React.FC = () => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: o }}>
      <Giris gecikme={2} kay={30} olcek0={0.96}>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 110, color: R.yazi, textAlign: "center", lineHeight: 1.1 }}>
          Ay sonu geldi…
          <br />
          <span style={{ color: R.turuncu }}>paran nereye gitti?</span>
        </div>
      </Giris>
    </AbsoluteFill>
  );
};

const Kapanis: React.FC = () => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
    <Giris gecikme={2} kay={30}>
      <Simge boyut={190} />
    </Giris>
    <Giris gecikme={10} kay={30} olcek0={1}>
      <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 120, color: R.yazi, marginTop: 34 }}>Paraİzi</div>
    </Giris>
    <Giris gecikme={22} kay={20} olcek0={1}>
      <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 44, color: R.soluk, marginTop: 6 }}>
        Söyle, kaydet, <span style={{ color: R.turuncu }}>gör.</span>
      </div>
    </Giris>
    <Giris gecikme={46} kay={20} olcek0={0.9}>
      <div
        style={{
          marginTop: 46, padding: "22px 44px", borderRadius: 999, background: R.yazi, color: R.beyaz,
          fontFamily: SANS, fontWeight: 700, fontSize: 36, display: "flex", alignItems: "center", gap: 16,
        }}
      >
        <Ikon ad="logo-google-playstore" boyut={38} renk={R.beyaz} />
        Google Play'de ücretsiz
      </div>
    </Giris>
  </AbsoluteFill>
);

const SahneGorunum: React.FC<{ p: Plan }> = ({ p }) => {
  const { sahne } = p;
  if (sahne.ozel === "kanca") return <Kanca />;
  if (sahne.ozel === "kapanis") return <Kapanis />;
  const son = p.ogeler[p.ogeler.length - 1];
  return (
    <AbsoluteFill>
      <SolMetin s={sahne} />
      {sahne.ozel === "doviz" && <DovizKarti gecikme={8} sure={kare(veri.vo["06"])} />}
      <Telefon>
        {p.ogeler.map((o, i) => (
          <Sequence key={i} from={o.bas} durationInFrames={o.sure} layout="none">
            <Klip o={o.oge} sure={o.sure} />
          </Sequence>
        ))}
      </Telefon>
      {sahne.ozel === "aktar" && <Belgeler gecikme={son.bas + 28} />}
    </AbsoluteFill>
  );
};

export const PlayTanitim: React.FC<{ muzik: string | null }> = ({ muzik }) => (
  <AbsoluteFill>
    <Zemin />
    <TransitionSeries>
      {PLAN.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: GECIS })} />}
          <TransitionSeries.Sequence durationInFrames={p.sure}>
            <SahneGorunum p={p} />
          </TransitionSeries.Sequence>
        </Fragment>
      ))}
    </TransitionSeries>
    {muzik &&
      // döngü müziği: video bitene kadar arka arkaya (dosyanın sonu başına kesintisiz bağlanır)
      Array.from({ length: Math.ceil(PLAY_TOPLAM / MUZIK_KARE) }, (_, k) => (
        <Sequence key={`m${k}`} from={k * MUZIK_KARE} durationInFrames={MUZIK_KARE} layout="none">
          <Audio src={staticFile(muzik)} volume={(f) => muzikSeviye(f + k * MUZIK_KARE)} />
        </Sequence>
      ))}
    {SES_OLAYLARI.map((s, i) => (
      <Sequence key={i} from={s.bas} durationInFrames={s.sure + 6} layout="none">
        <Audio src={staticFile(s.dosya)} startFrom={s.kirp} volume={s.kazanc} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
