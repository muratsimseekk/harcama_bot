"""Supabase veri erişim katmanı. Tek veri kaynağı: `transactions` tablosu.

supabase-py senkron; çağrılar `asyncio.to_thread` ile sarılır.
"""
from __future__ import annotations

import asyncio
import logging
import secrets
import threading
from collections.abc import Callable
from datetime import date
from typing import TypeVar

import httpx
from supabase import Client, create_client

from core.config import settings
from core.dates import now
from core.models import (
    Budget,
    Candidate,
    Category,
    Goal,
    HaneUye,
    HaneUyelik,
    Household,
    Transaction,
)
from core.varsayilan_kategoriler import VARSAYILAN_KATEGORILER, varsayilan_kategoriler

logger = logging.getLogger(__name__)

# Thread başına AYRI istemci: supabase-py'nin senkron httpx istemcisi (HTTP/2) thread-safe
# değil. Çağrılar asyncio.to_thread + gather ile paralel koşunca tek paylaşılan istemcide
# HTTP/2 akışları karışıyordu (Sentry: h2 "KeyError: <akış no>", "LocalProtocolError:
# Invalid input StreamInputs.SEND_HEADERS"). Thread havuzu sınırlı → istemci sayısı da.
_yerel = threading.local()


def _db() -> Client:
    client = getattr(_yerel, "client", None)
    if client is None:
        if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_KEY:
            raise RuntimeError("SUPABASE_URL / SUPABASE_SERVICE_KEY tanımlı değil")
        client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
        _yerel.client = client
    return client


_T = TypeVar("_T")

# Supabase boşta kalan HTTP/2 bağlantısını kapatınca httpx "Server disconnected"
# fırlatıyor (postgrest'in kendi retry'ı yalnız 503/520'de devreye giriyor).
_GECICI_HTTP = (
    httpx.RemoteProtocolError,
    httpx.ConnectError,
    httpx.ConnectTimeout,
    httpx.ReadError,
    httpx.WriteError,
    httpx.PoolTimeout,
)


async def _call(fn: Callable[[], _T], *, deneme: int = 3) -> _T:
    """Senkron repo çağrısını thread'de çalıştırır; geçici bağlantı hatasında yeniden dener."""
    for i in range(deneme):
        try:
            return await asyncio.to_thread(fn)
        except _GECICI_HTTP:
            if i == deneme - 1:
                raise
            logger.warning("repo çağrısı geçici hata, yeniden deneniyor (%d/%d)", i + 1, deneme - 1)
            await asyncio.sleep(0.4 * (i + 1))
    raise AssertionError("ulaşılamaz")


# --------------------------------------------------------------------------- #
# transactions
# --------------------------------------------------------------------------- #
async def add(aday: Candidate, user_id: str) -> Transaction:
    occurred_at = now() if aday.tarih == now().date() else None
    row = aday.to_row(user_id, occurred_at)

    def _run() -> dict:
        res = _db().table("transactions").insert(row).execute()
        return res.data[0]

    return Transaction.from_row(await _call(_run))


async def add_many(adaylar: list[Candidate], user_id: str) -> list[Transaction]:
    n = now()
    rows = [
        a.to_row(user_id, n if a.tarih == n.date() else None)
        for a in adaylar
    ]

    def _run() -> list[dict]:
        res = _db().table("transactions").insert(rows).execute()
        return res.data

    return [Transaction.from_row(r) for r in await _call(_run)]


async def get(tx_id: str) -> Transaction | None:
    def _run() -> dict | None:
        res = (
            _db().table("transactions")
            .select("*")
            .eq("id", tx_id)
            .is_("deleted_at", "null")
            .limit(1)
            .execute()
        )
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Transaction.from_row(r) if r else None


async def update(tx_id: str, alanlar: dict) -> Transaction | None:
    """alanlar: {'amount': .., 'category': .., 'type': .., 'direction': .., 'occurred_on': ..}"""
    if not alanlar:
        return await get(tx_id)
    alanlar = {**alanlar, "updated_at": now().isoformat()}

    def _run() -> dict | None:
        res = _db().table("transactions").update(alanlar).eq("id", tx_id).execute()
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Transaction.from_row(r) if r else None


async def soft_delete(tx_id: str) -> bool:
    def _run() -> bool:
        res = (
            _db().table("transactions")
            .update({"deleted_at": now().isoformat()})
            .eq("id", tx_id)
            .execute()
        )
        return bool(res.data)

    return await _call(_run)


async def get_silinen_dahil(tx_id: str) -> tuple[Transaction, bool] | None:
    """Kayıt + silinmiş mi (geri al için)."""
    def _run() -> dict | None:
        res = _db().table("transactions").select("*").eq("id", tx_id).limit(1).execute()
        return res.data[0] if res.data else None

    r = await _call(_run)
    return (Transaction.from_row(r), r.get("deleted_at") is not None) if r else None


