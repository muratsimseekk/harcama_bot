"""Tanıtım videosu hesabını (test-ekran@nimustudio.com) gerçekçi veriyle baştan kurar.

YALNIZ bu hesaba dokunur (demo@ hesabına ASLA). Her çalıştırmada aynı sonucu verir (sabit tohum).
Kişi: "Elif Yılmaz" · Pro · hane "Yılmaz Ailesi" (eşi Mert, sahte üye) · Ocak–bugün çeşitli kayıtlar.

Videodaki kurgu için:
  - Şubat ve Kasım'da AYNI tutarda (10.000 ₺) beyaz eşya → $ görünümünde kur farkı
  - Ana sayfa hane (ortak) görünümü: limitler Elif+Mert toplamına bakar → Market ~%91, Kafe ~%90, Ulaşım rahat
  - Altın/Döviz alt hedefi 12.000 ₺, Kasım'da 2.000 ₺ var → sesle "çeyrek altın 10.000" → hedef tamam
  - "Evcil Hayvan" kategorisi YOK → "kedime mama" kaydında yeni kategori önerisi
Çalıştır:  .venv/Scripts/python scripts/video_hesap_hazirla.py [--bugun 2026-11-19]
"""
from __future__ import annotations

import datetime as dt
import os
import random
import sys
import uuid
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
URL = os.environ["SUPABASE_URL"]
KEY = os.environ["SUPABASE_SERVICE_KEY"]
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
UID = "5766f7c6-a1ec-46c0-945a-e3ed13342865"  # test-ekran@nimustudio.com
EPOSTA = "test-ekran@nimustudio.com"
MERT = str(uuid.UUID("00000000-0000-4000-8000-00000000e17e"))  # hanedeki eş (auth kullanıcısı değil)
AD = "Elif Yılmaz"

arg = sys.argv
BUGUN = dt.date.fromisoformat(arg[arg.index("--bugun") + 1]) if "--bugun" in arg else dt.date.today()
rnd = random.Random(2026)


def rest(method: str, yol: str, **kw) -> httpx.Response:
    r = httpx.request(method, f"{URL}/rest/v1/{yol}", headers={**H, **kw.pop("headers", {})}, timeout=60, **kw)
    if r.status_code >= 300:
        sys.exit(f"{method} {yol} → {r.status_code}: {r.text[:400]}")
    return r


def guvenlik() -> None:
    u = httpx.get(f"{URL}/auth/v1/admin/users/{UID}", headers=H, timeout=30).json()
    if u.get("email") != EPOSTA:
        sys.exit(f"UID beklenen hesap değil: {u.get('email')}")


def kisi() -> None:
    httpx.put(f"{URL}/auth/v1/admin/users/{UID}", headers=H, timeout=30,
              json={"user_metadata": {"ad": AD, "email_verified": True}}).raise_for_status()
    rest("PATCH", f"profiles?id=eq.{UID}", json={"plan": "pro", "plan_bitis": None, "trial_bitis": None})


def kategoriler() -> None:
    rest("DELETE", f"categories?user_id=eq.{UID}&name=ilike.Evcil*")
    mevcut = {k["name"] for k in rest("GET", f"categories?user_id=eq.{UID}&select=name").json()}
    if "Ev Eşyası" not in mevcut:
        rest("POST", "categories", json={"user_id": UID, "name": "Ev Eşyası", "type": "kisisel",
                                         "keywords": ["beyaz eşya", "mobilya", "makine"], "sort_order": 30})


# ------------------------------------------------------------------ işlemler
def tx(gun: dt.date, kategori: str, aciklama: str, tutar: float, tur="kisisel", yon="gider", kim=UID) -> dict:
    return {"user_id": kim, "direction": yon, "type": tur, "category": kategori, "description": aciklama,
            "amount": round(tutar, 2), "currency": "TRY", "occurred_on": gun.isoformat(),
            "occurred_at": f"{gun.isoformat()}T{rnd.randint(8, 21):02d}:{rnd.randint(0, 59):02d}:00+03:00",
            "source": "mobile_voice" if rnd.random() < 0.6 else "mobile_text"}


def gun_sec(yil: int, ay: int, son: int) -> dt.date:
    return dt.date(yil, ay, rnd.randint(1, son))


MARKET = ["Migros", "A101", "BİM", "Şok market", "Manav", "Kasap", "Fırın", "CarrefourSA", "Haftalık market"]
KAFE = ["Kahve", "Starbucks", "Öğle yemeği", "Akşam yemeği", "Pizza", "Kahvaltı", "Döner", "Tatlıcı"]
ULASIM = [("Akaryakıt", 1400, 2100), ("Otopark", 80, 180), ("Taksi", 180, 420), ("Köprü geçişi", 60, 120)]


