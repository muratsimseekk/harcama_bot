"""/v1/push — cihaz token kaydı + planlı bildirim tetikleyici (cron)."""
from __future__ import annotations

import logging
from datetime import date, timedelta

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel

from api.deps import CurrentUser
from core import push, repo
from core.config import settings
from core.dates import donem_araligi, hafta_araligi, today
from core.dil import dil_ayarla, t, tam_tutar_yaz, tutar_yaz
from core.summary import hedef_ilerleme
from core.varsayilan_kategoriler import kategori_adi

router = APIRouter(prefix="/v1/push", tags=["push"])
logger = logging.getLogger(__name__)


class TokenIstek(BaseModel):
    token: str
    platform: str | None = None


@router.put("/token")
async def token_kaydet(user_id: CurrentUser, istek: TokenIstek) -> dict:
    try:
        await repo.push_token_upsert(user_id, istek.token, istek.platform)
        return {"ok": True}
    except Exception as e:  # push_tokens tablosu henüz yoksa uygulamayı kırma
        logger.warning("push token kaydedilemedi: %s", e)
        return {"ok": False}


@router.delete("/token")
async def token_sil(istek: TokenIstek) -> dict:
    try:
        await repo.push_token_delete(istek.token)
    except Exception:
        pass
    return {"ok": True}


class RunIstek(BaseModel):
    tur: str = "butce"  # butce | gunluk | haftalik


@router.post("/run")
async def calistir(istek: RunIstek, x_cron_secret: str = Header(default="")) -> dict:
    if not settings.CRON_SECRET or x_cron_secret != settings.CRON_SECRET:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Geçersiz cron sırrı")

    kayitlar = await repo.push_tokens_all()
    kullanici_token: dict[str, list[str]] = {}
    for r in kayitlar:
        kullanici_token.setdefault(r["user_id"], []).append(r["token"])

    dilleri = await repo.profil_dilleri(list(kullanici_token))
    b = today()
    gonderim = 0
    for uid, tokens in kullanici_token.items():
        dil_ayarla(dilleri.get(uid))
        try:
            if istek.tur == "gunluk":
                gonderim += await _gunluk_ozet(uid, tokens, b)
            elif istek.tur == "haftalik":
                gonderim += await _haftalik_ozet(uid, tokens, b)
            else:
                gonderim += await _butce_uyarilari(uid, tokens, b)
        except Exception as e:  # bir kullanıcının hatası diğerlerini durdurmasın
            logger.error("push kullanıcı %s hata: %s", uid, e, exc_info=True)

    return {"tur": istek.tur, "kullanici": len(kullanici_token), "gonderim": gonderim}


async def _butce_uyarilari(uid: str, tokens: list[str], b: date) -> int:
    bas, bit = donem_araligi("month", b)
    txs = await repo.list_period(uid, bas, bit)
    try:
        butceler = await repo.budgets_list(uid)
    except Exception:
        return 0
    donem = f"{b.year}-{b.month:02d}"
    n = 0
    for h in hedef_ilerleme(txs, butceler):
        if h.durum not in ("yaklasti", "asti"):
            continue
        anahtar = f"butce_{h.durum}:{h.kapsam_deger or 'genel'}:{donem}"
        if await repo.bildirim_gonderildi_mi(uid, anahtar):
            continue
        if h.durum == "asti":
            baslik = t("{etiket} limitini aştın", etiket=h.etiket)
            govde = t(
                "{harcanan} / {limit} ₺ · %{oran}",
                harcanan=tutar_yaz(h.harcanan), limit=tutar_yaz(h.limit), oran=round(h.oran),
            )
        else:
            baslik = t("{etiket}: limitin %{oran}'i doldu", etiket=h.etiket, oran=round(h.oran))
            govde = t("{kalan} ₺ kaldı", kalan=tutar_yaz(h.kalan))
        ok, _, olu = await push.expo_push_gonder(tokens, baslik, govde, {"tur": "butce"})
        await _olu_temizle(olu)
        if ok:
            await repo.bildirim_isaretle(uid, anahtar)
            n += 1
    return n


async def _olu_temizle(olu: list[str]) -> None:
    for token in olu:
        try:
            await repo.push_token_delete(token)
        except Exception:
            pass


def _en_cok(giderler) -> tuple[str, float] | None:
    toplamlar: dict[str, float] = {}
    for islem in giderler:
        toplamlar[islem.kategori] = toplamlar.get(islem.kategori, 0.0) + islem.tutar
    return max(toplamlar.items(), key=lambda kv: kv[1]) if toplamlar else None