async def geri_al(tx_id: str) -> Transaction | None:
    """Yumuşak silmeyi geri alır."""
    def _run() -> dict | None:
        res = (
            _db().table("transactions")
            .update({"deleted_at": None, "updated_at": now().isoformat()})
            .eq("id", tx_id).execute()
        )
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Transaction.from_row(r) if r else None


def _kullanici_filtresi(q, user_id: str | list[str]):
    """Tek kullanıcı → .eq; birden çok (hane) → .in_."""
    if isinstance(user_id, str):
        return q.eq("user_id", user_id)
    return q.in_("user_id", list(user_id))


async def list_recent(user_id: str | list[str], n: int = 5) -> list[Transaction]:
    def _run() -> list[dict]:
        q = _db().table("transactions").select("*")
        q = _kullanici_filtresi(q, user_id)
        # Önce işlem tarihi, sonra saati. Yalnız created_at'e göre sıralanınca
        # tek seferde eklenen "market (bugün), dün benzin" gibi kayıtlar aynı
        # created_at'i paylaşıp rastgele sıralanıyordu — dünkü kayıt başa geçiyordu.
        # occurred_at yalnız bugünün kayıtlarında dolu; null olanlar sona.
        return (
            q.is_("deleted_at", "null")
            .order("occurred_on", desc=True)
            .order("occurred_at", desc=True, nullsfirst=False)
            .order("created_at", desc=True)
            # Son eşitlik kırıcı: aynı gün + aynı created_at'li kayıtlar (toplu ekleme) Postgres'te
            # fiziksel sıraya göre dizilir; UPDATE (ör. geri al) satırı sona taşıdığı için geri
            # getirilen kayıt listeden düşüyordu. id ile sıra her sorguda aynı.
            .order("id", desc=True)
            .limit(n)
            .execute()
            .data
        )

    return [Transaction.from_row(r) for r in await _call(_run)]


_SAYFA = 1000


async def list_period(
    user_id: str | list[str],
    baslangic: date,
    bitis: date,
    *,
    direction: str | None = None,
    tip: str | None = None,
    kategoriler: list[str] | None = None,
) -> list[Transaction]:
    def _sorgu():
        q = _db().table("transactions").select("*")
        q = _kullanici_filtresi(q, user_id)
        q = (
            q.is_("deleted_at", "null")
            .gte("occurred_on", baslangic.isoformat())
            .lte("occurred_on", bitis.isoformat())
        )
        if direction and direction != "hepsi":
            q = q.eq("direction", direction)
        if tip and tip != "hepsi":
            q = q.eq("type", tip)
        if kategoriler:
            q = q.in_("category", kategoriler)
        return q.order("occurred_on", desc=False).order("id", desc=False)

    def _run() -> list[dict]:
        # Sayfalı: PostgREST tek yanıtta en çok 1000 satır döner; yıllık/dışa aktarmada
        # yoğun kullanıcıda kayıtlar sessizce eksik kalıyordu. id ikincil sıra → sayfalar kaymaz.
        # Her sayfa yeni sorgu: builder değişken, aynı nesneye tekrar range/order eklenmesin.
        satirlar: list[dict] = []
        bas = 0
        while True:
            parca = _sorgu().range(bas, bas + _SAYFA - 1).execute().data
            satirlar.extend(parca)
            if len(parca) < _SAYFA:
                return satirlar
            bas += _SAYFA

    return [Transaction.from_row(r) for r in await _call(_run)]


async def donem_toplamlari(
    user_id: str | list[str], baslangic: date, bitis: date,
    cevir: Callable[[date, float], float] | None = None,
) -> tuple[float, float]:
    """Dönemin (gelir, gider) toplamı. Sayfalı: PostgREST tek yanıtta en çok 1000 satır döndürür,
    uzun dönemde toplam sessizce eksik çıkmasın. `cevir(tarih, tutar)` verilirse her satır
    önce çevrilir (döviz gösterimi: kendi gününün kuruyla)."""
    def _run() -> tuple[float, float]:
        gelir = gider = 0.0
        bas = 0
        while True:
            q = _db().table("transactions").select("direction,amount,occurred_on")
            satirlar = (
                _kullanici_filtresi(q, user_id)
                .is_("deleted_at", "null")
                .gte("occurred_on", baslangic.isoformat())
                .lte("occurred_on", bitis.isoformat())
                .order("id")
                .range(bas, bas + 999)
                .execute()
                .data
            )
            for r in satirlar:
                tutar = float(r.get("amount") or 0)
                if cevir is not None:
                    tutar = cevir(date.fromisoformat(r["occurred_on"]), tutar)
                if r.get("direction") == "gelir":
                    gelir += tutar
                else:
                    gider += tutar
            if len(satirlar) < 1000:
                return round(gelir, 2), round(gider, 2)
            bas += 1000

    return await _call(_run)


