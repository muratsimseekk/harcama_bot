"""Dil katmanı: istek dili, çeviri kataloğu, dile göre yapay zeka ve varsayılan kategoriler."""
import json
import re
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api.auth import current_user
from api.main import app
from api.routes import capture, push
from core import dil as dil_modulu
from core.dil import para_ayarla
from core import kategori_oneri, llm, repo, review
from core.dates import donem_etiket, today
from core.dil import aktif_dil, dil_ayarla, dil_coz, harf_buyut, t, tam_tutar_yaz, tutar_yaz
from core.models import Candidate, Category
from core.varsayilan_kategoriler import (
    VARSAYILAN_KATEGORILER,
    VARSAYILAN_KATEGORILER_EN,
    digermi,
    kategori_adi,
    kucuk_tr,
    varsayilan_bolum,
    varsayilan_kategoriler,
)

KOK = Path(__file__).resolve().parent.parent


@pytest.fixture(autouse=True)
def _dil_sifirla():
    dil_ayarla("tr")
    yield
    dil_ayarla("tr")


@pytest.mark.parametrize(
    ("ham", "beklenen"),
    [("en", "en"), ("en-GB", "en"), ("EN", "en"), ("tr", "tr"), ("de", "tr"), ("", "tr"), (None, "tr")],
)
def test_dil_coz(ham, beklenen):
    assert dil_coz(ham) == beklenen


def test_kodda_gecen_her_mesajin_ingilizcesi_var():
    """t("...") ile işaretlenen her Türkçe metnin karşılığı katalogda olmalı."""
    desen = re.compile(r"""(?:\bt|\bceviri)\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')""")
    eksik: set[str] = set()
    for klasor in ("api", "core"):
        for yol in (KOK / klasor).rglob("*.py"):
            if yol.name == "dil.py":
                continue
            for m in desen.finditer(yol.read_text(encoding="utf-8")):
                metin = m.group(1) if m.group(1) is not None else m.group(2)
                metin = metin.replace('\\"', '"')
                if metin not in dil_modulu._EN:
                    eksik.add(metin)
    assert not eksik


def test_tip_etiketlerinin_ingilizcesi_var():
    from core.models import TIP_ETIKETI

    assert set(TIP_ETIKETI.values()) <= set(dil_modulu._EN)


def test_katalogda_yer_tutucular_uyusuyor():
    desen = re.compile(r"{(\w+)}")
    for tr, en in dil_modulu._EN.items():
        assert set(desen.findall(tr)) == set(desen.findall(en)), tr


def test_ceviri_ve_sayi_bicimi():
    assert t("Kayıt bulunamadı") == "Kayıt bulunamadı"
    assert tutar_yaz(1234.5) == "1.234,50"
    assert tam_tutar_yaz(1250.4) == "1.250"
    dil_ayarla("en")
    assert t("Kayıt bulunamadı") == "Entry not found."
    assert t("Bugünkü {limit} kayıt hakkını kullandın.", limit=5) == "You've used all 5 of today's entries."
    assert tutar_yaz(1234.5) == "1,234.50"
    assert tam_tutar_yaz(1250.4) == "1,250"


def test_harf_buyut_dile_gore():
    assert harf_buyut("i") == "İ"
    dil_ayarla("en")
    assert harf_buyut("i") == "I"


def test_kucuk_tr_dil_bagimsiz_eslestirir():
    assert kucuk_tr("Internet bill") == kucuk_tr("internet bill")
    assert kucuk_tr("İşçilik") == "işçilik"


def test_ingilizce_diger_adlari_taninir():
    for ad in ("Other", "other income", "Other Business", "Diğer", "Diğer Gelir"):
        assert digermi(ad)


def test_varsayilan_kategoriler_iki_dilde_ayni_yapida():
    for tip, ogeler in VARSAYILAN_KATEGORILER.items():
        assert len(ogeler) == len(VARSAYILAN_KATEGORILER_EN[tip]), tip
    assert varsayilan_kategoriler("en") is VARSAYILAN_KATEGORILER_EN
    assert varsayilan_kategoriler("tr") is VARSAYILAN_KATEGORILER
    assert "PERSONAL" in varsayilan_bolum("en")
    assert "Groceries" in varsayilan_bolum("en")


