import pytest
from fastapi.testclient import TestClient

from api import usage
from api.auth import current_user
from api.main import app
from api.routes import me as rota


@pytest.fixture
def client():
    app.dependency_overrides[current_user] = lambda: "u1"
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_me_plan_alanlari(client, monkeypatch):
    from api.usage import PlanDurum

    async def durum(uid):
        return PlanDurum(ham="pro", etkin="pro", gunluk_limit=10**9)
    async def sayac(uid):
        return 2
    async def toplam(uid):
        return 40
    async def garanti(uid):
        return None

    monkeypatch.setattr(usage, "plan_durum", durum)
    monkeypatch.setattr(usage, "gun_kayit_sayisi", sayac)
    monkeypatch.setattr(usage, "toplam_kayit", toplam)
    monkeypatch.setattr(usage, "profil_garanti", garanti)

    j = client.get("/v1/me").json()
    assert j["plan"] == "pro" and j["ham_plan"] == "pro"
    assert j["gun_kayit"] == 2 and j["toplam_kayit"] == 40
    assert j["gunluk_enerji"] == usage.settings.GUNLUK_ENERJI


def test_me_hesap_parasi(client, monkeypatch):
    """Hesabın parası /me ile döner; okunamazsa null (uygulama cihazdaki paraya kalır)."""
    async def para(uid):
        return "TRY"
    monkeypatch.setattr(rota.repo, "hesap_parasi", para)
    assert client.get("/v1/me").json()["para_birimi"] == "TRY"

    async def bozuk(uid):
        return None
    monkeypatch.setattr(rota.repo, "hesap_parasi", bozuk)
    assert client.get("/v1/me").json()["para_birimi"] is None


def test_hesap_sil(client, monkeypatch):
    cagrildi = {}

    async def sil(uid):
        cagrildi["uid"] = uid

    monkeypatch.setattr(rota.repo, "kullanici_sil", sil)
    r = client.request("DELETE", "/v1/me")
    assert r.status_code == 200
    assert r.json() == {"silindi": True}
    assert cagrildi["uid"] == "u1"


def test_api_yanitlari_onbelleklenmez(client, monkeypatch):
    """Telefonun HTTP önbelleği başka hesabın yanıtını döndürmesin: /v1 yanıtları no-store."""
    async def para(uid):
        return None
    monkeypatch.setattr(rota.repo, "hesap_parasi", para)
    assert client.get("/v1/me").headers["cache-control"] == "no-store"
