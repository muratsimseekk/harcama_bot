"""/v1/transactions — kaydet (toplu), listele, düzelt, sil."""
from __future__ import annotations

from datetime import date

from fastapi import APIRouter, HTTPException, Query, status

from api import deps, usage
from api.deps import CurrentUser
from api.schemas import IslemGuncelleIstek, IslemModel, IslemOlusturIstek, Para
from core import kur as kurlar
from core import repo
from core.config import settings
from core.dil import t

router = APIRouter(prefix="/v1/transactions", tags=["transactions"])


@router.post("", response_model=list[IslemModel], status_code=status.HTTP_201_CREATED)
async def olustur(user_id: CurrentUser, istek: IslemOlusturIstek) -> list[IslemModel]:
    durum = await usage.plan_durum(user_id)
    yeni = len(istek.candidates)  # her kayıt (elle veya AI) 1 enerji harcar, ayrım yok
    if not durum.pro:
        mevcut = await usage.gun_kayit_sayisi(user_id)
        if mevcut + yeni > durum.gunluk_limit:
            raise HTTPException(
                status.HTTP_402_PAYMENT_REQUIRED,
                detail={
                    "kod": "enerji_bitti",
                    "mesaj": t("Bugünkü {limit} kayıt hakkını kullandın.", limit=durum.gunluk_limit),
                    "reklam_izlenebilir": True,  # tavansız — istediği kadar reklamla açabilir
                    "reklam_kredi": settings.AD_KREDI_ADET,
                    "gunluk_limit": durum.gunluk_limit,
                    "gun_kayit": mevcut,
                },
            )

    adaylar = [m.to_candidate() for m in istek.candidates]
    txs = await repo.add_many(adaylar, user_id)
    return [IslemModel.from_tx(t) for t in txs]


@router.get("", response_model=list[IslemModel])
async def listele(
    user_id: CurrentUser,
    limit: int = Query(default=20, ge=1, le=500),
    bas: date | None = Query(default=None, alias="from"),
    bit: date | None = Query(default=None, alias="to"),
    tip: str | None = Query(default=None),
    direction: str | None = Query(default=None),
    kategori: list[str] | None = Query(default=None),
    para: Para = Query(default="TRY"),
) -> list[IslemModel]:
    uyelik = await deps.hane_uyeligi(user_id)
    ids = [user_id] if uyelik is None else await repo.hane_uye_idleri(uyelik.household_id)

    # Özet kategorisiz kayıtları "Diğer" adıyla gösterir; o satırın detayı bunları da kapsamalı.
    kategoriler = [*kategori, ""] if kategori and "Diğer" in kategori else kategori

    if bas and bit:
        txs = await repo.list_period(
            ids, bas, bit, direction=direction, tip=tip, kategoriler=kategoriler
        )
        txs = list(reversed(txs))[:limit]
    else:
        txs = await repo.list_recent(ids, limit)
        if tip:
            txs = [t for t in txs if t.tip == tip]
        if direction:
            txs = [t for t in txs if t.direction == direction]
        if kategoriler:
            txs = [t for t in txs if t.kategori in kategoriler]

    ad_map: dict[str, str] = {}
    if uyelik is not None:
        ad_map = {u.user_id: u.ad for u in await repo.hane_uyeleri(uyelik.household_id)}
    tablo = await kurlar.kurlar(min(t.tarih for t in txs), max(t.tarih for t in txs)) if para != "TRY" and txs else {}

    def model(t):
        ekleyen = ad_map.get(t.user_id) if t.user_id != user_id else None
        k = tablo.get(t.tarih)
        if k is None:
            return IslemModel.from_tx(t, ekleyen=ekleyen)
        deger = k.deger(para)
        return IslemModel.from_tx(t, ekleyen=ekleyen, cevrilmis=round(t.tutar / deger, 2), kur=round(deger, 4))

    return [model(t) for t in txs]


async def _sahiplik(tx_id: str, user_id: str):
    tx = await repo.get(tx_id)
    if not tx:
        raise HTTPException(status.HTTP_404_NOT_FOUND, t("Kayıt bulunamadı"))
    if tx.user_id == user_id:
        return tx
    # Hane üyesi + düzenleme yetkisi (owner/editor) → aynı hanedeki başkasının kaydını düzenleyebilir.
    uyelik = await deps.hane_uyeligi(user_id)
    if uyelik and uyelik.rol in ("owner", "editor"):
        sahip = await deps.hane_uyeligi(tx.user_id)
        if sahip and sahip.household_id == uyelik.household_id:
            return tx
    raise HTTPException(status.HTTP_404_NOT_FOUND, t("Kayıt bulunamadı"))


@router.patch("/{tx_id}", response_model=IslemModel)
async def guncelle(user_id: CurrentUser, tx_id: str, istek: IslemGuncelleIstek) -> IslemModel:
    await _sahiplik(tx_id, user_id)
    kolonlar = istek.kolonlar()
    if not kolonlar:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, t("Değişecek alan yok"))
    guncel = await repo.update(tx_id, kolonlar)
    if not guncel:
        raise HTTPException(status.HTTP_404_NOT_FOUND, t("Kayıt bulunamadı"))
    return IslemModel.from_tx(guncel)


@router.post("/{tx_id}/geri-al", response_model=IslemModel)
async def geri_al(user_id: CurrentUser, tx_id: str) -> IslemModel:
    """Silinen kaydı geri getirir ("Kayıt silindi · Geri al")."""
    bulunan = await repo.get_silinen_dahil(tx_id)
    if not bulunan:
        raise HTTPException(status.HTTP_404_NOT_FOUND, t("Kayıt bulunamadı"))
    tx, silinmis = bulunan
    if tx.user_id != user_id:
        # hane düzenleyicisi başkasının kaydını sildiyse o da geri alabilsin
        uyelik = await deps.hane_uyeligi(user_id)
        sahip = await deps.hane_uyeligi(tx.user_id)
        if not (uyelik and uyelik.rol in ("owner", "editor") and sahip
                and sahip.household_id == uyelik.household_id):
            raise HTTPException(status.HTTP_404_NOT_FOUND, t("Kayıt bulunamadı"))
    if not silinmis:
        return IslemModel.from_tx(tx)
    geri = await repo.geri_al(tx_id)
    if not geri:
        raise HTTPException(status.HTTP_404_NOT_FOUND, t("Kayıt bulunamadı"))
    return IslemModel.from_tx(geri)


@router.delete("/{tx_id}")
async def sil(user_id: CurrentUser, tx_id: str) -> dict:
    await _sahiplik(tx_id, user_id)
    await repo.soft_delete(tx_id)
    return {"silindi": True}
