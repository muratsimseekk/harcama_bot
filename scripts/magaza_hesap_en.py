"""İngilizce mağaza görselleri hesabını (store-en@nimustudio.com) gerçekçi veriyle baştan kurar.

YALNIZ bu hesaba dokunur (demo@ ve test-ekran@ hesaplarına ASLA). Hesap yoksa açar (şifreyi bir kez yazar).
Kişi: "Emma Carter" · Pro · dil en · USD · America/New_York · hane "Carter Family" (eşi James, sahte üye).
Ocak–bugün dolar bazlı kayıtlar; bu ay limitler dolmaya yakın (Groceries ~%89, Cafe ~%84, Clothing ~%86),
yatırım alt hedefleri, tekrarlayan kayıtlar.

Mağaza görselleri ayın sonlarına doğru çekilmeli ("bu ay" ekranları dolu görünsün): --bugun ile verilen gün
emülatörün ve yerel API'nin tarihi olmalı (bkz. scripts/magaza_ekran_goruntuleri.py).
Çalıştır:  .venv/Scripts/python scripts/magaza_hesap_en.py --bugun 2026-11-24
"""
from __future__ import annotations

import datetime as dt
import os
import random
import secrets
import sys
import uuid
from pathlib import Path

import httpx
from dotenv import load_dotenv

KOK = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KOK))
from core.varsayilan_kategoriler import VARSAYILAN_KATEGORILER_EN  # noqa: E402

load_dotenv(os.environ.get("ENV_DOSYASI", KOK / ".env"))  # başka çalışma kopyasının .env yolu da verilebilir
URL = os.environ["SUPABASE_URL"]
KEY = os.environ["SUPABASE_SERVICE_KEY"]
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
EPOSTA = "store-en@nimustudio.com"
AD = "Emma Carter"
JAMES = str(uuid.UUID("00000000-0000-4000-8000-0000000ca7e5"))  # hanedeki eş (auth kullanıcısı değil)
TZ = "-05:00"

arg = sys.argv
BUGUN = dt.date.fromisoformat(arg[arg.index("--bugun") + 1]) if "--bugun" in arg else dt.date.today()
rnd = random.Random(2027)


def rest(method: str, yol: str, **kw) -> httpx.Response:
    r = httpx.request(method, f"{URL}/rest/v1/{yol}", headers={**H, **kw.pop("headers", {})}, timeout=60, **kw)
    if r.status_code >= 300:
        sys.exit(f"{method} {yol} → {r.status_code}: {r.text[:400]}")
    return r


def hesap() -> str:
    """Hesabın uid'i; yoksa açar."""
    sayfa = 1
    while True:
        r = httpx.get(f"{URL}/auth/v1/admin/users?page={sayfa}&per_page=200", headers=H, timeout=30).json()
        for u in r.get("users", []):
            if u.get("email") == EPOSTA:
                return u["id"]
        if len(r.get("users", [])) < 200:
            break
        sayfa += 1
    sifre = "Store-" + secrets.token_hex(4)
    r = httpx.post(f"{URL}/auth/v1/admin/users", headers=H, timeout=30,
                   json={"email": EPOSTA, "password": sifre, "email_confirm": True,
                         "user_metadata": {"ad": AD, "email_verified": True}})
    r.raise_for_status()
    print(f"  YENİ HESAP açıldı: {EPOSTA}  şifre: {sifre}  (bir yere not et)")
    return r.json()["id"]


def kisi(uid: str) -> None:
    httpx.put(f"{URL}/auth/v1/admin/users/{uid}", headers=H, timeout=30,
              json={"user_metadata": {"ad": AD, "email_verified": True}}).raise_for_status()
    rest("PATCH", f"profiles?id=eq.{uid}", json={"plan": "pro", "plan_bitis": None, "trial_bitis": None,
                                                 "dil": "en", "para_birimi": "USD", "saat_dilimi": "America/New_York"})


def kategoriler(uid: str) -> None:
    rest("DELETE", f"categories?user_id=eq.{uid}")
    satirlar, sira = [], 0
    for tip in ("kisisel", "yatirim", "gelir"):
        ogeler = list(VARSAYILAN_KATEGORILER_EN[tip])
        if tip == "kisisel":  # kişisel kira: ABD'de en büyük kalem
            ogeler.insert(1, {"name": "Housing", "keywords": ["rent", "mortgage", "home rent", "hoa"]})
        for k in ogeler:
            sira += 1
            satirlar.append({"user_id": uid, "name": k["name"], "type": tip, "keywords": k["keywords"],
                             "sort_order": sira})
    rest("POST", "categories", json=satirlar)