def islemler() -> list[dict]:
    out: list[dict] = []
    ay = dt.date(2026, 1, 1)
    while ay <= BUGUN:
        y, m = ay.year, ay.month
        son = (dt.date(y + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1)).day
        if (y, m) == (BUGUN.year, BUGUN.month):
            son = BUGUN.day
        bu_ay = (y, m) == (BUGUN.year, BUGUN.month)
        artis = 1 + (m - 1) * 0.025  # yıl içinde hafif enflasyon
        g = lambda d: dt.date(y, m, min(d, son))  # noqa: E731

        out.append(tx(g(1), "Maaş", "Maaş", 65000 if m < 7 else 78000, "kisisel", "gelir"))
        if m in (3, 6, 9) or (bu_ay and son >= 14):
            out.append(tx(g(14), "Diğer Gelir", "Serbest çalışma", rnd.choice([6500, 8000, 9500]), "kisisel", "gelir"))
        if g(3) <= BUGUN:
            out.append(tx(g(3), "Kira", "Ev kirası", 18000 if m < 7 else 22000))
        for d, ac, lo, hi in [(9, "Elektrik", 700, 1100), (9, "Doğalgaz", 600, 1900 if m in (1, 2, 12, 11) else 700),
                              (15, "İnternet", 449, 449), (18, "Telefon faturası", 380, 380)]:
            if d <= son:
                out.append(tx(g(d), "Faturalar", ac, rnd.randint(lo, hi) * artis if lo != hi else lo))

        # market: Kasım bilerek yüksek (limitin ~%91'i)
        hedef_market = 5400 if bu_ay else rnd.randint(4300, 5900) * artis
        adet = 8 if bu_ay else rnd.randint(6, 8)
        paylar = [rnd.uniform(0.5, 1.5) for _ in range(adet)]
        for p in paylar:
            out.append(tx(gun_sec(y, m, son), "Market", rnd.choice(MARKET), hedef_market * p / sum(paylar)))
        # kafe: Kasım ~%88 (2.650 / 3.000), Ekim daha düşük → kategori kıyasında artış
        hedef_kafe = 1300 if bu_ay else (1650 if m == 10 else rnd.randint(1500, 2300))
        adet = 6 if bu_ay else rnd.randint(4, 7)
        paylar = [rnd.uniform(0.4, 1.6) for _ in range(adet)]
        for p in paylar:
            out.append(tx(gun_sec(y, m, son), "Kafe/Restoran", rnd.choice(KAFE), hedef_kafe * p / sum(paylar)))
        for ac, lo, hi in (ULASIM[:2] if bu_ay else rnd.sample(ULASIM, 3)):
            out.append(tx(gun_sec(y, m, son), "Ulaşım", ac, rnd.randint(lo, hi)))
        if rnd.random() < 0.5:
            out.append(tx(gun_sec(y, m, son), "Sağlık", rnd.choice(["Eczane", "Diş hekimi", "Göz muayenesi"]),
                          rnd.randint(250, 1800)))
        if rnd.random() < 0.6 or m in (4, 10):
            out.append(tx(gun_sec(y, m, son), "Giyim", rnd.choice(["Mont", "Ayakkabı", "Kazak", "Pantolon"]),
                          rnd.randint(900, 3200)))
        out.append(tx(gun_sec(y, m, son), "Eğlence", rnd.choice(["Sinema", "Konser bileti", "Kitap", "Tiyatro"]),
                      rnd.randint(250, 1200)))
        if 20 <= son:
            out.append(tx(g(20), "Eğlence", "Netflix", 229.99))

        # yatırım (bu ay altın bilerek 2.000: videoda +10.000 → 12.000 hedef tamam)
        out.append(tx(g(5), "Altın/Döviz", "Gram altın", 2000 if bu_ay else rnd.choice([3000, 3500, 4000]), "yatirim"))
        if m % 2 == 0 or bu_ay:
            out.append(tx(g(8), "Hisse Senedi", "BIST hisse", rnd.choice([2500, 3000]), "yatirim"))
        if m >= 6:
            out.append(tx(g(6), "Kripto Para", "Bitcoin", rnd.choice([1000, 1200, 1500]), "yatirim"))
        if m in (2, 5, 8, 11):
            out.append(tx(g(12), "Yatırım Fonu", "Para piyasası fonu", 5000, "yatirim"))
        ay = dt.date(y + (m == 12), m % 12 + 1, 1)

    # kur farkı kurgusu: AYNI TL tutarı, farklı aylar
    out.append(tx(dt.date(2026, 2, 10), "Ev Eşyası", "Çamaşır makinesi", 10000))
    out.append(tx(min(dt.date(2026, 11, 10), BUGUN), "Ev Eşyası", "Bulaşık makinesi", 10000))

    # hanedeki eş (Mert) — her ay birkaç kayıt (ortak görünüm ve aylık kıyas tutarlı olsun)
    ay = dt.date(2026, 1, 1)
    while ay <= BUGUN:
        for d, k, ac, t in [(2, "Market", "Haftalık market", 1850), (7, "Ulaşım", "Akaryakıt", 1900),
                            (11, "Kafe/Restoran", "Akşam yemeği", 1400), (16, "Faturalar", "Su faturası", 310)]:
            gun = ay.replace(day=d)
            if gun <= BUGUN:
                out.append(tx(gun, k, ac, t * rnd.uniform(0.85, 1.15), kim=MERT))
        ay = dt.date(ay.year + (ay.month == 12), ay.month % 12 + 1, 1)
    return out