def test_kategori_adi_iki_yonlu_ve_kullanici_adina_dokunmaz():
    assert kategori_adi("Groceries") == "Market"
    assert kategori_adi("Benim Kategorim") == "Benim Kategorim"
    dil_ayarla("en")
    assert kategori_adi("Market") == "Groceries"
    assert kategori_adi("Diğer") == "Other"
    assert kategori_adi("Benim Kategorim") == "Benim Kategorim"


def test_donem_etiketi_ingilizce():
    assert donem_etiket("month", date(2026, 11, 4)) == "Kasım 2026"
    dil_ayarla("en")
    assert donem_etiket("month", date(2026, 11, 4)) == "November 2026"
    assert donem_etiket("week", date(2026, 11, 4)) == "November 2–8, 2026"


def test_inceleme_sebepleri_ingilizce():
    dil_ayarla("en")
    aday = Candidate(aciklama="stuff", tutar=20.0, kategori="", tip="kisisel", emin=False, tarih=today())
    sebepler = review.incele(aday)
    assert "AI isn't sure about this entry" in sebepler
    assert "No category selected" in sebepler
    assert "Description is too general" in sebepler


def test_gecmis_nedeni_ingilizce():
    dil_ayarla("en")
    aday = Candidate(aciklama="Latte", tutar=4.0, kategori="", tip="kisisel")
    kategori = Category(id="1", user_id="u", name="Coffee", tip="kisisel", keywords=[])
    gecmis = [{"description": "latte", "category": "Coffee", "type": "kisisel", "direction": "gider"}]
    kategori_oneri.kategorileri_tamamla([aday], [kategori], gecmis)
    assert aday.kategori == "Coffee"
    assert aday.neden == "You categorized this the same way before"


def test_anahtar_kelime_buyuk_i_ile_eslesir():
    aday = Candidate(aciklama="Internet bill", tutar=40.0, kategori="", tip="kisisel")
    kategori = Category(id="1", user_id="u", name="Bills", tip="kisisel", keywords=["internet"])
    kategori_oneri.kategorileri_tamamla([aday], [kategori], [])
    assert aday.kategori == "Bills"


@pytest.mark.asyncio
async def test_ingilizce_ayristirma_ingilizce_kurallari_kullanir(monkeypatch):
    gorulen = {}

    def sahte(sistem, metin, **k):
        gorulen["sistem"] = sistem
        return json.dumps({"kayitlar": [{
            "aciklama": "Cat food", "tutar": 30, "kategori": "", "kategori_onerisi": "internet stuff",
            "neden": "no category", "tip": "kisisel", "yon": "gider", "emin": False,
        }]}), {}

    monkeypatch.setattr(llm, "_chat_json", sahte)
    adaylar = await llm.parse_transactions("cat food 30", dil="en")
    assert "AMOUNT RULES" in gorulen["sistem"]
    assert "Groceries" in gorulen["sistem"]
    assert "TUTAR KURALLARI" not in gorulen["sistem"]
    dil_ayarla("en")
    adaylar = await llm.parse_transactions("cat food 30")
    assert adaylar[0].kategori_onerisi == "Internet stuff"


@pytest.mark.asyncio
async def test_varsayilan_dilde_ayristirma_turkce_kalir(monkeypatch):
    gorulen = {}

    def sahte(sistem, metin, **k):
        gorulen["sistem"] = sistem
        return json.dumps({"kayitlar": []}), {}

    monkeypatch.setattr(llm, "_chat_json", sahte)
    await llm.parse_transactions("kahve 90")
    assert "TUTAR KURALLARI" in gorulen["sistem"]


@pytest.mark.asyncio
async def test_ses_tanima_dili_whisper_a_gecer(monkeypatch):
    diller = []

    def sahte(yol, dil="tr"):
        diller.append(dil)
        return "metin"

    monkeypatch.setattr(llm, "_transcribe_raw", sahte)
    await llm.transcribe("x.m4a")
    dil_ayarla("en")
    await llm.transcribe("x.m4a")
    await llm.transcribe("x.m4a", "tr")
    assert diller == ["tr", "en", "tr"]


