"""Play tanıtım videosu girdilerini public/play/ altına toplar ve src/play/klipler.json yazar.

Girdiler (çekim klasörü, --kaynak ile verilir):
  <kaynak>/cekim/<ad>.mp4 + <ad>.isaret.txt   (ekran kayıtları, işaret: "saniye<TAB>ad")
  <kaynak>/dokum/pdf.png, excel.png           (gerçek dışa aktarma çıktılarının görüntüsü)
  ses/mikrofon/*.wav                          (kullanıcının "konuştuğu" sesler)
  ses/play/NN.wav                             (seslendirme, play_ses.py)
Çalıştır: python tanitim-video/ses/play_hazirla.py --kaynak <scratchpad>
public/play/ büyük ikili dosyalar içerir; git'e girmez (.gitignore).
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

from ortak import FFMPEG, SR, oku

BURASI = Path(__file__).resolve().parent
KOK = BURASI.parent
HEDEF = KOK / "public" / "play"
FFPROBE = None


def sure(yol: Path) -> float:
    r = subprocess.run([FFMPEG, "-i", str(yol)], capture_output=True, text=True, errors="replace")
    for satir in r.stderr.splitlines():
        if "Duration:" in satir:
            h, m, s = satir.split("Duration:")[1].split(",")[0].strip().split(":")
            return round(int(h) * 3600 + int(m) * 60 + float(s), 3)
    raise RuntimeError(f"süre okunamadı: {yol}")


if __name__ == "__main__":
    kaynak = Path(sys.argv[sys.argv.index("--kaynak") + 1])
    for alt in ("klip", "vo", "mik"):
        (HEDEF / alt).mkdir(parents=True, exist_ok=True)
    klipler = {}
    for mp4 in sorted((kaynak / "cekim").glob("[se]*_*.mp4")):
        ad = mp4.stem
        shutil.copy2(mp4, HEDEF / "klip" / mp4.name)
        isaret = {}
        txt = mp4.with_suffix(".isaret.txt")
        if txt.exists():
            for satir in txt.read_text(encoding="utf-8").splitlines():
                t, _, n = satir.partition("\t")
                isaret.setdefault(n, float(t))
        klipler[ad] = {"dosya": f"play/klip/{mp4.name}", "sure": sure(mp4), "isaret": isaret}
    mik = {}
    for wav in sorted((BURASI / "mikrofon").glob("[!_]*.wav")):
        shutil.copy2(wav, HEDEF / "mik" / wav.name)
        mik[wav.stem] = {"dosya": f"play/mik/{wav.name}", "sure": round(len(oku(wav)) / SR, 3)}
    for wav in sorted((BURASI / "play").glob("[!_]*.wav")):
        shutil.copy2(wav, HEDEF / "vo" / wav.name)
    if (BURASI / "muzik.wav").exists():  # karistir.py'nin ürettiği özgün müzik
        shutil.copy2(BURASI / "muzik.wav", HEDEF / "muzik.wav")
    for png in ("pdf.png", "excel.png"):
        if (kaynak / "dokum" / png).exists():
            shutil.copy2(kaynak / "dokum" / png, HEDEF / png)
    cikti = KOK / "src" / "play" / "klipler.json"
    cikti.write_text(json.dumps({"klip": klipler, "mik": mik}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(klipler)} klip, {len(mik)} mikrofon sesi → {cikti}")
    for ad, k in klipler.items():
        print(f"  {ad:18} {k['sure']:6.1f}s  {k['isaret']}")