async def gecmis_kategorili_kayitlar(user_id: str, n: int = 500) -> list[dict]:
    """Kullanıcının son kayıtları (en yeni önce) — geçmişe göre kategori önerisi için.
    Hane havuzu değil: başkasının kategorileme alışkanlığı öğrenilmez."""
    def _run() -> list[dict]:
        return (
            _db().table("transactions")
            .select("description,category,type,direction")
            .eq("user_id", user_id)
            .is_("deleted_at", "null")
            .order("created_at", desc=True)
            .limit(n)
            .execute()
            .data
        )

    return await _call(_run)


# --------------------------------------------------------------------------- #
# pending_transactions (onay akışı — restart'a dayanır)
# --------------------------------------------------------------------------- #
async def pending_create(user_id: str, chat_id: int, message_id: int, payload: dict) -> str:
    def _run() -> str:
        res = _db().table("pending_transactions").insert({
            "user_id": user_id,
            "chat_id": chat_id,
            "message_id": message_id,
            "payload": payload,
        }).execute()
        return res.data[0]["id"]

    return await _call(_run)


async def pending_get(pending_id: str) -> dict | None:
    def _run() -> dict | None:
        res = (
            _db().table("pending_transactions")
            .select("*").eq("id", pending_id).limit(1).execute()
        )
        return res.data[0] if res.data else None

    return await _call(_run)


async def pending_delete(pending_id: str) -> None:
    def _run() -> None:
        _db().table("pending_transactions").delete().eq("id", pending_id).execute()

    await _call(_run)


async def pending_set_message(pending_id: str, chat_id: int, message_id: int) -> None:
    def _run() -> None:
        _db().table("pending_transactions").update(
            {"chat_id": chat_id, "message_id": message_id}
        ).eq("id", pending_id).execute()

    await _call(_run)


# --------------------------------------------------------------------------- #
# categories (düzenlenebilir kategori sistemi)
# --------------------------------------------------------------------------- #
# Mobil uygulama paletiyle aynı sıra (mobile/lib/theme.ts PALET) — kategori
# renkleri hem grafikte hem listede tutarlı görünsün.
PALET = [
    "#D97757", "#C15F3C", "#7A9E7E", "#61758A", "#C99A4E", "#9B8FB0",
    "#A56E5A", "#6E8B8A", "#B0894B", "#5F8A6B", "#8C6D9C", "#7C8B3E",
]

async def categories_list(user_id: str, *, only_active: bool = True) -> list[Category]:
    def _run() -> list[dict]:
        q = _db().table("categories").select("*").eq("user_id", user_id)
        if only_active:
            q = q.eq("is_active", True)
        return q.order("type").order("sort_order").order("name").execute().data

    return [Category.from_row(r) for r in await _call(_run)]


async def category_create(
    user_id: str, name: str, tip: str, color: str | None = None,
    keywords: list[str] | None = None,
) -> Category:
    row = {
        "user_id": user_id,
        "name": name.strip(),
        "type": tip,
        "color": color or PALET[abs(hash(name)) % len(PALET)],
        "keywords": keywords or [],
    }

    def _run() -> dict:
        return _db().table("categories").insert(row).execute().data[0]

    return Category.from_row(await _call(_run))


async def category_get(cat_id: str) -> Category | None:
    def _run() -> dict | None:
        res = _db().table("categories").select("*").eq("id", cat_id).limit(1).execute()
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Category.from_row(r) if r else None


async def category_update(cat_id: str, alanlar: dict) -> Category | None:
    if not alanlar:
        return await category_get(cat_id)
    alanlar = {**alanlar, "updated_at": now().isoformat()}

    def _run() -> dict | None:
        res = _db().table("categories").update(alanlar).eq("id", cat_id).execute()
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Category.from_row(r) if r else None


async def category_delete(cat_id: str) -> bool:
    def _run() -> bool:
        res = _db().table("categories").delete().eq("id", cat_id).execute()
        return bool(res.data)

    return await _call(_run)


