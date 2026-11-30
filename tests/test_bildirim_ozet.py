"""Uygulama içi özet bildirimleri + Türkçe yüzde eki."""
from __future__ import annotations

from datetime import date

from api.routes.notifications import _ozetler
from core.dates import yuzde
from core.models import Transaction


def _tx(kategori: str, tutar: float, gun: date, tip: str = "kisisel", yon: str = "gider") -> Transaction:
    return Transaction(id="x", user_id="u", direction=yon, tip=tip, kategori=kategori, aciklama=kategori,
                       tutar=tutar, para_birimi="TRY", tarih=gun, kaynak="test")


def test_yuzde_eki_okunusa_gore():
    assert [yuzde(n) for n in (96, 84, 90, 100, 40, 60, 3, 6, 50, 75, 0, 85.6)] == [
        "%96'sı", "%84'ü", "%90'ı", "%100'ü", "%40'ı", "%60'ı", "%3'ü", "%6'sı", "%50'si", "%75'i", "%0'ı", "%86'sı",
    ]


def test_ozetler_en_cok_kategori_ve_hafta():
    gh_bas = date(2026, 11, 9)  # Pzt
    ay = [_tx("Market", 600, date(2026, 11, 3)), _tx("Kafe", 400, date(2026, 11, 4)),
          _tx("Altın", 9000, date(2026, 11, 5), tip="yatirim"), _tx("Maaş", 50000, date(2026, 11, 1), yon="gelir")]
    iki_hafta = [_tx("Market", 300, date(2026, 11, 3)), _tx("Kafe", 200, date(2026, 11, 10)),
                 _tx("Market", 100, date(2026, 11, 11))]
    ay_ozet, hafta = _ozetler(ay, iki_hafta, gh_bas)
    assert ay_ozet.baslik == "Bu ay en çok harcadığın kategori: Market"
    assert "%60'ı" in ay_ozet.metin  # yatırım ve gelir sayılmaz: 600 / 1000
    assert hafta.baslik == "Haftan nasıl geçti?"
    assert hafta.metin.startswith("Geçen hafta 2 harcama") and "En çok: Kafe" in hafta.metin and "\n" not in hafta.metin


def test_ozetler_veri_yoksa_bos():
    assert _ozetler([], [], date(2026, 11, 9)) == []
