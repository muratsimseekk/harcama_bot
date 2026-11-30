import { Composition } from "remotion";
import { PLAY_TOPLAM, PlayTanitim } from "./play/PlayTanitim";
import { Tanitim, TOPLAM_KARE } from "./Tanitim";
import { fontlariYukle } from "./tema";

fontlariYukle();

export const Root: React.FC = () => (
  <>
    <Composition
      id="Tanitim"
      component={Tanitim}
      durationInFrames={TOPLAM_KARE}
      fps={30}
      width={1080}
      height={1920}
      // Ses: seslendirme + müzik + efekt karışımı (ses/karistir.py → public/ses.wav). null = sessiz.
      defaultProps={{ ses: "ses.wav" as string | null }}
    />
    {/* Google Play tanıtım videosu (yatay). Girdiler: ses/play_ses.py + ses/play_hazirla.py → public/play/ */}
    <Composition
      id="PlayTanitim"
      component={PlayTanitim}
      durationInFrames={PLAY_TOPLAM}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ muzik: "play/muzik.wav" as string | null }}
    />
  </>
);