async def categories_seed(user_id: str, tipler: list[str] | None = None) -> int:
    """Kullanıcının hiç kategorisi yoksa: seçili bölümlerin varsayılan listesi +
    geçmiş işlemlerdeki kategoriler. Var olanı bozmaz (idempotent).

    `tipler` verilirse yalnız o bölümler seed'lenir (örn. yeni kullanıcıya sadece
    "kisisel"). None → hepsi.
    """
    izin = set(tipler) if tipler is not None else set(VARSAYILAN_KATEGORILER)
    varsayilanlar = varsayilan_kategoriler()

    def _run() -> int:
        db = _db()
        mevcut = db.table("categories").select("id").eq("user_id", user_id).limit(1).execute()
        if mevcut.data:
            return 0

        # geçmiş işlemlerdeki (kategori, tip) çiftleri
        gecmis: dict[str, str] = {}
        bas = 0
        while True:
            res = (
                db.table("transactions")
                .select("category,type")
                .eq("user_id", user_id).eq("direction", "gider")
                .range(bas, bas + 999).execute()
            )
            for r in res.data:
                ad = (r.get("category") or "").strip()
                if ad:
                    gecmis.setdefault(ad, r.get("type") or "kisisel")
            if len(res.data) < 1000:
                break
            bas += 1000

        satirlar: list[dict] = []
        eklendi: set[tuple[str, str]] = set()  # (tip, ad.lower()) — bölüm bazlı benzersiz
        for tip, ogeler in varsayilanlar.items():
            if tip not in izin:
                continue
            for i, oge in enumerate(ogeler):
                ad = oge["name"]
                anahtar = (tip, ad.lower())
                if anahtar in eklendi:
                    continue
                eklendi.add(anahtar)
                satirlar.append({
                    "user_id": user_id, "name": ad, "type": tip,
                    "color": PALET[len(satirlar) % len(PALET)], "sort_order": i,
                    "keywords": list(oge.get("keywords", [])),
                })
        for ad, tip in gecmis.items():
            tip = tip if tip in VARSAYILAN_KATEGORILER else "kisisel"
            if tip not in izin:
                continue
            anahtar = (tip, ad.lower())
            if anahtar in eklendi:
                continue
            eklendi.add(anahtar)
            satirlar.append({
                "user_id": user_id, "name": ad, "type": tip,
                "color": PALET[len(satirlar) % len(PALET)], "sort_order": 50,
                # toplu insert'te eksik kolon NULL gider (varsayılan değil) → NOT NULL ihlali
                "keywords": [],
            })

        if not satirlar:
            return 0
        db.table("categories").insert(satirlar).execute()
        return len(satirlar)

    return await _call(_run)


async def category_seed_tip(user_id: str, tip: str) -> int:
    """Bir bölümün varsayılan kategorilerinden kullanıcıda henüz olmayanları ekler.
    Kullanıcı sonradan "İşletme bölümü ekle" dediğinde çağrılır. Eklenen sayıyı döndürür.
    """
    if tip not in VARSAYILAN_KATEGORILER:
        return 0
    ogeler = varsayilan_kategoriler()[tip]

    def _run() -> int:
        db = _db()
        mevcut = {
            (r.get("name") or "").lower()
            for r in db.table("categories").select("name")
            .eq("user_id", user_id).eq("type", tip).execute().data
        }
        satirlar: list[dict] = []
        for i, oge in enumerate(ogeler):
            if oge["name"].lower() in mevcut:
                continue
            satirlar.append({
                "user_id": user_id, "name": oge["name"], "type": tip,
                "color": PALET[i % len(PALET)], "sort_order": i,
                "keywords": list(oge.get("keywords", [])),
            })
        if not satirlar:
            return 0
        db.table("categories").insert(satirlar).execute()
        return len(satirlar)

    return await _call(_run)


# --------------------------------------------------------------------------- #
# budgets & goals (bütçe / hedef)
# --------------------------------------------------------------------------- #
async def budgets_list(user_id: str) -> list[Budget]:
    def _run() -> list[dict]:
        return (
            _db().table("budgets").select("*").eq("user_id", user_id)
            .order("kapsam").execute().data
        )

    return [Budget.from_row(r) for r in await _call(_run)]


async def budget_get(bid: str) -> Budget | None:
    def _run() -> dict | None:
        res = _db().table("budgets").select("*").eq("id", bid).limit(1).execute()
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Budget.from_row(r) if r else None


