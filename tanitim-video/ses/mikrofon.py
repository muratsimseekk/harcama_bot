"""Uygulamanın sesli kaydına "konuşan kullanıcı" sesleri (tarayıcının sanal mikrofonu için).

Gemini TTS ile üretir, 48 kHz mono 16-bit WAV yapar, başa 0,6 sn / sona 1,5 sn sessizlik ekler.
Chromium bu dosyayı --use-file-for-fake-audio-capture ile mikrofon gibi çalar.
Çalıştır:  python tanitim-video/ses/mikrofon.py [--ses Aoede]
Çıktı:     tanitim-video/ses/mikrofon/<ad>.wav  (+ Whisper ile okunuş kontrolü)
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

BURASI = Path(__file__).resolve().parent
sys.path.insert(0, str(BURASI))
import seslendirme as S  # noqa: E402
from zamanla import whisper  # noqa: E402
from ortak import kenar_temizle  # noqa: E402

CIKTI = BURASI / "mikrofon"
CUMLELER = {
    "market_benzin": "Dün markete sekiz yüz elli lira, pazartesi de benzine bin beş yüz lira verdim.",
    "altin": "Bugün bir çeyrek altın aldım, on bin liradan.",
    "kedi": "Kedime mama aldım, dokuz yüz lira.",
}
TON = """# AUDIO PROFILE: Native Turkish woman, early thirties, everyday speaker (NOT a voice-over artist).
## THE SCENE: She is holding her phone and quickly telling an expense-tracking app what she spent, casually.
### DIRECTOR'S NOTES
Style: relaxed, natural, slightly fast everyday speech, like a voice note to a friend. Clear diction.
Language: Turkish, Istanbul accent.
#### TRANSCRIPT
"""

if __name__ == "__main__":
    arg = sys.argv
    ses = arg[arg.index("--ses") + 1] if "--ses" in arg else "Aoede"
    CIKTI.mkdir(exist_ok=True)
    for ad, metin in CUMLELER.items():
        ham = CIKTI / f"_{ad}_ham.wav"
        if not ham.exists():
            print(f"  {ad}: okutuluyor…", flush=True)
            S.gemini_oku(metin, ses, TON, ham)
        oran, x = wavfile.read(str(ham))
        x = x.astype(np.float32) / 32768
        if x.ndim > 1:
            x = x.mean(axis=1)
        if oran != 48000:
            x = resample_poly(x, 48000, oran)
        x = kenar_temizle(x)  # Gemini'nin baştaki tık ve sondaki cızırtısı (normalleştirmeden önce)
        x = x / (np.abs(x).max() + 1e-9) * 0.7
        x = np.concatenate([np.zeros(int(0.6 * 48000)), x, np.zeros(int(1.5 * 48000))])
        hedef = CIKTI / f"{ad}.wav"
        wavfile.write(str(hedef), 48000, (x * 32767).astype(np.int16))
        print(f"  {ad}: {len(x) / 48000:.1f} sn  Whisper: {whisper(hedef).get('text', '').strip()}")
