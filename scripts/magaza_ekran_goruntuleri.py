"""Play Store telefon ekran görüntüleri (1080×1920, 9:16) — ham emülatör görüntülerinden.

Girdi:  docs/magaza-gorselleri/ham/*.png  (Pixel 6 emülatörü, 1080×2400, test-ekran@ hesabı,
        sysui demo modu: saat 9:41, bildirim yok). Build 11 ile eklenenler (analiz1/2, hedef1/2,
        tekrar) Expo Go'da siyah durum çubuğuyla çekildi → `ham()` eski temiz çubuğu üstüne koyar.
Çıktı:  docs/magaza-gorselleri/ekran-1..8.png  (plan: docs/BUYUME-ANALIZI.md §1.6)

İngilizce:  --dil en → girdi ham-en/ (store-en@ hesabı, scripts/magaza_hesap_en.py; aynı emülatör),
        çıktı docs/magaza-gorselleri/en/ekran-1..8.png. Metinler ve kırpma kutuları METIN / KIRP'te.

Örnek cümle bilerek 2 kayıt: Free planda günde 3 hak var; mağazadaki örnek tek denemede
hakkın hepsini bitirmesin.

Düzen (2026 mağaza kalıbı): üstte kısa sonuç odaklı başlık + tek satır alt metin, altta
cihaz çerçevesi (alttan taşar), bazı karelerde arayüzden kesilip büyütülmüş "yüzen" kart.
Fontlar uygulamanın kendisi: başlık Newsreader, metin Inter; ikonlar Ionicons.

Çalıştır:  python scripts/magaza_ekran_goruntuleri.py [--dil en]
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

KOK = Path(__file__).resolve().parent.parent
HAM_TR = KOK / "docs/magaza-gorselleri/ham"
HAM = HAM_TR
CIKTI = KOK / "docs/magaza-gorselleri"
DIL = "tr"
NM = KOK / "mobile/node_modules"

W, H = 1080, 1920
TURUNCU = (224, 106, 74)
TURUNCU_KOYU = (196, 84, 56)
KREM = (250, 249, 245)
SEFTALI = (246, 230, 220)
YAZI = (31, 30, 29)
SOLUK = (107, 103, 95)
BEYAZ = (255, 255, 255)


def font(aile: str, agirlik: str, boyut: int) -> ImageFont.FreeTypeFont:
    ad = {"serif": "newsreader", "sans": "inter"}[aile]
    dosya = f"{'Newsreader' if aile == 'serif' else 'Inter'}_{agirlik}.ttf"
    return ImageFont.truetype(str(NM / f"@expo-google-fonts/{ad}/{agirlik}/{dosya}"), boyut)


_IKON_FONT = str(NM / "@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf")
_IKON_HARITA = json.loads(
    (NM / "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json").read_text()
)


def ikon(d: ImageDraw.ImageDraw, ad: str, merkez: tuple[int, int], boyut: int, renk) -> None:
    f = ImageFont.truetype(_IKON_FONT, boyut)
    d.text(merkez, chr(_IKON_HARITA[ad]), font=f, fill=renk, anchor="mm")


def zemin(ust, alt) -> Image.Image:
    """Dikey yumuşak degrade."""
    im = Image.new("RGB", (W, H), ust)
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / (H - 1)
        d.line([(0, y), (W, y)], fill=tuple(round(ust[i] + (alt[i] - ust[i]) * t) for i in range(3)))
    return im


def golge_yapistir(tuval: Image.Image, parca: Image.Image, xy, yaricap: int, bulanik=40, koyuluk=70, dy=24):
    """Parçayı yuvarlatılmış köşe + yumuşak gölgeyle yapıştırır."""
    w, h = parca.size
    maske = Image.new("L", (w, h), 0)
    ImageDraw.Draw(maske).rounded_rectangle([0, 0, w - 1, h - 1], yaricap, fill=255)
    pay = bulanik * 3
    g = Image.new("L", (w + 2 * pay, h + 2 * pay), 0)
    ImageDraw.Draw(g).rounded_rectangle([pay, pay, pay + w, pay + h], yaricap, fill=koyuluk)
    g = g.filter(ImageFilter.GaussianBlur(bulanik))
    siyah = Image.new("RGB", g.size, (40, 20, 10))
    tuval.paste(siyah, (xy[0] - pay, xy[1] - pay + dy), g)
    tuval.paste(parca, xy, maske)


def cihaz(tuval: Image.Image, ekran: Image.Image, x: int, y: int, genislik: int) -> None:
    """Çerçeveli telefon; alt kenar tuvalin dışına taşabilir."""
    cer = 22
    ek = ekran.resize((genislik, round(ekran.height * genislik / ekran.width)), Image.LANCZOS)
    govde = Image.new("RGB", (genislik + 2 * cer, ek.height + 2 * cer), (24, 24, 26))
    m = Image.new("L", ek.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, ek.width - 1, ek.height - 1], 62, fill=255)
    govde.paste(ek, (cer, cer), m)
    # ön kamera deliği
    ImageDraw.Draw(govde).ellipse(
        [govde.width // 2 - 13, cer + 22, govde.width // 2 + 13, cer + 48], fill=(14, 14, 16)
    )
    golge_yapistir(tuval, govde, (x, y), 84, bulanik=50, koyuluk=90, dy=30)


STATU_YUKSEKLIK = 128
# Temiz durum çubuğu (9:41, wifi, pil) — eski ham görüntüden; arka planı ekrana göre boyanır
_STATU_KAYNAK = "home"


def _statu_seridi(zemin_renk) -> Image.Image:
    serit = Image.open(HAM_TR / f"{_STATU_KAYNAK}.png").convert("RGB").crop((0, 0, W, STATU_YUKSEKLIK))
    # KREM'den belirgin farklı pikseller = ikon/yazı; geri kalanı ekranın kendi rengi
    fark = Image.eval(
        Image.merge("RGB", [c.point(lambda v, k=k: abs(v - k)) for c, k in zip(serit.split(), KREM, strict=True)]).convert("L"),
        lambda v: 255 if v > 24 else round(v * 255 / 24),
    )
    return Image.composite(serit, Image.new("RGB", serit.size, zemin_renk), fark)


def ham(ad: str) -> Image.Image:
    im = Image.open(HAM / f"{ad}.png").convert("RGB")
    if im.getpixel((540, 60)) == (0, 0, 0):  # Expo Go'nun siyah durum çubuğu
        im.paste(_statu_seridi(im.getpixel((540, STATU_YUKSEKLIK + 6))), (0, 0))
    return im


def kirp(ad: str, kutu) -> Image.Image:
    return ham(ad).crop(kutu)


def baslik(tuval: Image.Image, satirlar: list[str], alt: str, renk=YAZI, alt_renk=SOLUK,
           vurgu: str | None = None, vurgu_renk=TURUNCU, y0: int = 150) -> None:
    """Ortalanmış serif başlık (vurgulanan kelime renkli) + Inter alt metin."""
    d = ImageDraw.Draw(tuval)
    fb = font("serif", "700Bold", 92)
    y = y0
    for satir in satirlar:
        # satırı kelime kelime çiz — vurgu kelimesi farklı renkte
        kelimeler = satir.split(" ")
        bosluk = d.textlength(" ", font=fb)
        toplam = sum(d.textlength(k, font=fb) for k in kelimeler) + bosluk * (len(kelimeler) - 1)
        x = (W - toplam) / 2
        for k in kelimeler:
            r = vurgu_renk if vurgu and k.strip(",.?") == vurgu else renk
            d.text((x, y), k, font=fb, fill=r)
            x += d.textlength(k, font=fb) + bosluk
        y += 104
    fa = font("sans", "500Medium", 38)
    d.multiline_text((W / 2, y + 30), alt, font=fa, fill=alt_renk, anchor="ma", align="center", spacing=14)


def kart(w: int, h: int, renk=BEYAZ) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    k = Image.new("RGB", (w, h), renk)
    return k, ImageDraw.Draw(k)


def statu_temizle(ekran: Image.Image) -> Image.Image:
    """Kayıt sırasında durum çubuğundaki yeşil mikrofon göstergesini sil."""
    e = ekran.copy()
    ImageDraw.Draw(e).rectangle([820, 20, 1060, 110], fill=KREM)
    return e


# ---------------------------------------------------------------- metinler

METIN: dict[str, dict[str, object]] = {
    "tr": {
        "k1_baslik": ["Söyle,", "yapay zeka kaydetsin."],
        "k1_alt": "Harcamanı sesli anlat; tutar, kategori\nve tarih saniyeler içinde hazır.",
        "k1_soyledigin": "Söylediğin",
        "k1_cumle": "“Market 850, dün benzin 1200”",
        "k1_satirlar": [("cart", (232, 93, 140), "Market", "Market · bugün", "850 ₺"),
                        ("car", (80, 110, 170), "Benzin", "Ulaşım · dün", "1.200 ₺")],
        "k1_bulundu": "{0} kayıt bulundu",
        "analiz_baslik": ["Paran nereye gidiyor?", "Tek bakışta."],
        "analiz_alt": "Her kategoride geçen aya göre\nyüzde kaç arttı ya da azaldı.", "analiz_vurgu": "Tek",
        "lh_baslik": ["Limit mi, hedef mi?", "Sen seç."],
        "lh_alt": "Harcamaya üst sınır, birikime hedef.\nHer kategori için ayrı.", "lh_vurgu": "seç",
        "lh_rozet": "HEDEF",
        "onay_baslik": ["Kontrol", "her zaman sende."],
        "onay_alt": "Bulunan tutarı, kategoriyi ve tarihi\ntek dokunuşla düzelt, onayla.", "onay_vurgu": "sende",
        "tekrar_baslik": ["Kira, fatura, maaş", "kendiliğinden."],
        "tekrar_alt": "Her ay aynı gün otomatik eklenir;\nbir daha elle girmezsin.", "tekrar_vurgu": "kendiliğinden.",
        "bildirim_baslik": ["Sınıra yaklaşınca", "haber verir."],
        "bildirim_alt": "Limit uyarıları, günlük ve haftalık\nözetler bildirim olarak gelir.", "bildirim_vurgu": "haber",
        "da_baslik": ["Excel ve PDF", "dökümün hazır."],
        "da_alt": "İstediğin tarih aralığı, tüm kayıtlar\nya da tek kategori. (Pro)", "da_vurgu": "hazır.",
        "da_pencere": "Dışa aktar", "da_aralik": "Tüm kayıtlar · 1 – 30 Kasım",
        "da_secenekler": [("grid-outline", "Excel (.xlsx)", "Tabloda düzenle"),
                          ("document-text-outline", "PDF", "Yazdır, paylaş")],
        "gz_baslik": ["Bankana bağlanmaz.", "Verin sende kalır."],
        "gz_maddeler": [("card-outline", "Kart ya da hesap bilgisi istemez"),
                        ("mic-off-outline", "Sesli kayıtların saklanmaz"),
                        ("trash-outline", "Hesabını tek dokunuşla silebilirsin")],
    },
    "en": {
        "k1_baslik": ["Say it,", "AI logs it."],
        "k1_alt": "Just say what you spent: amount, category\nand date are ready in seconds.",
        "k1_soyledigin": "You said",
        "k1_cumle": "“Groceries 85, gas yesterday 42”",
        "k1_satirlar": [("cart", (232, 93, 140), "Groceries", "Groceries · today", "$85.00"),
                        ("car-sport", (80, 110, 170), "Gas", "Transport · yesterday", "$42.00")],
        "k1_bulundu": "{0} entries found",
        "analiz_baslik": ["Where does", "your money go?"],
        "analiz_alt": "See how much each category went\nup or down vs. last month.", "analiz_vurgu": "money",
        "lh_baslik": ["Limits or goals?", "You choose."],
        "lh_alt": "Cap your spending, set a target for saving.\nSeparately for every category.",
        "lh_vurgu": "choose.",
        "lh_rozet": "GOAL",
        "onay_baslik": ["You're always", "in control."],
        "onay_alt": "Fix the amount, category or date\nwith one tap, then confirm.", "onay_vurgu": "control.",
        "tekrar_baslik": ["Rent, bills, salary", "on autopilot."],
        "tekrar_alt": "Added automatically on the same day\nevery month. No more typing them in.",
        "tekrar_vurgu": "autopilot.",
        "bildirim_baslik": ["A heads-up before", "you overspend."],
        "bildirim_alt": "Limit alerts plus daily and weekly\nsummaries as notifications.", "bildirim_vurgu": "heads-up",
        "da_baslik": ["Excel and PDF", "reports, ready."],
        "da_alt": "Any date range, all entries\nor a single category. (Pro)", "da_vurgu": "ready.",
        "da_pencere": "Export", "da_aralik": "All entries · Nov 1 – 30",
        "da_secenekler": [("grid-outline", "Excel (.xlsx)", "Edit as a spreadsheet"),
                          ("document-text-outline", "PDF", "Print or share")],
        "gz_baslik": ["No bank connection.", "Your data stays yours."],
        "gz_maddeler": [("card-outline", "Never asks for card or account details"),
                        ("mic-off-outline", "Voice recordings are never stored"),
                        ("trash-outline", "Delete your account with one tap")],
    },
}

# Yüzen kartlar için ham görüntüden kırpma kutuları (x0, y0, x1, y1) — dile göre ekran düzeni farklı
KIRP: dict[str, dict[str, tuple[int, int, int, int]]] = {
    "tr": {"analiz_satir": (42, 885, 1038, 1100), "limit": (42, 415, 1038, 617), "hedef": (84, 1618, 996, 1820),
           "tekrar": (42, 938, 1038, 1518), "uyari": (24, 380, 1056, 585), "buton": (42, 717, 1038, 892)},
    "en": {"analiz_satir": (42, 1370, 1038, 1590), "limit": (42, 895, 1038, 1105), "hedef": (84, 1195, 996, 1405),
           "tekrar": (42, 985, 1038, 1575), "uyari": (24, 380, 1056, 590), "buton": (42, 717, 1038, 892)},
}
# "HEDEF"/"GOAL" rozetinin hedef satırındaki x'i (900 px genişliğe ölçeklenmiş kırpımda)
ROZET_X = {"tr": 390, "en": 330}


def m(anahtar: str):
    return METIN[DIL][anahtar]


def kutu(anahtar: str) -> tuple[int, int, int, int]:
    return KIRP[DIL][anahtar]


# ---------------------------------------------------------------- kareler

def kare1() -> Image.Image:
    """Ana kare: sesli kayıt."""
    t = zemin(TURUNCU, TURUNCU_KOYU)
    baslik(t, m("k1_baslik"), m("k1_alt"), renk=BEYAZ, alt_renk=(255, 228, 216))
    cihaz(t, statu_temizle(ham("kayit")), 175, 585, 686)

    # Konuşma balonu — söylenen cümle
    b, d = kart(700, 150)
    ikon(d, "mic", (70, 75), 46, TURUNCU)
    d.text((120, 40), m("k1_soyledigin"), font=font("sans", "600SemiBold", 26), fill=SOLUK)
    d.text((120, 74), m("k1_cumle"),
           font=font("sans", "700Bold", 30), fill=YAZI)
    # Balon, ham görüntüdeki eski Pro hesabın "Sınırsız kayıt hakkı" şeridini de örter
    golge_yapistir(t, b, (40, 748), 34)

    # Bulunan kayıtlar (2 — bkz modül notu)
    satirlar = m("k1_satirlar")
    k, d = kart(760, 120 + 104 * len(satirlar))
    d.text((40, 36), m("k1_bulundu").format(len(satirlar)), font=font("sans", "700Bold", 30), fill=YAZI)
    ikon(d, "checkmark-circle", (712, 54), 40, (46, 160, 90))
    for i, (ik, rk, ad, kat, tutar) in enumerate(satirlar):
        y = 108 + i * 104
        d.rounded_rectangle([40, y, 116, y + 76], 20, fill=tuple(round(c * 0.16 + 255 * 0.84) for c in rk))
        ikon(d, ik, (78, y + 38), 38, rk)
        d.text((140, y + 6), ad, font=font("sans", "700Bold", 32), fill=YAZI)
        d.text((140, y + 46), kat, font=font("sans", "500Medium", 25), fill=SOLUK)
        d.text((720, y + 22), tutar, font=font("sans", "700Bold", 32), fill=YAZI, anchor="ra")
    golge_yapistir(t, k, (280, 1530), 36)
    return t


def kare_analiz() -> Image.Image:
    t = zemin(KREM, SEFTALI)
    baslik(t, m("analiz_baslik"), m("analiz_alt"), vurgu=m("analiz_vurgu"))
    cihaz(t, ham("analiz2"), 175, 640, 686)
    satir = kirp("analiz2", kutu("analiz_satir"))
    satir = satir.resize((900, round(satir.height * 900 / satir.width)), Image.LANCZOS)
    golge_yapistir(t, satir, (90, 1240), 34)
    return t


def kare_limit_hedef() -> Image.Image:
    t = zemin(KREM, SEFTALI)
    baslik(t, m("lh_baslik"), m("lh_alt"), vurgu=m("lh_vurgu"))
    cihaz(t, ham("hedef2"), 175, 640, 686)
    limit = kirp("hedef2", kutu("limit"))
    limit = limit.resize((900, round(limit.height * 900 / limit.width)), Image.LANCZOS)
    golge_yapistir(t, limit, (90, 1130), 34)
    hedef = kirp("hedef1", kutu("hedef")).resize((900, 199), Image.LANCZOS)
    d = ImageDraw.Draw(hedef)
    # Yatırım satırında rozet yok — mağaza görselinde iki türü yan yana göstermek için "HEDEF" rozeti
    x0 = ROZET_X[DIL]
    d.rounded_rectangle([x0, 34, x0 + 122, 82], 24, fill=BEYAZ)
    d.text((x0 + 61, 58), m("lh_rozet"), font=font("sans", "700Bold", 24), fill=TURUNCU, anchor="mm")
    golge_yapistir(t, hedef, (90, 1400), 34)
    return t


def kare_onay() -> Image.Image:
    t = zemin(KREM, SEFTALI)
    baslik(t, m("onay_baslik"), m("onay_alt"), vurgu=m("onay_vurgu"))
    cihaz(t, ham("onay1"), 175, 640, 686)
    return t


def kare_tekrar() -> Image.Image:
    t = zemin(KREM, SEFTALI)
    baslik(t, m("tekrar_baslik"), m("tekrar_alt"), vurgu=m("tekrar_vurgu"))
    cihaz(t, ham("tekrar"), 175, 640, 686)
    satirlar = kirp("tekrar", kutu("tekrar"))
    satirlar = satirlar.resize((880, round(satirlar.height * 880 / satirlar.width)), Image.LANCZOS)
    golge_yapistir(t, satirlar, (100, 1250), 40)
    return t


def kare_bildirim() -> Image.Image:
    t = zemin(KREM, SEFTALI)
    baslik(t, m("bildirim_baslik"), m("bildirim_alt"), vurgu=m("bildirim_vurgu"))
    cihaz(t, ham("bildirim"), 175, 640, 686)
    uyari = kirp("bildirim", kutu("uyari"))
    uyari = uyari.resize((900, round(uyari.height * 900 / uyari.width)), Image.LANCZOS)
    golge_yapistir(t, uyari, (90, 1180), 34)
    return t


def kare_disa_aktar() -> Image.Image:
    t = zemin(KREM, SEFTALI)
    baslik(t, m("da_baslik"), m("da_alt"), vurgu=m("da_vurgu"))
    cihaz(t, ham("analiz1"), 175, 640, 686)
    buton = kirp("analiz1", kutu("buton"))
    buton = buton.resize((900, round(buton.height * 900 / buton.width)), Image.LANCZOS)
    golge_yapistir(t, buton, (90, 1080), 34)
    # Biçim seçimi penceresi — uygulamadaki "Dışa aktar" uyarısının sade çizimi
    k, d = kart(760, 420)
    d.text((48, 40), m("da_pencere"), font=font("serif", "700Bold", 44), fill=YAZI)
    d.text((48, 104), m("da_aralik"), font=font("sans", "500Medium", 28), fill=SOLUK)
    for i, (ik, ad, alt) in enumerate(m("da_secenekler")):
        y = 170 + i * 118
        d.rounded_rectangle([40, y, 720, y + 100], 26, fill=(250, 240, 234))
        ikon(d, ik, (100, y + 50), 40, TURUNCU)
        d.text((150, y + 18), ad, font=font("sans", "700Bold", 32), fill=YAZI)
        d.text((150, y + 58), alt, font=font("sans", "500Medium", 24), fill=SOLUK)
    golge_yapistir(t, k, (260, 1420), 36)
    return t


def kare_gizlilik() -> Image.Image:
    """Güven karesi — cihaz yok, büyük tipografi + üç madde."""
    t = zemin(TURUNCU, TURUNCU_KOYU)
    d = ImageDraw.Draw(t)
    d.ellipse([W / 2 - 110, 400, W / 2 + 110, 620], fill=(255, 236, 228))
    ikon(d, "shield-checkmark", (W // 2, 510), 120, TURUNCU)
    baslik(t, m("gz_baslik"), "", renk=BEYAZ, y0=720)
    maddeler = m("gz_maddeler")
    for i, (ik, yazi) in enumerate(maddeler):
        k, kd = kart(880, 130, (255, 241, 235))
        kd.rounded_rectangle([32, 27, 108, 103], 22, fill=BEYAZ)
        ikon(kd, ik, (70, 65), 40, TURUNCU)
        kd.text((136, 65), yazi, font=font("sans", "600SemiBold", 34), fill=YAZI, anchor="lm")
        golge_yapistir(t, k, (100, 1110 + i * 170), 32, koyuluk=45)
    return t


# Sıra: ilk 3 kare en önemlisi (çoğu kullanıcı 3.'den sonra kaydırmaz) — ses → analiz → limit/hedef
KARELER = [kare1, kare_analiz, kare_limit_hedef, kare_onay, kare_tekrar, kare_bildirim, kare_disa_aktar,
           kare_gizlilik]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dil", choices=["tr", "en"], default="tr")
    DIL = ap.parse_args().dil
    if DIL == "en":
        HAM = KOK / "docs/magaza-gorselleri/ham-en"
        CIKTI = KOK / "docs/magaza-gorselleri/en"
        CIKTI.mkdir(exist_ok=True)
    for eski in CIKTI.glob("ekran-*.png"):
        eski.unlink()
    for i, fn in enumerate(KARELER, 1):
        yol = CIKTI / f"ekran-{i}.png"
        fn().save(yol, optimize=True)
        print(yol.relative_to(KOK))