async def budget_upsert(
    user_id: str, kapsam: str, kapsam_deger: str | None, limit_amount: float, tur: str = "limit",
) -> Budget:
    """Kapsam başına tek satır: varsa güncelle, yoksa ekle.

    (budgets tablosundaki benzersizlik `coalesce(kapsam_deger,'')` ifade indeksi
    olduğu için PostgREST `on_conflict` kullanılamıyor — elle upsert.)
    """
    tutar = round(float(limit_amount), 2)

    def _run() -> dict:
        db = _db()
        q = db.table("budgets").select("*").eq("user_id", user_id).eq("kapsam", kapsam)
        q = q.is_("kapsam_deger", "null") if kapsam_deger is None else q.eq("kapsam_deger", kapsam_deger)
        mevcut = q.limit(1).execute().data
        # `tur` sütunu (schema_budgets_tur.sql) yoksa limitler yine yazılabilsin: yalnız hedefte
        # ya da sütun zaten varsa gönder.
        tur_alani = {"tur": tur} if tur != "limit" or (mevcut and "tur" in mevcut[0]) else {}
        if mevcut:
            return (
                db.table("budgets")
                .update({"limit_amount": tutar, "updated_at": now().isoformat(), **tur_alani})
                .eq("id", mevcut[0]["id"])
                .execute().data[0]
            )
        return (
            db.table("budgets")
            .insert({
                "user_id": user_id, "kapsam": kapsam,
                "kapsam_deger": kapsam_deger, "limit_amount": tutar, **tur_alani,
            })
            .execute().data[0]
        )

    return Budget.from_row(await _call(_run))


async def budget_delete(bid: str) -> bool:
    def _run() -> bool:
        return bool(_db().table("budgets").delete().eq("id", bid).execute().data)

    return await _call(_run)


async def goal_get(user_id: str, tip: str = "yatirim") -> Goal | None:
    def _run() -> dict | None:
        res = (
            _db().table("goals").select("*")
            .eq("user_id", user_id).eq("tip", tip).limit(1).execute()
        )
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Goal.from_row(r) if r else None


async def goal_upsert(user_id: str, hedef_amount: float, tip: str = "yatirim") -> Goal:
    row = {
        "user_id": user_id, "tip": tip, "period": "month",
        "hedef_amount": round(float(hedef_amount), 2), "updated_at": now().isoformat(),
    }

    def _run() -> dict:
        return (
            _db().table("goals")
            .upsert(row, on_conflict="user_id,tip,period")
            .execute().data[0]
        )

    return Goal.from_row(await _call(_run))


async def goal_delete(user_id: str, tip: str = "yatirim") -> bool:
    def _run() -> bool:
        return bool(
            _db().table("goals").delete()
            .eq("user_id", user_id).eq("tip", tip).execute().data
        )

    return await _call(_run)


async def goals_list(user_id: str) -> list[Goal]:
    """Kullanıcının tüm hedefleri — genel yatırım (`yatirim`) + alt hedefler (`yatirim:<kategori>`)."""
    def _run() -> list[dict]:
        return _db().table("goals").select("*").eq("user_id", user_id).execute().data or []

    return [Goal.from_row(r) for r in await _call(_run)]


async def goal_rename(user_id: str, eski_tip: str, yeni_tip: str) -> None:
    def _run() -> None:
        (
            _db().table("goals").update({"tip": yeni_tip, "updated_at": now().isoformat()})
            .eq("user_id", user_id).eq("tip", eski_tip).execute()
        )

    await _call(_run)


# --------------------------------------------------------------------------- #
# push_tokens & notifications_sent (bildirim altyapısı)
# --------------------------------------------------------------------------- #
async def push_token_upsert(user_id: str, token: str, platform: str | None) -> None:
    def _run() -> None:
        _db().table("push_tokens").upsert(
            {"user_id": user_id, "token": token, "platform": platform,
             "updated_at": now().isoformat()},
            on_conflict="token",
        ).execute()

    await _call(_run)


async def push_token_delete(token: str) -> None:
    def _run() -> None:
        _db().table("push_tokens").delete().eq("token", token).execute()

    await _call(_run)


async def profil_dil_yaz(user_id: str, dil: str, para: str | None = None, saat_dilimi: str | None = None) -> bool:
    """Dil, para birimi ve saat dilimi tercihini yazar. Yeni kolonlar yoksa (scripts/schema_dil.sql)
    yalnız dili, o da yoksa hiçbirini yazmaz ve False döner."""
    def _run() -> bool:
        tam = {"dil": dil}
        if para:
            tam["para_birimi"] = para
        if saat_dilimi:
            tam["saat_dilimi"] = saat_dilimi
        for veri in (tam, {"dil": dil}):
            try:
                _db().table("profiles").update(veri).eq("id", user_id).execute()
                return True
            except Exception as e:
                logger.warning("tercih yazılamadı (%s): %s", list(veri), e)
        return False

    return await _call(_run)


