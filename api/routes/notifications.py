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
from core.dates import donem_araligi, hafta_araligi, today, turkce_tutar, yuzde
from core.summary import hedef_ilerleme, yatirim_ilerleme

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
                    tur="motivasyon", grup="Bugün", ikon="trophy",
                    baslik=f"{h.etiket} hedefine ulaştın! 🎉",
                    metin=f"Bu ay {turkce_tutar(h.harcanan)} ₺ · hedefin {turkce_tutar(h.limit)} ₺.",
                ))
            continue
        if h.durum == "asti":
            out.append(Bildirim(
                tur="uyari", grup="Bugün", ikon="alert",
                baslik=f"{h.etiket} limitini aştın",
                metin=(f"{turkce_tutar(h.harcanan)} ₺ harcadın, limit {turkce_tutar(h.limit)} ₺. "
                       f"Ay sonuna {kalan_gun} gün var."),
            ))
        elif h.durum == "yaklasti":
            out.append(Bildirim(
                tur="uyari", grup="Bugün", ikon="alert",
                baslik=f"{h.etiket} limitinin {yuzde(h.oran)} doldu",
                metin=(f"{turkce_tutar(h.kalan)} ₺ kaldı. Ay sonuna {kalan_gun} gün var, "
                       f"biraz yavaşlamakta fayda var."),
            ))
        elif h.kapsam == "kategori" and h.oran < 60 and kalan_gun <= 8 and h.kalan > 0:
            out.append(Bildirim(
                tur="motivasyon", grup="Bu hafta", ikon="bulb",
                baslik=f"{h.etiket}'de iyi gidiyorsun",
                metin=(f"Limitinin altında {turkce_tutar(h.kalan)} ₺ kaldı — "
                       f"bunu yatırımda değerlendirebilirsin."),
            ))

    if g:
        y = yatirim_ilerleme(txs, g.hedef_amount)
        if y["oran"] >= 100:
            out.append(Bildirim(
                tur="motivasyon", grup="Bugün", ikon="trophy",
                baslik="Yatırım hedefine ulaştın! 🎉",
                metin=f"Bu ay {turkce_tutar(y['birikmis'])} ₺ yatırdın.",
            ))
        elif y["kalan"] > 0:
            out.append(Bildirim(
                tur="motivasyon", grup="Bugün", ikon="target",
                baslik="Yatırım hedefin yaklaşıyor",
                metin=(f"Hedefe {turkce_tutar(y['kalan'])} ₺ kaldı, {kalan_gun} gün var. "
                       f"Şu ana kadar {turkce_tutar(y['birikmis'])} ₺."),
            ))

    out.extend(_ozetler(txs, iki_hafta, gh_bas))

    for t in son_islemler:
        isaret = "+" if t.direction == "gelir" else "-"
        out.append(Bildirim(
            tur="islem", grup="Bu hafta", ikon="cash",
            baslik="Yeni işlem kaydedildi",
            metin=f"{t.aciklama} · {t.kategori} · {isaret}{turkce_tutar(t.tutar)} ₺",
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
            tur="bilgi", grup="Özet", ikon="pie",
            baslik=f"Bu ay en çok harcadığın kategori: {en[0]}",
            metin=(f"{turkce_tutar(en[1])} ₺ · bu ayki harcamalarının {yuzde(en[1] / toplam * 100)}. "
                   f"Toplam {turkce_tutar(toplam)} ₺."),
        ))
    giderler = [t for t in iki_hafta if _harcama(t)]
    bu = [t for t in giderler if t.tarih >= gh_bas]
    if bu:
        baslik, govde = haftalik_mesaj(bu, [t for t in giderler if t.tarih < gh_bas])
        satirlar = govde.split("\n")[:-1]  # son satır ("Yeni haftaya iyi başlangıçlar") push'a özgü
        # Push Pazar akşamı biten haftayı "bu hafta" diye anlatır; uygulamada bu, geçen hafta.
        satirlar = [s.replace("Geçen haftadan", "Önceki haftadan").replace("Bu hafta", "Geçen hafta")
                    for s in satirlar]
        out.append(Bildirim(tur="bilgi", grup="Özet", ikon="chart",
                            baslik=baslik.replace("📊 ", ""), metin=" ".join(satirlar)))
    return out