# ------------------------------------------------------------------ işlemler
def tx(uid: str, gun: dt.date, kategori: str, aciklama: str, tutar: float, tur="kisisel", yon="gider") -> dict:
    return {"user_id": uid, "direction": yon, "type": tur, "category": kategori, "description": aciklama,
            "amount": round(tutar, 2), "currency": "USD", "occurred_on": gun.isoformat(),
            "occurred_at": f"{gun.isoformat()}T{rnd.randint(8, 21):02d}:{rnd.randint(0, 59):02d}:00{TZ}",
            "source": "mobile_voice" if rnd.random() < 0.6 else "mobile_text"}


GROCERY = ["Trader Joe's", "Whole Foods", "Costco", "Target groceries", "Farmers market", "Bakery",
           "Weekly groceries", "Kroger"]
CAFE = ["Coffee", "Starbucks", "Lunch", "Dinner out", "Pizza", "Brunch", "Takeout", "Bagels"]
TRANSPORT = [("Gas", 38, 62), ("Parking", 8, 22), ("Uber", 14, 32), ("Subway card", 33, 33)]


def islemler(uid: str) -> list[dict]:
    out: list[dict] = []
    ay = dt.date(2026, 1, 1)
    while ay <= BUGUN:
        y, m = ay.year, ay.month
        son = (dt.date(y + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1)).day
        bu_ay = (y, m) == (BUGUN.year, BUGUN.month)
        if bu_ay:
            son = BUGUN.day
        g = lambda d: dt.date(y, m, min(d, son))  # noqa: E731
        sec = lambda: dt.date(y, m, rnd.randint(1, son))  # noqa: E731
        t = lambda *a, **k: out.append(tx(uid, *a, **k))  # noqa: E731

        t(g(1), "Salary", "Salary", 5200 if m < 7 else 5450, "kisisel", "gelir")
        if m in (3, 6, 9) or (bu_ay and son >= 14):
            t(g(14), "Other Income", "Freelance project", rnd.choice([450, 600, 750]), "kisisel", "gelir")
        t(g(3), "Housing", "Rent", 1650)
        for d, ac, lo, hi in [(9, "Electricity", 78, 128), (9, "Gas bill", 35, 115 if m in (1, 2, 12, 11) else 45),
                              (15, "Internet", 59.99, 59.99), (18, "Phone bill", 45, 45)]:
            if d <= son:
                t(g(d), "Bills", ac, round(rnd.uniform(lo, hi), 2) if lo != hi else lo)

        hedef = 534 if bu_ay else rnd.randint(440, 590)  # Groceries limiti 760 → ~%90 (hane toplamı)
        adet = 9 if bu_ay else rnd.randint(7, 9)
        paylar = [rnd.uniform(0.5, 1.5) for _ in range(adet)]
        for p in paylar:
            t(sec(), "Groceries", rnd.choice(GROCERY), hedef * p / sum(paylar))
        hedef = 210 if bu_ay else (165 if m == 10 else rnd.randint(150, 240))  # Cafe limiti 340 → ~%84 (hane toplamı)
        adet = 7 if bu_ay else rnd.randint(5, 8)
        paylar = [rnd.uniform(0.4, 1.6) for _ in range(adet)]
        for p in paylar:
            t(sec(), "Cafe/Restaurant", rnd.choice(CAFE), hedef * p / sum(paylar))
        for ac, lo, hi in (TRANSPORT[:3] if bu_ay else rnd.sample(TRANSPORT, 3)):
            t(sec(), "Transport", ac, rnd.uniform(lo, hi))
        if rnd.random() < 0.5:
            t(sec(), "Health", rnd.choice(["Pharmacy", "Dentist", "Eye exam", "Copay"]), rnd.uniform(18, 140))
        if bu_ay:
            t(g(8), "Clothing", "Winter jacket", 172)  # Clothing limiti 200 → %86
        elif rnd.random() < 0.6 or m in (4, 10):
            t(sec(), "Clothing", rnd.choice(["Sneakers", "Sweater", "Jeans", "Jacket"]), rnd.uniform(45, 160))
        t(sec(), "Entertainment", rnd.choice(["Movie tickets", "Concert tickets", "Books", "Bowling"]),
          rnd.uniform(24, 95))
        if son >= 20:
            t(g(20), "Entertainment", "Netflix", 15.49)
        if son >= 22:
            t(g(22), "Entertainment", "Spotify", 11.99)

        t(g(5), "Stocks", "S&P 500 ETF", 300 if bu_ay else rnd.choice([250, 300, 350]), "yatirim")
        t(g(6), "Retirement", "Roth IRA contribution", 500, "yatirim")
        if m >= 4:
            t(g(7), "Crypto", "Bitcoin", rnd.choice([50, 75, 100]), "yatirim")
        if m in (2, 5, 8, 11):
            t(g(12), "Funds", "Index fund", 250, "yatirim")
        ay = dt.date(y + (m == 12), m % 12 + 1, 1)

    # hanedeki eş (James) — ortak görünüm ve aylık kıyas tutarlı olsun
    ay = dt.date(2026, 1, 1)
    while ay <= BUGUN:
        for d, k, ac, tt in [(2, "Groceries", "Costco run", 140), (7, "Transport", "Gas", 52),
                             (11, "Cafe/Restaurant", "Date night dinner", 78), (16, "Bills", "Water bill", 34)]:
            gun = ay.replace(day=d)
            if gun <= BUGUN:
                out.append(tx(JAMES, gun, k, ac, tt * rnd.uniform(0.85, 1.15)))
        ay = dt.date(ay.year + (ay.month == 12), ay.month % 12 + 1, 1)
    return out


