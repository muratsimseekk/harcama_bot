"""GET /v1/me — plan ve bugünkü kullanım."""
from __future__ import annotations

import asyncio

from fastapi import APIRouter, Header

from api import deps, usage
from api.deps import CurrentUser
from api.schemas import BenModel
from core import repo
from core.config import settings
from core.dil import aktif_dil, aktif_para

router = APIRouter(prefix="/v1", tags=["me"])


@router.get("/me", response_model=BenModel)
async def me(user_id: CurrentUser) -> BenModel:
    # Altı sorgu da birbirinden bağımsız — sıralı beklemek ~1,5 sn ediyordu.
    # profil_garanti upsert'i plan_durum'dan önce bitmeli, o yüzden o ayrı.
    await usage.profil_garanti(user_id)
    durum, gun_kayit, toplam, uyelik, gun_reklam, para = await asyncio.gather(
        usage.plan_durum(user_id),
        usage.gun_kayit_sayisi(user_id),
        usage.toplam_kayit(user_id),
        deps.hane_uyeligi(user_id),
        usage.gun_ad_kredisi(user_id),
        repo.hesap_parasi(user_id),
    )
    return BenModel(
        plan=durum.etkin,
        ham_plan=durum.ham,
        gunluk_limit=durum.gunluk_limit,
        gunluk_enerji=settings.GUNLUK_ENERJI,
        limit=durum.gunluk_limit,
        gun_kayit=gun_kayit,
        gun_reklam_kredisi=gun_reklam,
        reklam_kredi_adet=settings.AD_KREDI_ADET,
        toplam_kayit=toplam,
        hane_rol=uyelik.rol if uyelik else None,
        para_birimi=para,
    )


@router.put("/me/dil")
async def dil_kaydet(user_id: CurrentUser, x_saat_dilimi: str = Header(default="")) -> dict:
    """İsteğin dilini, parasını ve saat dilimini (X-Dil, X-Para, X-Saat-Dilimi) profile yazar;
    planlı bildirimler bunlarla gider."""
    await usage.profil_garanti(user_id)
    saat_dilimi = x_saat_dilimi.strip()[:64] or None
    return {"ok": await repo.profil_dil_yaz(user_id, aktif_dil(), aktif_para(), saat_dilimi)}


@router.delete("/me")
async def hesap_sil(user_id: CurrentUser) -> dict:
    """Hesabı ve tüm kullanıcı verisini kalıcı olarak siler (KVKK / App Store)."""
    await repo.kullanici_sil(user_id)
    deps.hane_cache_temizle(user_id)
    return {"silindi": True}