async def hesap_parasi(user_id: str) -> str | None:
    """Hesabın para birimi: profilde kayıtlıysa o; değilse kullanıcının son kaydının parası
    (İngilizce sürümden önceki kullanıcıların hepsi TL); hiç kaydı yoksa ya da okunamazsa None.

    Uygulama cihazın diline göre tahmin ettiği paranın yerine bunu koyar: telefonu İngilizce olan
    bir TL kullanıcısı güncellemeden sonra kayıtlarını "$" ile görmesin.
    """
    def _run() -> str | None:
        db = _db()
        try:
            r = db.table("profiles").select("para_birimi").eq("id", user_id).limit(1).execute().data
            if r and r[0].get("para_birimi"):
                return r[0]["para_birimi"]
        except Exception as e:  # kolon yoksa (scripts/schema_dil.sql) kayıtlara bak
            logger.warning("hesap parası profilden okunamadı: %s", e)
        try:
            r = (
                db.table("transactions").select("currency").eq("user_id", user_id)
                .order("created_at", desc=True).limit(1).execute().data
            )
        except Exception as e:
            logger.warning("hesap parası kayıtlardan okunamadı: %s", e)
            return None
        return (r[0].get("currency") or "TRY") if r else None

    try:  # /v1/me bunun yüzünden asla düşmesin
        return await _call(_run)
    except Exception as e:
        logger.warning("hesap parası alınamadı: %s", e)
        return None


async def profil_dilleri(user_ids: list[str]) -> dict[str, dict]:
    """{kullanıcı: {"dil", "para"}}. Kolon yoksa boş döner; bildirimler Türkçe ve TL gider."""
    def _run() -> dict[str, dict]:
        if not user_ids:
            return {}
        for kolonlar in ("id,dil,para_birimi", "id,dil"):
            try:
                satirlar = _db().table("profiles").select(kolonlar).in_("id", user_ids).execute().data
                break
            except Exception as e:
                logger.warning("tercihler okunamadı (%s): %s", kolonlar, e)
        else:
            return {}
        return {r["id"]: {"dil": r.get("dil"), "para": r.get("para_birimi")} for r in satirlar}

    return await _call(_run)


async def push_tokens_all() -> list[dict]:
    """Tüm kayıtlı token'lar (cron için). [{user_id, token, platform}]"""
    def _run() -> list[dict]:
        try:
            return _db().table("push_tokens").select("user_id,token,platform").execute().data
        except Exception:
            return []

    return await _call(_run)


async def bildirim_gonderildi_mi(user_id: str, anahtar: str) -> bool:
    def _run() -> bool:
        res = (
            _db().table("notifications_sent").select("anahtar")
            .eq("user_id", user_id).eq("anahtar", anahtar).limit(1).execute()
        )
        return bool(res.data)

    return await _call(_run)


async def bildirim_isaretle(user_id: str, anahtar: str) -> None:
    def _run() -> None:
        _db().table("notifications_sent").upsert(
            {"user_id": user_id, "anahtar": anahtar, "gonderildi_at": now().isoformat()},
            on_conflict="user_id,anahtar",
        ).execute()

    await _call(_run)


# --------------------------------------------------------------------------- #
# households (hane / aile paylaşımı)
# --------------------------------------------------------------------------- #
_KOD_ALFABE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # I, O, 0, 1 yok


def _kod_uret(n: int = 6) -> str:
    return "".join(secrets.choice(_KOD_ALFABE) for _ in range(n))


async def hane_uyeligi(user_id: str) -> HaneUyelik | None:
    """Kullanıcının hane üyeliği (hane bilgisi + kendi rolü) ya da None.
    Tablolar henüz yoksa / hata olursa None döner (havuzlama devre dışı, güvenli)."""
    def _run() -> HaneUyelik | None:
        db = _db()
        m = (
            db.table("household_members").select("household_id,rol")
            .eq("user_id", user_id).limit(1).execute()
        )
        if not m.data:
            return None
        hid = m.data[0]["household_id"]
        h = db.table("households").select("*").eq("id", hid).limit(1).execute()
        if not h.data:
            return None
        r = h.data[0]
        return HaneUyelik(
            household_id=hid, ad=r.get("ad", ""), kod=r.get("kod", ""),
            owner_id=r.get("owner_id", ""), rol=m.data[0]["rol"],
        )

    try:
        return await _call(_run)
    except Exception:
        logger.warning("hane_uyeligi sorgusu başarısız (tablo yok?) → None")
        return None


async def hane_uyeleri(household_id: str) -> list[HaneUye]:
    def _run() -> list[dict]:
        return (
            _db().table("household_members").select("user_id,ad,rol")
            .eq("household_id", household_id).order("joined_at").execute().data
        )

    return [HaneUye.from_row(r) for r in await _call(_run)]


async def hane_uye_idleri(household_id: str) -> list[str]:
    def _run() -> list[str]:
        rows = (
            _db().table("household_members").select("user_id")
            .eq("household_id", household_id).execute().data
        )
        return [r["user_id"] for r in rows]

    return await _call(_run)


