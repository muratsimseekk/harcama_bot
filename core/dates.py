"""Zaman dilimi bilinçli tarih yardımcıları ve Türkçe ay/tarih çözümü.

Eski kod `datetime.now()` (sunucu = UTC) kullanıyordu → Türkiye için ~3 saat kayıktı.
Artık her şey `Europe/Istanbul` üzerinden.
"""
from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta
from contextvars import ContextVar
from typing import Literal
from zoneinfo import ZoneInfo

from core.config import settings
from core.dil import aktif_dil

Donem = Literal["week", "month", "year"]

TZ = ZoneInfo(settings.TIMEZONE)
# İsteği yapan cihazın saat dilimi (mobil `X-Saat-Dilimi` gönderir; bkz api.main). "Bugün" ve
# "dün" kullanıcının yerel gününe göre hesaplanır. Başlık yoksa İstanbul.
_tz: ContextVar[ZoneInfo] = ContextVar("saat_dilimi", default=TZ)


def saat_dilimi_ayarla(ad: str | None) -> None:
    """Geçerli bir IANA adı ('America/New_York') verilirse isteğin saat dilimi olur."""
    try:
        _tz.set(ZoneInfo(ad) if ad else TZ)
    except Exception:
        _tz.set(TZ)

AYLAR_TR = {
    1: "Ocak", 2: "Şubat", 3: "Mart", 4: "Nisan",
    5: "Mayıs", 6: "Haziran", 7: "Temmuz", 8: "Ağustos",
    9: "Eylül", 10: "Ekim", 11: "Kasım", 12: "Aralık",
}
AYLAR_TR_TERS = {ad.lower(): no for no, ad in AYLAR_TR.items()}
AYLAR_EN = {
    1: "January", 2: "February", 3: "March", 4: "April", 5: "May", 6: "June",
    7: "July", 8: "August", 9: "September", 10: "October", 11: "November", 12: "December",
}

GUNLER_TR = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]


def now() -> datetime:
    """Kullanıcının saat dilimindeki şu an (tz-aware; varsayılan İstanbul)."""
    return datetime.now(_tz.get())


def today() -> date:
    return now().date()


GUNLER_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def gun_adi(d: date, dil: str = "tr") -> str:
    return (GUNLER_EN if dil == "en" else GUNLER_TR)[d.weekday()]


def sayfa_adi(d: date) -> str:
    """'Ağustos 2026' — eski Google Sheets sekme adı biçimi (migrasyon için)."""
    return f"{AYLAR_TR[d.month]} {d.year}"


def tarih_parse(s: str) -> date:
    """'DD.MM.YYYY' → date. Bozuksa bugün."""
    for fmt in ("%d.%m.%Y", "%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(s.strip(), fmt).date()
        except (ValueError, AttributeError):
            continue
    return today()


def tarih_str(d: date) -> str:
    return d.strftime("%d.%m.%Y")


def ay_coz(ay_str: str, bugun: date | None = None) -> tuple[int, int]:
    """'geçen ay', 'bu ay', 'Nisan', 'nisan 2025' → (ay_no, yil)."""
    bugun = bugun or today()
    s = (ay_str or "").lower().strip()

    if s in ("geçen ay", "gecen ay", "önceki ay", "onceki ay"):
        if bugun.month == 1:
            return 12, bugun.year - 1
        return bugun.month - 1, bugun.year
    if s in ("bu ay", "şu an", "su an", ""):
        return bugun.month, bugun.year

    yil = bugun.year
    for parca in s.split():
        if parca.isdigit() and len(parca) == 4:
            yil = int(parca)
    for ad, no in AYLAR_TR_TERS.items():
        if ad in s:
            return no, yil
    return bugun.month, bugun.year


_YUZDE_BIRLER = {1: "i", 2: "si", 3: "ü", 4: "ü", 5: "i", 6: "sı", 7: "si", 8: "i", 9: "u"}
_YUZDE_ONLAR = {1: "u", 2: "si", 3: "u", 4: "ı", 5: "si", 6: "ı", 7: "i", 8: "i", 9: "ı"}


def yuzde(n: float) -> str:
    """Yüzde + Türkçe iyelik eki, okunuşa göre: 96 → '%96'sı', 84 → '%84'ü', 100 → '%100'ü'."""
    k = round(n)
    m = abs(k)
    if m == 0:
        ek = "ı"
    elif m % 10:
        ek = _YUZDE_BIRLER[m % 10]
    elif m % 100:
        ek = _YUZDE_ONLAR[(m // 10) % 10]
    elif m % 1000:
        ek = "ü"  # yüz
    else:
        ek = "i"  # bin
    return f"%{k}'{ek}"


def turkce_tutar(x: float) -> str:
    """1234567.5 → '1.234.567,50'"""
    return f"{x:,.2f}".replace(",", "_").replace(".", ",").replace("_", ".")


# --------------------------------------------------------------------------- #
# Dönem (hafta / ay / yıl) aralıkları — rapor & dashboard
# --------------------------------------------------------------------------- #
def hafta_araligi(d: date) -> tuple[date, date]:
    """d gününün içinde bulunduğu ISO haftası (Pazartesi–Pazar)."""
    bas = d - timedelta(days=d.weekday())
    return bas, bas + timedelta(days=6)


def ay_araligi(d: date) -> tuple[date, date]:
    son = calendar.monthrange(d.year, d.month)[1]
    return date(d.year, d.month, 1), date(d.year, d.month, son)


def yil_araligi(d: date) -> tuple[date, date]:
    return date(d.year, 1, 1), date(d.year, 12, 31)


def donem_araligi(period: Donem, ref: date) -> tuple[date, date]:
    if period == "week":
        return hafta_araligi(ref)
    if period == "year":
        return yil_araligi(ref)
    return ay_araligi(ref)


def donem_kaydir(period: Donem, ref: date, yon: int) -> date:
    """Bir önceki/sonraki dönemin referans gününü döndürür (‹ / › gezinme)."""
    if period == "week":
        return ref + timedelta(days=7 * yon)
    if period == "year":
        return date(ref.year + yon, 1, 1)
    # ay
    ay = ref.month - 1 + yon
    yil = ref.year + ay // 12
    return date(yil, ay % 12 + 1, 1)


def son_aylar_araligi(aylar: int, ref: date) -> tuple[date, date]:
    """İçinde bulunulan ay dahil son `aylar` takvim ayı: 3 ve 2026-11-04 → 1 Eylül – 30 Kasım."""
    return ay_araligi(donem_kaydir("month", ref, -(aylar - 1)))[0], ay_araligi(ref)[1]


def donem_etiket(period: Donem, ref: date) -> str:
    if aktif_dil() == "en":
        return _donem_etiket_en(period, ref)
    if period == "week":
        b, s = hafta_araligi(ref)
        if b.month == s.month:
            return f"{b.day}–{s.day} {AYLAR_TR[b.month]} {b.year}"
        return f"{b.day} {AYLAR_TR[b.month]} – {s.day} {AYLAR_TR[s.month]}"
    if period == "year":
        return str(ref.year)
    return f"{AYLAR_TR[ref.month]} {ref.year}"


def _donem_etiket_en(period: Donem, ref: date) -> str:
    if period == "week":
        b, s = hafta_araligi(ref)
        if b.month == s.month:
            return f"{AYLAR_EN[b.month]} {b.day}–{s.day}, {b.year}"
        return f"{AYLAR_EN[b.month]} {b.day} – {AYLAR_EN[s.month]} {s.day}"
    if period == "year":
        return str(ref.year)
    return f"{AYLAR_EN[ref.month]} {ref.year}"