def butce_hedef() -> None:
    rest("DELETE", f"budgets?user_id=eq.{UID}")
    rest("POST", "budgets", json=[
        {"user_id": UID, "kapsam": "genel", "kapsam_deger": None, "limit_amount": 80000, "tur": "limit"},
        {"user_id": UID, "kapsam": "kategori", "kapsam_deger": "Market", "limit_amount": 8000, "tur": "limit"},
        {"user_id": UID, "kapsam": "kategori", "kapsam_deger": "Kafe/Restoran", "limit_amount": 3000, "tur": "limit"},
        {"user_id": UID, "kapsam": "kategori", "kapsam_deger": "Ulaşım", "limit_amount": 6000, "tur": "limit"},
        {"user_id": UID, "kapsam": "kategori", "kapsam_deger": "Giyim", "limit_amount": 2500, "tur": "limit"},
    ])
    rest("DELETE", f"goals?user_id=eq.{UID}")
    rest("POST", "goals", json=[
        {"user_id": UID, "tip": "yatirim", "hedef_amount": 22000},
        {"user_id": UID, "tip": "yatirim:Altın/Döviz", "hedef_amount": 12000},
        {"user_id": UID, "tip": "yatirim:Hisse Senedi", "hedef_amount": 5000},
        {"user_id": UID, "tip": "yatirim:Kripto Para", "hedef_amount": 2000},
        {"user_id": UID, "tip": "yatirim:Yatırım Fonu", "hedef_amount": 3000},
    ])


def tekrarlayan() -> None:
    rest("DELETE", f"recurring?user_id=eq.{UID}")
    ilk = dt.date(2026, 1, 1).isoformat()
    satirlar = [("Maaş", 78000, "Maaş", "gelir", 1), ("Ev kirası", 22000, "Kira", "gider", 3),
                ("İnternet", 449, "Faturalar", "gider", 15), ("Telefon faturası", 380, "Faturalar", "gider", 18),
                ("Netflix", 229.99, "Eğlence", "gider", 20)]
    rest("POST", "recurring", json=[
        {"user_id": UID, "description": a, "amount": t, "category": k, "type": "kisisel", "direction": y,
         "day_of_month": d, "start_on": ilk,
         "last_added_on": (BUGUN.replace(day=d) if d <= BUGUN.day else
                           (BUGUN.replace(day=1) - dt.timedelta(days=1)).replace(day=d)).isoformat()}
        for a, t, k, y, d in satirlar])


def hane() -> None:
    eski = rest("GET", f"household_members?user_id=eq.{UID}&select=household_id").json()
    for e in eski:
        rest("DELETE", f"households?id=eq.{e['household_id']}")
    h = rest("POST", "households", headers={"Prefer": "return=representation"},
             json={"ad": "Yılmaz Ailesi", "kod": "YLMZ26", "owner_id": UID}).json()[0]
    rest("POST", "household_members", json=[
        {"household_id": h["id"], "user_id": UID, "ad": AD, "rol": "owner"},
        {"household_id": h["id"], "user_id": MERT, "ad": "Mert Yılmaz", "rol": "editor"},
    ])


if __name__ == "__main__":
    guvenlik()
    print(f"hesap: {EPOSTA}  bugün: {BUGUN}")
    kisi()
    kategoriler()
    rest("DELETE", f"transactions?user_id=in.({UID},{MERT})")
    liste = islemler()
    for i in range(0, len(liste), 200):
        rest("POST", "transactions", json=liste[i:i + 200])
    print(f"  {len(liste)} işlem")
    butce_hedef()
    tekrarlayan()
    hane()
    print("tamam — ad, Pro, kategoriler, işlemler, limit/hedef, tekrarlayan, hane")