async def hane_olustur(user_id: str, ad: str, uye_adi: str) -> Household:
    def _run() -> dict:
        db = _db()
        for _ in range(6):
            kod = _kod_uret()
            try:
                h = db.table("households").insert(
                    {"ad": ad.strip(), "kod": kod, "owner_id": user_id}
                ).execute().data[0]
                break
            except Exception:
                continue
        else:
            raise RuntimeError("Hane kodu üretilemedi")
        db.table("household_members").insert(
            {"household_id": h["id"], "user_id": user_id,
             "ad": uye_adi.strip() or "Üye", "rol": "owner"}
        ).execute()
        return h

    return Household.from_row(await _call(_run))


async def hane_kod_ile_bul(kod: str) -> Household | None:
    def _run() -> dict | None:
        res = (
            _db().table("households").select("*")
            .eq("kod", kod.strip().upper()).limit(1).execute()
        )
        return res.data[0] if res.data else None

    r = await _call(_run)
    return Household.from_row(r) if r else None


async def hane_katil(user_id: str, household_id: str, uye_adi: str) -> None:
    """Üye ekler. `ux_hh_one_per_user` çakışması → exception (route 409'a çevirir)."""
    def _run() -> None:
        _db().table("household_members").insert(
            {"household_id": household_id, "user_id": user_id,
             "ad": uye_adi.strip() or "Üye", "rol": "editor"}
        ).execute()

    await _call(_run)


async def hane_ad_guncelle(household_id: str, ad: str) -> None:
    def _run() -> None:
        _db().table("households").update({"ad": ad.strip()}).eq("id", household_id).execute()

    await _call(_run)


async def hane_kod_yenile(household_id: str) -> str:
    def _run() -> str:
        db = _db()
        for _ in range(6):
            kod = _kod_uret()
            try:
                db.table("households").update({"kod": kod}).eq("id", household_id).execute()
                return kod
            except Exception:
                continue
        raise RuntimeError("Hane kodu üretilemedi")

    return await _call(_run)


async def hane_uye_rol(household_id: str, hedef_user_id: str, rol: str) -> None:
    def _run() -> None:
        (
            _db().table("household_members").update({"rol": rol})
            .eq("household_id", household_id).eq("user_id", hedef_user_id).execute()
        )

    await _call(_run)


async def hane_uye_cikar(household_id: str, hedef_user_id: str) -> None:
    def _run() -> None:
        (
            _db().table("household_members").delete()
            .eq("household_id", household_id).eq("user_id", hedef_user_id).execute()
        )

    await _call(_run)


async def hane_sil(household_id: str) -> None:
    def _run() -> None:
        _db().table("households").delete().eq("id", household_id).execute()

    await _call(_run)


async def profil_plan_guncelle(
    user_id: str, plan: str, plan_bitis: str | None
) -> None:
    """RevenueCat webhook'undan gelen plan/süre bilgisini profiles'a yazar."""
    def _run() -> None:
        (
            _db().table("profiles")
            .update({"plan": plan, "plan_bitis": plan_bitis,
                     "updated_at": now().isoformat()})
            .eq("id", user_id)
            .execute()
        )

    await _call(_run)


# --------------------------------------------------------------------------- #
# Reklam kredisi (Free katman — ödüllü video reklam → günlük kayıt hakkı)
# --------------------------------------------------------------------------- #
async def ad_reward_ekle(user_id: str, transaction_id: str, credited_amount: int) -> None:
    """AdMob SSV doğrulandıktan sonra kredi yazar. `transaction_id` unique index sayesinde
    aynı ödül iki kez yazılmaz (Google'ın SSV retry'ı no-op olur). Tavan YOK — kullanıcı
    istediği kadar reklam izleyip enerji açabilir."""
    def _run() -> None:
        (
            _db().table("ad_rewards")
            .upsert(
                {
                    "user_id": user_id,
                    "ad_network": "admob",
                    "transaction_id": transaction_id,
                    "credited_amount": credited_amount,
                },
                on_conflict="ad_network,transaction_id",
                ignore_duplicates=True,
            )
            .execute()
        )

    await _call(_run)


