"""Ses yardımcıları: mp3 → numpy, sessizlik kırpma, wav yazma."""
from __future__ import annotations

import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from scipy.io import wavfile

SR = 48000
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def oku(yol: Path, kanal: int = 1) -> np.ndarray:
    """Herhangi bir ses dosyası → float32, SR örnekleme, (n,) ya da (n, kanal)."""
    r = subprocess.run(
        [FFMPEG, "-v", "error", "-i", str(yol), "-f", "f32le", "-ac", str(kanal), "-ar", str(SR), "-"],
        capture_output=True, check=True,
    )
    x = np.frombuffer(r.stdout, dtype=np.float32).copy()
    return x if kanal == 1 else x.reshape(-1, kanal)


def kirp(x: np.ndarray, esik_db: float = -42.0, pay: float = 0.03) -> np.ndarray:
    """Baştaki ve sondaki sessizliği atar (pay sn kadar nefes bırakır)."""
    return kirp_ofsetli(x, esik_db, pay)[0]


def kirp_ofsetli(x: np.ndarray, esik_db: float = -42.0, pay: float = 0.03) -> tuple[np.ndarray, float]:
    """kirp() + kırpılan baş kısmın süresi (sn)."""
    pencere = int(0.01 * SR)
    n = len(x) // pencere
    rms = np.sqrt(np.mean(x[: n * pencere].reshape(n, pencere) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms)
    dolu = np.where(db > esik_db)[0]
    if len(dolu) == 0:
        return x, 0.0
    bas = max(0, dolu[0] * pencere - int(pay * SR))
    son = min(len(x), (dolu[-1] + 1) * pencere + int(pay * SR))
    return x[bas:son], bas / SR


def yaz(yol: Path, x: np.ndarray) -> None:
    wavfile.write(str(yol), SR, np.clip(x, -1, 1).astype(np.float32))


def kenar_temizle(x: np.ndarray) -> np.ndarray:
    """Gemini TTS çıktısının başında/sonunda kalan kısa parazitleri (tık, cızırtı) siler.

    Parazit: kenardaki ≤0,25 sn'lik parça, konuşmadan ≥0,15 sn çok sessiz (< -60 dB) aralıkla ayrılmış ve
    gürültü karakterli (sıfır geçiş oranı yüksek) ya da çok kısa (≤30 ms, tık). Konuşma kelimelerine dokunmaz.
    Ardından 8 ms giriş/çıkış yumuşatması (kesik uçlarda tık olmasın).
    """
    x = x.copy()
    w = int(0.01 * SR)
    n = len(x) // w
    db = 20 * np.log10(np.sqrt(np.mean(x[: n * w].reshape(n, w) ** 2, axis=1)) + 1e-12)
    cok_sessiz = db < -60
    for yon in (1, -1):
        sira = range(n) if yon == 1 else range(n - 1, -1, -1)
        sira = list(sira)
        i = 0
        while i < len(sira) and cok_sessiz[sira[i]]:
            i += 1
        j = i
        while j < len(sira) and j - i <= 25:
            # parçanın sonu: ardından ≥15 pencere çok sessiz
            if all(cok_sessiz[sira[k]] for k in range(j, min(len(sira), j + 15))) and j > i:
                break
            j += 1
        if j - i > 25 or j >= len(sira):
            continue
        parca = np.concatenate([x[sira[k] * w : (sira[k] + 1) * w] for k in sorted(range(i, j), key=lambda k: sira[k])])
        zc = np.mean(np.abs(np.diff(np.sign(parca)))) / 2
        if zc > 0.08 or j - i <= 3:
            for k in range(0, j):
                x[sira[k] * w : (sira[k] + 1) * w] = 0
            if yon == -1:
                x[n * w :] = 0  # son pencereye sığmayan artık örnekler
    f = int(0.008 * SR)
    x[:f] *= np.linspace(0, 1, f)
    x[-f:] *= np.linspace(1, 0, f)
    return x