def butce_hedef(uid: str) -> None:
    rest("DELETE", f"budgets?user_id=eq.{uid}")
    rest("POST", "budgets", json=[
        {"user_id": uid, "kapsam": "genel", "kapsam_deger": None, "limit_amount": 5000, "tur": "limit"},
        {"user_id": uid, "kapsam": "kategori", "kapsam_deger": "Groceries", "limit_amount": 760, "tur": "limit"},
        {"user_id": uid, "kapsam": "kategori", "kapsam_deger": "Cafe/Restaurant", "limit_amount": 340, "tur": "limit"},
        {"user_id": uid, "kapsam": "kategori", "kapsam_deger": "Transport", "limit_amount": 300, "tur": "limit"},
        {"user_id": uid, "kapsam": "kategori", "kapsam_deger": "Clothing", "limit_amount": 200, "tur": "limit"},
    ])
    rest("DELETE", f"goals?user_id=eq.{uid}")
    rest("POST", "goals", json=[
        {"user_id": uid, "tip": "yatirim", "hedef_amount": 1300},
        {"user_id": uid, "tip": "yatirim:Retirement", "hedef_amount": 500},
        {"user_id": uid, "tip": "yatirim:Stocks", "hedef_amount": 400},
        {"user_id": uid, "tip": "yatirim:Crypto", "hedef_amount": 150},
        {"user_id": uid, "tip": "yatirim:Funds", "hedef_amount": 250},
    ])


def tekrarlayan(uid: str) -> None:
    rest("DELETE", f"recurring?user_id=eq.{uid}")
    ilk = dt.date(2026, 1, 1).isoformat()
    satirlar = [("Salary", 5450, "Salary", "gelir", 1), ("Rent", 1650, "Housing", "gider", 3),
                ("Internet", 59.99, "Bills", "gider", 15), ("Phone bill", 45, "Bills", "gider", 18),
                ("Netflix", 15.49, "Entertainment", "gider", 20)]
    rest("POST", "recurring", json=[
        {"user_id": uid, "description": a, "amount": t, "category": k, "type": "kisisel", "direction": y,
         "day_of_month": d, "start_on": ilk,
         "last_added_on": (BUGUN.replace(day=d) if d <= BUGUN.day else
                           (BUGUN.replace(day=1) - dt.timedelta(days=1)).replace(day=d)).isoformat()}
        for a, t, k, y, d in satirlar])


def hane(uid: str) -> None:
    eski = rest("GET", f"household_members?user_id=eq.{uid}&select=household_id").json()
    for e in eski:
        rest("DELETE", f"households?id=eq.{e['household_id']}")
    h = rest("POST", "households", headers={"Prefer": "return=representation"},
             json={"ad": "Carter Family", "kod": "CRTR26", "owner_id": uid}).json()[0]
    rest("POST", "household_members", json=[
        {"household_id": h["id"], "user_id": uid, "ad": AD, "rol": "owner"},
        {"household_id": h["id"], "user_id": JAMES, "ad": "James Carter", "rol": "editor"},
    ])


if __name__ == "__main__":
    uid = hesap()
    print(f"hesap: {EPOSTA} ({uid})  bugün: {BUGUN}")
    kisi(uid)
    kategoriler(uid)
    rest("DELETE", f"transactions?user_id=in.({uid},{JAMES})")
    liste = islemler(uid)
    for i in range(0, len(liste), 200):
        rest("POST", "transactions", json=liste[i:i + 200])
    print(f"  {len(liste)} işlem")
    butce_hedef(uid)
    tekrarlayan(uid)
    hane(uid)
    print("tamam — ad, Pro, en/USD, kategoriler, işlemler, limit/hedef, tekrarlayan, hane")
