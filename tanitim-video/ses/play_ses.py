"""Google Play tanıtım videosu (16:9) seslendirmesi — Gemini TTS "Kore".

Her satır ayrı dosya: ses/play/NN.wav (sessizlikleri kırpılmış). Süreler src/play/sesler.json'a yazılır;
Remotion sahne sürelerini bundan hesaplar.
Çalıştır:  python tanitim-video/ses/play_ses.py [--yeniden 3,6]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

BURASI = Path(__file__).resolve().parent
sys.path.insert(0, str(BURASI))
import seslendirme as S  # noqa: E402
from ortak import SR, kenar_temizle, kirp, oku, yaz  # noqa: E402
from zamanla import whisper  # noqa: E402

KOK = BURASI.parent
CIKTI = BURASI / "play"
JSON = KOK / "src" / "play" / "sesler.json"

# (ad, metin, ton)
SATIRLAR = [
    ("kanca", "Ay sonu geldi… peki paran nereye gitti?", S.TON_KANCA),
    ("soyle", "Para İzi'nde harcamanı söylemen yeterli.", S.TON_GENEL),
    ("anlar", "Tutarı, kategoriyi, hatta dün ya da pazartesiyi bile anlar.", S.TON_GENEL),
    ("altin", "Yatırımların da burada. Çeyrek altını söyle, hedefin tamamlansın.", S.TON_GENEL),
    ("yeni_kat", "Uygun kategori yoksa, yenisini kendisi önerir.", S.TON_GENEL),
    ("ana", "Bütün tablon, tek ekranda.", S.TON_GENEL),
    ("doviz", "Şubatta on bin lira, iki yüz yirmi dokuz dolardı. Kasımda aynı on bin lira, yüz doksan dokuz dolar. "
              "Paranın gerçek değerini gör.", S.TON_GENEL),
    ("limit", "Harcamana limit koy, birikimine hedef belirle. Sınıra yaklaşınca haber verir.", S.TON_GENEL),
    ("hane", "Eşinle ortak bütçe tut, tek dokunuşla Excel ya da PDF dökümünü al.", S.TON_GENEL),
    ("kategori", "Kategorilerini dilediğin gibi düzenle.", S.TON_GENEL),
    ("kapanis", "Para İzi. Söyle, kaydet, gör. Google Play'de ücretsiz.", S.TON_GENEL),
]

if __name__ == "__main__":
    yeniden = set()
    if "--yeniden" in sys.argv:
        yeniden = {int(i) for i in sys.argv[sys.argv.index("--yeniden") + 1].split(",")}
    CIKTI.mkdir(exist_ok=True)
    JSON.parent.mkdir(exist_ok=True)
    kayit = []
    for i, (ad, metin, ton) in enumerate(SATIRLAR):
        ham = CIKTI / f"_{i:02d}_ham.wav"
        if i in yeniden or not ham.exists():
            print(f"  {i:02d} {ad}: okutuluyor…", flush=True)
            S.gemini_oku(metin, "Kore", ton, ham)
        x = kirp(kenar_temizle(oku(ham)))
        hedef = CIKTI / f"{i:02d}.wav"
        yaz(hedef, x)
        sure = round(len(x) / SR, 3)
        print(f"  {i:02d} {ad}: {sure:.2f} sn  Whisper: {whisper(hedef).get('text', '').strip()}")
        kayit.append({"ad": ad, "dosya": f"play/{i:02d}.wav", "sure": sure, "metin": metin})
    JSON.write_text(json.dumps(kayit, ensure_ascii=False, indent=1), encoding="utf-8")
    print("yazıldı:", JSON)