def _istemci(monkeypatch):
    app.dependency_overrides[current_user] = lambda: "test-user"

    async def _bos(uid, **k):
        return []

    monkeypatch.setattr(capture.repo, "categories_list", _bos)
    return TestClient(app)


def test_x_dil_basligi_yaniti_ve_yapay_zekayi_belirler(monkeypatch):
    client = _istemci(monkeypatch)
    gorulen = []

    async def sahte_parse(metin, *, kaynak="x", kategoriler=None):
        gorulen.append(aktif_dil())
        return []

    monkeypatch.setattr(capture, "parse_transactions", sahte_parse)
    try:
        client.post("/v1/capture", data={"text": "coffee 5"}, headers={"X-Dil": "en"})
        client.post("/v1/capture", data={"text": "kahve 90"})
        en = client.post("/v1/capture", headers={"X-Dil": "en"})
        tr = client.post("/v1/capture")
    finally:
        app.dependency_overrides.clear()
    assert gorulen == ["en", "tr"]
    assert en.json()["detail"] == "Type something or record your voice."
    assert tr.json()["detail"] == "Bir şey yaz ya da sesli kayıt yap."


def test_dil_kaydi_istegin_dilini_yazar(monkeypatch):
    client = _istemci(monkeypatch)
    yazilan = {}

    async def sahte_yaz(uid, dil, para=None, saat_dilimi=None):
        yazilan[uid] = (dil, para, saat_dilimi)
        return True

    async def sahte_garanti(uid):
        return None

    monkeypatch.setattr(repo, "profil_dil_yaz", sahte_yaz)
    monkeypatch.setattr("api.usage.profil_garanti", sahte_garanti)
    try:
        r = client.put("/v1/me/dil", headers={"X-Dil": "en", "X-Para": "USD", "X-Saat-Dilimi": "America/New_York"})
    finally:
        app.dependency_overrides.clear()
    assert r.json() == {"ok": True}
    assert yazilan == {"test-user": ("en", "USD", "America/New_York")}


def test_gunluk_bildirim_kullanicinin_dilinde():
    class Islem:
        tutar = 1250.0
        kategori = "Market"

    baslik, govde = push.gunluk_mesaj([Islem(), Islem()], [Islem(), Islem()], [])
    assert baslik == "🌙 Bugünün özeti"
    assert "Bugün 2 harcama, toplam 2.500 ₺." in govde
    dil_ayarla("en")
    para_ayarla("USD")
    try:
        baslik, govde = push.gunluk_mesaj([Islem(), Islem()], [Islem(), Islem()], [])
    finally:
        para_ayarla(None)
    assert baslik == "🌙 Today's summary"
    assert "2 expenses today, $2,500 in total." in govde
    assert "Top category: Groceries" in govde


def test_sayfa_tarayici_diline_gore(monkeypatch):
    client = TestClient(app)
    assert "Your email is verified" in client.get("/dogrulandi", headers={"Accept-Language": "en-GB,en"}).text
    assert "E-postan doğrulandı" in client.get("/dogrulandi", headers={"Accept-Language": "tr-TR,tr"}).text
    assert "E-postan doğrulandı" in client.get("/dogrulandi").text


def test_para_yaz_dile_ve_paraya_gore():
    dil_ayarla("tr")
    para_ayarla(None)
    assert dil_modulu.para_yaz(1234.5) == "1.234,50 ₺"
    dil_ayarla("en")
    para_ayarla("USD")
    try:
        assert dil_modulu.para_yaz(1234.5) == "$1,234.50"
        assert dil_modulu.para_yaz(-20, kurussuz=True) == "−$20"
    finally:
        dil_ayarla(None)
        para_ayarla(None)


def test_yuksek_tutar_esigi_paraya_gore():
    from core.models import Candidate
    from core.review import incele

    para_ayarla("USD")
    try:
        aday = Candidate(aciklama="Laptop", tutar=150, kategori="Market", tip="kisisel", direction="gider",
                         tarih=date.today(), emin=True)
        assert any("150" in s for s in incele(aday))
    finally:
        para_ayarla(None)
