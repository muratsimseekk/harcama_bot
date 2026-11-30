"""Akıllı onay: bir adayın kaydedilmeden önce kullanıcı onayı gerektirip gerektirmediğini
belirler.
"""
from __future__ import annotations

from datetime import timedelta

from core.config import settings
from core.dates import today
from core.dil import ESIK_CARPANI, aktif_para, para_yaz, t
from core.models import Candidate
from core.varsayilan_kategoriler import digermi

_ESIK = {
    "kisisel": settings.REVIEW_TUTAR_KISISEL,
    "isletme": settings.REVIEW_TUTAR_ISLETME,
    "yatirim": settings.REVIEW_TUTAR_YATIRIM,
}

_JENERIK_ACIKLAMALAR = {
    "harcama", "ödeme", "odeme", "gider", "masraf", "şey", "sey", "para", "-", "—", "x",
    "expense", "payment", "purchase", "spending", "money", "thing", "stuff",
}

def incele(aday: Candidate) -> list[str]:
    """Aday için inceleme sebeplerini döndürür (boşsa direkt kaydedilebilir)."""
    sebepler: list[str] = []

    # Eşikler TL cinsinden; kullanıcının parasına yaklaşık karşılığıyla çevrilir (en yakın 10'a).
    esik = _ESIK.get(aday.tip, settings.REVIEW_TUTAR_KISISEL)
    if aktif_para() != "TRY":
        esik = round(esik * ESIK_CARPANI[aktif_para()], -1)
    if aday.tutar >= esik:
        sebepler.append(t(
            "Tutar yüksek ({tutar} ≥ {esik})",
            tutar=para_yaz(aday.tutar, kurussuz=True), esik=para_yaz(esik, kurussuz=True),
        ))

    if not aday.emin:
        sebepler.append(t("AI bu kayıttan emin değil"))

    if not aday.kategori.strip():
        sebepler.append(t("Kategori seçilmedi"))
    elif digermi(aday.kategori):
        sebepler.append(t('Kategori belirsiz ("Diğer")'))

    ac = aday.aciklama.lower().strip()
    if len(ac) < 3 or ac in _JENERIK_ACIKLAMALAR:
        sebepler.append(t("Açıklama çok genel"))

    bugun = today()
    if aday.tarih > bugun:
        sebepler.append(t("Tarih gelecekte"))
    elif aday.tarih < bugun - timedelta(days=90):
        sebepler.append(t("Tarih 90 günden eski"))

    return sebepler


def inceleme_gerek(adaylar: list[Candidate]) -> bool:
    """Adaylardan herhangi biri incelenmeli mi? Her adayın sebepleri doldurulur.
    Birden fazla aday varsa (toplu giriş) her zaman onay istenir.
    """
    toplu = len(adaylar) > 1
    gerek = False
    for a in adaylar:
        a.inceleme_sebepleri = incele(a)
        if toplu and not a.inceleme_sebepleri:
            a.inceleme_sebepleri = [t("Toplu giriş — gözden geçir")]
        if a.inceleme_sebepleri:
            gerek = True
    return gerek