def gunluk_mesaj(bugun, ay_giderleri, butceler) -> tuple[str, str]:
    """Günlük özet bildirimi (başlık, gövde). `bugun`/`ay_giderleri`: gider işlemleri."""
    toplam = sum(t.tutar for t in bugun)
    satirlar = [t("Bugün {adet} harcama, toplam {toplam} ₺.", adet=len(bugun), toplam=tam_tutar_yaz(toplam))]
    en = _en_cok(bugun)
    if en and len(bugun) > 1:
        satirlar.append(t("En çok: {kategori} ({tutar} ₺)", kategori=kategori_adi(en[0]), tutar=tam_tutar_yaz(en[1])))
    genel = next((b for b in butceler if b.kapsam == "genel"), None)
    ay_toplam = sum(t.tutar for t in ay_giderleri)
    if genel:
        kalan = genel.limit_amount - ay_toplam
        satirlar.append(
            t("Bu ay bütçende {kalan} ₺ kaldı 💪", kalan=tam_tutar_yaz(kalan)) if kalan > 0
            else t("Aylık bütçeni {asim} ₺ aştın ⚠️", asim=tam_tutar_yaz(-kalan))
        )
    else:
        satirlar.append(t("Bu ay toplam {toplam} ₺ harcadın.", toplam=tam_tutar_yaz(ay_toplam)))
    return t("🌙 Bugünün özeti"), "\n".join(satirlar)


def haftalik_mesaj(bu_hafta, gecen_hafta) -> tuple[str, str]:
    """Haftalık özet bildirimi (başlık, gövde). İki liste de gider işlemleri."""
    toplam = sum(t.tutar for t in bu_hafta)
    onceki = sum(t.tutar for t in gecen_hafta)
    satirlar = [t("Bu hafta {adet} harcama, toplam {toplam} ₺.", adet=len(bu_hafta), toplam=tam_tutar_yaz(toplam))]
    if onceki > 0:
        fark = (toplam - onceki) / onceki * 100
        if fark <= -5:
            satirlar.append(t("Geçen haftadan %{oran} daha az 👏", oran=round(-fark)))
        elif fark >= 5:
            satirlar.append(t("Geçen haftadan %{oran} daha fazla.", oran=round(fark)))
        else:
            satirlar.append(t("Geçen haftayla hemen hemen aynı."))
    en = _en_cok(bu_hafta)
    if en:
        satirlar.append(t("En çok: {kategori} ({tutar} ₺)", kategori=kategori_adi(en[0]), tutar=tam_tutar_yaz(en[1])))
    satirlar.append(t("Yeni haftaya iyi başlangıçlar ✨"))
    return t("📊 Haftan nasıl geçti?"), "\n".join(satirlar)


async def _gunluk_ozet(uid: str, tokens: list[str], b: date) -> int:
    anahtar = f"gunluk:{b.isoformat()}"
    if await repo.bildirim_gonderildi_mi(uid, anahtar):
        return 0
    ay_bas, _ = donem_araligi("month", b)
    ay = [t for t in await repo.list_period(uid, ay_bas, b) if t.direction == "gider"]
    bugun = [t for t in ay if t.tarih == b]
    if not bugun:
        return 0
    try:
        butceler = await repo.budgets_list(uid)
    except Exception:
        butceler = []
    baslik, govde = gunluk_mesaj(bugun, ay, butceler)
    ok, _, olu = await push.expo_push_gonder(tokens, baslik, govde, {"tur": "gunluk"})
    await _olu_temizle(olu)
    if ok:
        await repo.bildirim_isaretle(uid, anahtar)
        return 1
    return 0


async def _haftalik_ozet(uid: str, tokens: list[str], b: date) -> int:
    # Pazar akşamı çalışır → biten haftanın (Pazartesi–bugün) özeti. Başka gün çalıştırılırsa
    # bir önceki tam haftayı özetler.
    hafta_gunu = b if b.weekday() == 6 else b - timedelta(days=7)
    bas, bit = hafta_araligi(hafta_gunu)
    anahtar = f"haftalik:{bas.isoformat()}"
    if await repo.bildirim_gonderildi_mi(uid, anahtar):
        return 0
    iki_hafta = [
        t for t in await repo.list_period(uid, bas - timedelta(days=7), bit) if t.direction == "gider"
    ]
    bu_hafta = [t for t in iki_hafta if t.tarih >= bas]
    if not bu_hafta:
        return 0
    gecen_hafta = [t for t in iki_hafta if t.tarih < bas]
    baslik, govde = haftalik_mesaj(bu_hafta, gecen_hafta)
    ok, _, olu = await push.expo_push_gonder(tokens, baslik, govde, {"tur": "haftalik"})
    await _olu_temizle(olu)
    if ok:
        await repo.bildirim_isaretle(uid, anahtar)
        return 1
    return 0
