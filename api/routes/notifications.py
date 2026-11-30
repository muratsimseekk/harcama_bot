"""/v1/notifications — bütçe durumu + son aktiviteden üretilen bildirimler."""
from __future__ import annotations

import asyncio
import calendar
from datetime import timedelta

from fastapi import APIRouter
from pydantic import BaseModel

from api import deps
from api.deps import CurrentUser
from core import repo
from api.routes.push import _en_cok, haftalik_mesaj
from core.dates import donem_araligi, hafta_araligi, today
from core.dil import aktif_dil, para_yaz, t, yuzde_yaz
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
    # Geçen tam hafta (Pzt–Paz) ve ondan önceki hafta → haftalık özet kıyası
    gh_bas, gh_bit = hafta_araligi(today() - timedelta(days=7))
    txs, son_islemler, iki_hafta = await asyncio.gather(
        repo.list_period(ids, bas, bit),
        repo.list_recent(ids, 4),
        repo.list_period(ids, gh_bas - timedelta(days=7), gh_bit),
    )
    kalan_gun = _kalan_gun()
    out: list[Bildirim] = []

    for h in hedef_ilerleme(txs, butceler):
        if h.tur == "hedef":
            if h.durum == "ulasti":
                out.append(Bildirim(
                    tur="motivasyon", grup=t("Bugün"), ikon="trophy",
                    baslik=t("{etiket} hedefine ulaştın! 🎉", etiket=h.etiket),
                    metin=t("Bu ay {harcanan} · hedefin {limit}.",
                            harcanan=para_yaz(h.harcanan), limit=para_yaz(h.limit)),
                ))
            continue
        if h.durum == "asti":
            out.append(Bildirim(
                tur="uyari", grup=t("Bugün"), ikon="alert",
                baslik=t("{etiket} limitini aştın", etiket=h.etiket),
                metin=t(
                    "{harcanan} harcadın, limit {limit}. Ay sonuna {gun} gün var.",
                    harcanan=para_yaz(h.harcanan), limit=para_yaz(h.limit), gun=kalan_gun,
                ),
            ))
        elif h.durum == "yaklasti":
            out.append(Bildirim(
                tur="uyari", grup=t("Bugün"), ikon="alert",
                baslik=t("{etiket} limitinin {yuzde} doldu", etiket=h.etiket, yuzde=yuzde_yaz(h.oran)),
                metin=t(
                    "{kalan} kaldı. Ay sonuna {gun} gün var, biraz yavaşlamakta fayda var.",
                    kalan=para_yaz(h.kalan), gun=kalan_gun,
                ),
            ))
        elif h.kapsam == "kategori" and h.oran < 60 and kalan_gun <= 8 and h.kalan > 0:
            out.append(Bildirim(
                tur="motivasyon", grup=t("Bu hafta"), ikon="bulb",
                baslik=t("{etiket} kategorisinde iyi gidiyorsun", etiket=h.etiket),
                metin=t(
                    "Limitinin altında {kalan} kaldı — bunu yatırımda değerlendirebilirsin.",
                    kalan=para_yaz(h.kalan),
                ),
            ))

    if g:
        y = yatirim_ilerleme(txs, g.hedef_amount)
        if y["oran"] >= 100:
            out.append(Bildirim(
                tur="motivasyon", grup=t("Bugün"), ikon="trophy",
                baslik=t("Yatırım hedefine ulaştın! 🎉"),
                metin=t("Bu ay {tutar} yatırdın.", tutar=para_yaz(y["birikmis"])),
            ))
        elif y["kalan"] > 0:
            out.append(Bildirim(
                tur="motivasyon", grup=t("Bugün"), ikon="target",
                baslik=t("Yatırım hedefin yaklaşıyor"),
                metin=t(
                    "Hedefe {kalan} kaldı, {gun} gün var. Şu ana kadar {birikmis}.",
                    kalan=para_yaz(y["kalan"]), gun=kalan_gun, birikmis=para_yaz(y["birikmis"]),
                ),
            ))

    out.extend(_ozetler(txs, iki_hafta, gh_bas))

    for islem in son_islemler:
        isaret = "+" if islem.direction == "gelir" else "-"
        out.append(Bildirim(
            tur="islem", grup=t("Bu hafta"), ikon="cash",
            baslik=t("Yeni işlem kaydedildi"),
            metin=f"{islem.aciklama} · {kategori_adi(islem.kategori)} · {isaret}{para_yaz(islem.tutar)}",
        ))

    return BildirimYanit(bildirimler=out)


def _harcama(t) -> bool:
    """Özetlerde sayılan harcama: gider, yatırım hariç (yatırım birikimdir)."""
    return t.direction == "gider" and t.tip != "yatirim"


def _ozetler(ay_txs, iki_hafta, gh_bas) -> list[Bildirim]:
    """Bu ayın en çok harcanan kategorisi + geçen haftanın özeti (push özetlerinin uygulama içi hâli)."""
    out: list[Bildirim] = []
    ay = [t for t in ay_txs if _harcama(t)]
    en = _en_cok(ay)
    toplam = sum(t.tutar for t in ay)
    if en and toplam > 0:
        out.append(Bildirim(
            tur="bilgi", grup=t("Özet"), ikon="pie",
            baslik=t("Bu ay en çok harcadığın kategori: {kategori}", kategori=kategori_adi(en[0])),
            metin=t("{tutar} · bu ayki harcamalarının {yuzde}. Toplam {toplam}.",
                    tutar=para_yaz(en[1]), yuzde=yuzde_yaz(en[1] / toplam * 100), toplam=para_yaz(toplam)),
        ))
    giderler = [t for t in iki_hafta if _harcama(t)]
    bu = [t for t in giderler if t.tarih >= gh_bas]
    if bu:
        baslik, govde = haftalik_mesaj(bu, [t for t in giderler if t.tarih < gh_bas])
        satirlar = govde.split("\n")[:-1]  # son satır ("Yeni haftaya iyi başlangıçlar") push'a özgü
        # Push Pazar akşamı biten haftayı "bu hafta" diye anlatır; uygulamada bu, geçen hafta.
        degis = (
            [("than last week", "than the week before"), ("as last week", "as the week before"),
             ("this week", "last week")]
            if aktif_dil() == "en" else
            [("Geçen haftadan", "Önceki haftadan"), ("Geçen haftayla", "Önceki haftayla"), ("Bu hafta", "Geçen hafta")]
        )
        for eski, yeni in degis:
            satirlar = [s.replace(eski, yeni) for s in satirlar]
        out.append(Bildirim(tur="bilgi", grup=t("Özet"), ikon="chart",
                            baslik=baslik.replace("📊 ", ""), metin=" ".join(satirlar)))
    return out