# --------------------------------------------------------------------------- #
# Hesap silme (KVKK / App Store zorunluluğu)
# --------------------------------------------------------------------------- #
async def kullanici_sil(user_id: str) -> None:
    """Kullanıcının TÜM verisini ve auth kaydını kalıcı olarak siler."""
    def _run() -> None:
        db = _db()
        # Hane: owner ise haneyi sil (cascade üyeleri düşürür), değilse üyelikten çık.
        m = (
            db.table("household_members").select("household_id")
            .eq("user_id", user_id).limit(1).execute()
        )
        if m.data:
            hid = m.data[0]["household_id"]
            h = db.table("households").select("owner_id").eq("id", hid).limit(1).execute()
            if h.data and h.data[0]["owner_id"] == user_id:
                db.table("households").delete().eq("id", hid).execute()
            else:
                db.table("household_members").delete().eq("user_id", user_id).execute()

        for tablo in ("transactions", "categories", "budgets", "goals",
                      "push_tokens", "notifications_sent", "pending_transactions"):
            try:
                db.table(tablo).delete().eq("user_id", user_id).execute()
            except Exception as e:  # tablo yoksa / satır yoksa sürdür
                logger.warning("kullanici_sil %s: %s", tablo, e)

        db.table("profiles").delete().eq("id", user_id).execute()

        # Supabase auth kaydı (yalnız gerçek UUID'ler; dev-bypass id'si auth.users'ta yok)
        try:
            db.auth.admin.delete_user(user_id)
        except Exception as e:
            logger.warning("kullanici_sil auth: %s", e)

    await _call(_run)


# --------------------------------------------------------------------------- #
# kurlar (TCMB günlük döviz kurları — core/kur.py)
# --------------------------------------------------------------------------- #
async def kurlar_aralik(bas: date, bit: date) -> list:
    from core.kur import Kur

    def _run() -> list[dict]:
        return (
            _db().table("kurlar").select("*")
            .gte("tarih", bas.isoformat()).lte("tarih", bit.isoformat())
            .order("tarih").execute().data or []
        )

    return [
        Kur(tarih=date.fromisoformat(r["tarih"]), USD=float(r["usd"]), EUR=float(r["eur"]),
            kaynak=r.get("kaynak") or "tcmb")
        for r in await _call(_run)
    ]


async def kurlar_yaz(kurlar: list) -> None:
    satirlar = [
        {"tarih": k.tarih.isoformat(), "usd": round(k.USD, 6), "eur": round(k.EUR, 6), "kaynak": k.kaynak}
        for k in kurlar
    ]

    def _run() -> None:
        _db().table("kurlar").upsert(satirlar, on_conflict="tarih").execute()

    await _call(_run)


# --------------------------------------------------------------------------- #
# tekrarlayan kayıtlar (kira, fatura, abonelik, maaş …)
# --------------------------------------------------------------------------- #
def _tekrar_satir(r: dict) -> dict:
    return {
        "id": r["id"], "aciklama": r["description"], "tutar": float(r["amount"]),
        "kategori": r.get("category") or "", "tip": r.get("type") or "kisisel",
        "direction": r.get("direction") or "gider", "gun": int(r["day_of_month"]),
        "aktif": bool(r.get("is_active", True)),
        "son_eklenen": date.fromisoformat(r["last_added_on"]) if r.get("last_added_on") else None,
        "baslangic": date.fromisoformat(r["start_on"]),
    }


async def tekrar_listesi(user_id: str, *, yalniz_aktif: bool = False) -> list[dict]:
    def _run() -> list[dict]:
        q = _db().table("recurring").select("*").eq("user_id", user_id)
        if yalniz_aktif:
            q = q.eq("is_active", True)
        return q.order("day_of_month").order("created_at").execute().data

    return [_tekrar_satir(r) for r in await _call(_run)]


async def tekrar_olustur(user_id: str, alanlar: dict) -> dict:
    row = {"user_id": user_id, **alanlar}

    def _run() -> dict:
        return _db().table("recurring").insert(row).execute().data[0]

    return _tekrar_satir(await _call(_run))


async def tekrar_guncelle(user_id: str, kid: str, alanlar: dict) -> dict | None:
    def _run() -> dict | None:
        res = (
            _db().table("recurring").update({**alanlar, "updated_at": now().isoformat()})
            .eq("id", kid).eq("user_id", user_id).execute()
        )
        return res.data[0] if res.data else None

    r = await _call(_run)
    return _tekrar_satir(r) if r else None


async def tekrar_sil(user_id: str, kid: str) -> bool:
    def _run() -> bool:
        return bool(_db().table("recurring").delete().eq("id", kid).eq("user_id", user_id).execute().data)

    return await _call(_run)


async def tekrar_talep(kid: str, eski: date | None, yeni: date | None) -> bool:
    """`last_added_on`'u yalnız hâlâ `eski` ise `yeni` yapar (iyimser kilit): uygulama aynı
    anda iki kez açılıp /isle iki kez gelirse aynı ayın kaydı iki kez eklenmesin."""
    def _run() -> bool:
        deger = yeni.isoformat() if yeni else None
        q = _db().table("recurring").update({"last_added_on": deger, "updated_at": now().isoformat()})
        q = q.eq("id", kid)
        q = q.is_("last_added_on", "null") if eski is None else q.eq("last_added_on", eski.isoformat())
        return bool(q.execute().data)

    return await _call(_run)
