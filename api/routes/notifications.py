"""/v1/notifications — bütçe durumu + son aktiviteden üretilen bildirimler."""
from __future__ import annotations

import asyncio
import calendar

from fastapi import APIRouter
from pydantic import BaseModel

from api import deps
from api.deps import CurrentUser
from core import repo
from core.dates import donem_araligi, today
from core.dil import t, tutar_yaz
from core.summary import hedef_ilerleme, yatirim_ilerleme
from core.varsayilan_kategoriler import kategori_adi

router = APIRouter(prefix="/v1", tags=["notifications"])


class Bildirim(BaseModel):
    tur: str          # 'uyari' | 'bilgi' | 'motivasyon' | 'islem'
    baslik: str
    metin: str
    grup: str         # 'Bugün' | 'Bu hafta' | ...
    ikon: str


class BildirimYanit(BaseModel):
    bildirimler: list[Bildirim]


def _kalan_gun() -> int:
    b = today()
    son = calendar.monthrange(b.year, b.month)[1]
    return son - b.day


@router.get("/notifications", response_model=BildirimYanit)
async def notifications(user_id: CurrentUser) -> BildirimYanit:
    bas, bit = donem_araligi("month", today())
    # kapsam + bütçe + hedef bağımsız → tek dalgada (bkz. summary.py'deki not)
    ids, butceler, g = await asyncio.gather(
        deps.kapsam(user_id),
        repo.budgets_list(user_id),
        repo.goal_get(user_id, "yatirim"),
        return_exceptions=True,
    )
    if isinstance(ids, BaseException):
        raise ids
    if isinstance(butceler, BaseException):
        butceler = []
    if isinstance(g, BaseException):
        g = None

    # Dalga 2: dönem işlemleri + son aktivite (ikisi de ids'e bağlı ama bağımsız)
    txs, son_islemler = await asyncio.gather(
        repo.list_period(ids, bas, bit),
        repo.list_recent(ids, 4),
    )
    kalan_gun = _kalan_gun()
    out: list[Bildirim] = []

    for h in hedef_ilerleme(txs, butceler):
        if h.durum == "asti":
            out.append(Bildirim(
                tur="uyari", grup=t("Bugün"), ikon="alert",
                baslik=t("{etiket} limitini aştın", etiket=h.etiket),
                metin=t(
                    "{harcanan} ₺ harcadın, limit {limit} ₺. Ay sonuna {gun} gün var.",
                    harcanan=tutar_yaz(h.harcanan), limit=tutar_yaz(h.limit), gun=kalan_gun,
                ),
            ))
        elif h.durum == "yaklasti":
            out.append(Bildirim(
                tur="uyari", grup=t("Bugün"), ikon="alert",
                baslik=t("{etiket} limitinin %{oran}'i doldu", etiket=h.etiket, oran=round(h.oran)),
                metin=t(
                    "{kalan} ₺ kaldı. Ay sonuna {gun} gün var, biraz yavaşlamakta fayda var.",
                    kalan=tutar_yaz(h.kalan), gun=kalan_gun,
                ),
            ))
        elif h.kapsam == "kategori" and h.oran < 60 and kalan_gun <= 8 and h.kalan > 0:
            out.append(Bildirim(
                tur="motivasyon", grup=t("Bu hafta"), ikon="bulb",
                baslik=t("{etiket} kategorisinde iyi gidiyorsun", etiket=h.etiket),
                metin=t(
                    "Limitinin altında {kalan} ₺ kaldı — bunu yatırımda değerlendirebilirsin.",
                    kalan=tutar_yaz(h.kalan),
                ),
            ))

    if g:
        y = yatirim_ilerleme(txs, g.hedef_amount)
        if y["oran"] >= 100:
            out.append(Bildirim(
                tur="motivasyon", grup=t("Bugün"), ikon="trophy",
                baslik=t("Yatırım hedefine ulaştın! 🎉"),
                metin=t("Bu ay {tutar} ₺ yatırdın.", tutar=tutar_yaz(y["birikmis"])),
            ))
        elif y["kalan"] > 0:
            out.append(Bildirim(
                tur="motivasyon", grup=t("Bugün"), ikon="target",
                baslik=t("Yatırım hedefin yaklaşıyor"),
                metin=t(
                    "Hedefe {kalan} ₺ kaldı, {gun} gün var. Şu ana kadar {birikmis} ₺.",
                    kalan=tutar_yaz(y["kalan"]), gun=kalan_gun, birikmis=tutar_yaz(y["birikmis"]),
                ),
            ))

    for islem in son_islemler:
        isaret = "+" if islem.direction == "gelir" else "-"
        out.append(Bildirim(
            tur="islem", grup=t("Bu hafta"), ikon="cash",
            baslik=t("Yeni işlem kaydedildi"),
            metin=f"{islem.aciklama} · {kategori_adi(islem.kategori)} · {isaret}{tutar_yaz(islem.tutar)} ₺",
        ))

    return BildirimYanit(bildirimler=out)
