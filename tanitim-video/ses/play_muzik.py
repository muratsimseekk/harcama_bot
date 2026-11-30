"""Play videosu için döngüye uygun, efektsiz müzik: ses/play_muzik.wav (16 sn = 8 ölçü, 120 BPM).

karistir.py'deki müzik eski tanıtım videosunun sahnelerine göre tik/vuuş/çarpma efektleri ve bir bitiş içerir;
burada yalnız ritim + bas + arpej + pad var. Sonda taşan kuyruk (pad, yankı, reverb) başa sarılır, böylece
dosya arka arkaya çalınınca ek yeri duyulmaz. Remotion tarafı dosyayı video boyunca tekrarlar.

Çalıştır: python tanitim-video/ses/play_muzik.py
"""
from __future__ import annotations

import numpy as np
from karistir import AKOR, OLCU, VURUS, bas_nota, clap, ekle, hat, kick, pad, pluck, reverb_ir
from ortak import SR, yaz
from scipy.signal import fftconvolve

from pathlib import Path

OLCU_SAYISI = 8
L = int(round(OLCU_SAYISI * OLCU * SR))  # döngü uzunluğu (örnek)
KUYRUK = int(4 * SR)


def dongu() -> np.ndarray:
    n = L + KUYRUK
    davul, bas, melodi, zemin = (np.zeros((n, 2)) for _ in range(4))
    kickler = []
    for olcu in range(OLCU_SAYISI):
        t = olcu * OLCU
        kok, notalar = AKOR[olcu % 4]
        for v in range(4):
            tv = t + v * VURUS
            ekle(davul, kick(1.0 if v in (0, 2) else 0.8), tv, 0.9)
            kickler.append(tv)
            if v in (1, 3):
                ekle(davul, clap(), tv, 0.5)
            ekle(davul, hat(), tv, 0.22, pan=-0.3)
            ekle(davul, hat(acik=True), tv + VURUS / 2, 0.18, pan=0.3)
            ekle(bas, bas_nota(kok, VURUS / 2 * 0.9), tv + VURUS / 2, 0.55)
            if v == 3:
                ekle(bas, bas_nota(kok + 12, VURUS / 4), tv + VURUS * 0.75, 0.3)
            dizi = notalar + [notalar[0] + 12]
            desen = [0, 2, 1, 3] if v % 2 == 0 else [2, 1, 3, 2]
            for k, d in enumerate(desen):
                ekle(melodi, pluck(dizi[d]), tv + k * VURUS / 4, 0.14, pan=(-0.4 if k % 2 else 0.4))
        ekle(zemin, pad(notalar, OLCU + 0.4), t, 0.5)

    # sidechain pompası (kick'ler döngü içinde; sınırı aşan eğri de başa sarılacak kuyruğa düşer)
    pompa = np.ones(n)
    tt = np.arange(int(0.3 * SR)) / SR
    egri = 1 - 0.5 * np.exp(-tt / 0.09)
    for k in kickler:
        i = int(k * SR)
        m = min(len(egri), n - i)
        pompa[i : i + m] = np.minimum(pompa[i : i + m], egri[:m])
    bas *= pompa[:, None]
    zemin *= pompa[:, None]

    gec = int(VURUS * 0.75 * SR)
    yanki = np.zeros_like(melodi)
    yanki[gec:, 1] += melodi[:-gec, 0] * 0.35
    yanki[gec:, 0] += melodi[:-gec, 1] * 0.35
    melodi = melodi + yanki
    ir = reverb_ir()
    gonder = melodi * 0.35 + zemin * 0.25 + davul * 0.08
    rev = np.stack([fftconvolve(gonder[:, c], ir[:, c])[:n] for c in range(2)], axis=1)
    tum = davul + bas + melodi + zemin + rev * 0.9

    # kuyruğu başa sar → kesintisiz döngü
    out = tum[:L].copy()
    out[:KUYRUK] += tum[L:]
    return out / (np.max(np.abs(out)) + 1e-9) * 0.9


if __name__ == "__main__":
    hedef = Path(__file__).resolve().parent / "play_muzik.wav"
    yaz(hedef, dongu())
    print(f"{hedef} ({L / SR:.2f} sn döngü)")
