"""Varsayılan kategoriler — tek kaynak.

`core.repo.categories_seed` (yeni kullanıcıya bu listeyi yazar) ve `core.llm`
(parse prompt'una kategori + anahtar kelime bölümünü kurar) buradan okur.
Anahtar kelimeler yapay zekanın kategori eşleştirmesini yönlendirir; kullanıcı
uygulamadan düzenleyebilir.
"""
from __future__ import annotations

from core.dil import aktif_dil

# tip -> [{"name": kategori adı, "keywords": [tetikleyici kelimeler]}]
VARSAYILAN_KATEGORILER: dict[str, list[dict]] = {
    "kisisel": [
        {"name": "Market", "keywords": [
            "market", "bakkal", "manav", "süpermarket", "a101", "bim", "şok",
            "migros", "carrefour", "gıda", "alışveriş",
        ]},
        {"name": "Faturalar", "keywords": [
            "fatura", "elektrik", "su faturası", "doğalgaz", "gaz faturası",
            "internet", "telefon faturası", "gsm", "aidat", "abonelik",
            "netflix", "spotify", "youtube premium",
        ]},
        {"name": "Kafe/Restoran", "keywords": [
            "kafe", "cafe", "restoran", "lokanta", "yemek", "kahve", "çay",
            "starbucks", "fast food", "döner", "pizza",
        ]},
        {"name": "Ulaşım", "keywords": [
            "otobüs", "metro", "metrobüs", "iett", "taksi", "uber", "bitaksi",
            "bilet", "hgs", "ogs", "otopark", "benzin",
        ]},
        {"name": "Sağlık", "keywords": [
            "eczane", "ilaç", "doktor", "hastane", "muayene", "tahlil",
            "diş", "gözlük", "optik",
        ]},
        {"name": "Giyim", "keywords": [
            "giyim", "kıyafet", "ayakkabı", "tekstil", "mont", "pantolon",
            "tişört", "çanta",
        ]},
        {"name": "Eğlence", "keywords": [
            "sinema", "konser", "tiyatro", "oyun", "steam", "playstation",
            "tatil", "gezi", "bar",
        ]},
        {"name": "Sigara/İçecek", "keywords": [
            "sigara", "tütün", "puro", "içki", "alkol", "bira", "rakı", "şarap",
        ]},
    ],
    # Her sektöre uyan 5 temel işletme gideri — kullanıcı düzenleyebilir/ekleyebilir.
    "isletme": [
        {"name": "Kira", "keywords": [
            "kira", "dükkan kirası", "işyeri kirası", "ofis kirası", "depo kirası",
            "fabrika kirası", "işyeri aidatı",
        ]},
        {"name": "Personel", "keywords": [
            "maaş", "personel", "işçi", "eleman", "yevmiye", "sgk", "prim",
            "bordro", "avans", "mesai",
        ]},
        {"name": "Malzeme/Stok", "keywords": [
            "malzeme", "hammadde", "stok", "mal alımı", "ürün alımı", "toptan",
            "tedarik", "ambalaj", "demir", "sac",
        ]},
        {"name": "İşyeri Faturaları", "keywords": [
            "işyeri elektrik", "fabrika elektrik", "işyeri su", "işyeri doğalgaz",
            "işyeri internet", "sabit hat", "pos", "işyeri faturası",
        ]},
        {"name": "Vergi/Muhasebe", "keywords": [
            "vergi", "kdv", "stopaj", "muhasebe", "mali müşavir", "muhasebeci",
            "harç", "beyanname", "bağkur",
        ]},
    ],
    "yatirim": [
        {"name": "BES/Emeklilik", "keywords": [
            "bes", "bireysel emeklilik", "emeklilik", "otomatik katılım",
        ]},
        {"name": "Hisse Senedi", "keywords": [
            "hisse", "borsa", "bist", "midas", "temettü", "pay senedi",
        ]},
        {"name": "Kripto Para", "keywords": [
            "bitcoin", "btc", "ethereum", "eth", "kripto", "coin", "binance",
            "usdt", "altcoin",
        ]},
        {"name": "Altın/Döviz", "keywords": [
            "altın", "gram altın", "çeyrek altın", "dolar", "euro", "sterlin",
            "döviz", "külçe",
        ]},
        {"name": "Yatırım Fonu", "keywords": [
            "fon", "yatırım fonu", "portföy", "serbest fon", "hisse fonu",
        ]},
        {"name": "Tahvil/Bono", "keywords": [
            "tahvil", "bono", "hazine bonosu", "eurobond", "devlet tahvili",
        ]},
    ],
    # Gelir kategorileri bölümden (kişisel/işletme/yatırım) bağımsızdır: "gelir" türüyle saklanır.
    "gelir": [
        {"name": "Maaş", "keywords": ["maaş", "ücret", "ikramiye", "prim aldım", "bordro"]},
        {"name": "İşçilik", "keywords": [
            "işçilik", "yevmiye aldım", "usta parası", "montaj ücreti", "iş ücreti",
        ]},
        {"name": "Kira Geliri", "keywords": [
            "kira geliri", "kira aldım", "kira geldi", "kiracı", "kiracıdan",
        ]},
        {"name": "Çek Tahsilatı", "keywords": ["çek", "çek ödemesi", "çek tahsilatı", "çek bozdurdum"]},
        {"name": "Senet Tahsilatı", "keywords": ["senet", "senet ödemesi", "senet tahsilatı"]},
        {"name": "Faiz Geliri", "keywords": ["faiz", "faiz geliri", "mevduat", "repo geliri"]},
        {"name": "Tahsilat", "keywords": ["tahsilat", "müşteri ödemesi", "alacak", "ödeme aldım", "havale geldi"]},
        {"name": "Satış", "keywords": ["satış", "sattım", "ciro"]},
        {"name": "Diğer Gelir", "keywords": []},
    ],
}

VARSAYILAN_KATEGORILER_EN: dict[str, list[dict]] = {
    "kisisel": [
        {"name": "Groceries", "keywords": ["groceries", "grocery", "supermarket", "food shopping", "tesco", "walmart"]},
        {"name": "Bills", "keywords": [
            "bill", "electricity", "water bill", "gas bill", "internet", "phone bill",
            "subscription", "netflix", "spotify",
        ]},
        {"name": "Cafe/Restaurant", "keywords": [
            "cafe", "coffee", "restaurant", "lunch", "dinner", "breakfast", "takeaway", "pizza", "starbucks",
        ]},
        {"name": "Transport", "keywords": [
            "bus", "train", "subway", "metro", "taxi", "uber", "ticket", "parking", "gas", "fuel",
        ]},
        {"name": "Health", "keywords": ["pharmacy", "medicine", "doctor", "hospital", "dentist", "glasses"]},
        {"name": "Clothing", "keywords": ["clothes", "clothing", "shoes", "jacket", "pants", "t-shirt", "bag"]},
        {"name": "Entertainment", "keywords": [
            "cinema", "movie", "concert", "theater", "game", "steam", "playstation", "holiday", "vacation", "bar",
        ]},
        {"name": "Tobacco/Alcohol", "keywords": ["cigarettes", "tobacco", "cigar", "alcohol", "beer", "wine"]},
    ],
    "isletme": [
        {"name": "Rent", "keywords": ["shop rent", "office rent", "warehouse rent", "workplace rent"]},
        {"name": "Staff", "keywords": ["staff", "employee", "wages", "payroll", "worker", "overtime", "social security"]},
        {"name": "Materials/Stock", "keywords": ["materials", "raw materials", "stock", "inventory", "wholesale", "supplies", "packaging"]},
        {"name": "Business Bills", "keywords": ["office electricity", "office water", "office internet", "business bill", "card terminal"]},
        {"name": "Tax/Accounting", "keywords": ["tax", "vat", "accounting", "accountant", "tax return", "license fee"]},
    ],
    "yatirim": [
        {"name": "Retirement", "keywords": ["pension", "retirement", "401k", "ira", "retirement fund"]},
        {"name": "Stocks", "keywords": ["stock", "stocks", "shares", "dividend", "brokerage"]},
        {"name": "Crypto", "keywords": ["bitcoin", "btc", "ethereum", "eth", "crypto", "coin", "binance", "usdt"]},
        {"name": "Gold/Forex", "keywords": ["gold", "silver", "dollar", "euro", "pound", "foreign currency", "forex"]},
        {"name": "Funds", "keywords": ["fund", "mutual fund", "index fund", "etf", "portfolio"]},
        {"name": "Bonds", "keywords": ["bond", "bonds", "treasury", "treasury bill", "government bond"]},
    ],
    "gelir": [
        {"name": "Salary", "keywords": ["salary", "paycheck", "wage", "bonus", "got paid"]},
        {"name": "Labor", "keywords": ["labor", "job payment", "installation fee", "day rate", "freelance"]},
        {"name": "Rental Income", "keywords": ["rental income", "rent received", "tenant", "got rent"]},
        {"name": "Check Received", "keywords": ["check", "cheque", "check received", "cashed a check"]},
        {"name": "Promissory Note", "keywords": ["promissory note", "note payment"]},
        {"name": "Interest Income", "keywords": ["interest", "interest income", "savings interest", "deposit interest"]},
        {"name": "Customer Payment", "keywords": ["customer payment", "payment received", "receivable", "bank transfer received"]},
        {"name": "Sales", "keywords": ["sale", "sales", "sold", "revenue"]},
        {"name": "Other Income", "keywords": []},
    ],
}

# Varsayılan kategorilerin iki dildeki adları: aynı kullanıcının listesi dil değişince de okunur.
# Kayıtlarda ve kategori tablosunda saklanan ad değişmez; yalnız gösterim çevrilir.
_AD_CIFTLERI: list[tuple[str, str]] = [
    (tr["name"], en["name"])
    for tip in VARSAYILAN_KATEGORILER
    for tr, en in zip(VARSAYILAN_KATEGORILER[tip], VARSAYILAN_KATEGORILER_EN[tip], strict=True)
] + [("Diğer", "Other"), ("Diğer İşletme", "Other Business"), ("Diğer Yatırım", "Other Investment")]
_TR_DEN_EN = dict(_AD_CIFTLERI)
_EN_DEN_TR = {en: tr for tr, en in _AD_CIFTLERI}


def varsayilan_kategoriler(dil: str | None = None) -> dict[str, list[dict]]:
    """Dilin varsayılan kategorileri; `dil` verilmezse isteğin dili."""
    return VARSAYILAN_KATEGORILER_EN if (dil or aktif_dil()) == "en" else VARSAYILAN_KATEGORILER


def kategori_adi(ad: str) -> str:
    """Varsayılan kategori adını aktif dilde gösterir; kullanıcının kendi kategorisine dokunmaz."""
    return _TR_DEN_EN.get(ad, ad) if aktif_dil() == "en" else _EN_DEN_TR.get(ad, ad)


# "Diğer" türevi isimler — yapay zekaya asla seçtirilmez (kullanıcı elle seçebilir).
# Eski seed'lerden kalma "Diğer" kategorileri prompt'tan ve geçerli-isim setinden düşürülür.
DIGER_ADLARI: frozenset[str] = frozenset({
    "diğer", "diger", "diğer işletme", "diger isletme",
    "diğer yatırım", "diger yatirim", "diğer gelir", "diger gelir",
    "other", "other business", "other investment", "other income",
})


def kucuk_tr(metin: str) -> str:
    """Eşleştirme için küçültme ve kırpma: "İşçilik" → "işçilik", "Internet" → "internet".

    Python .lower() İ'yi bozar. I ve ı da i'ye iner: İngilizce "Internet" ile Türkçe "ınternet"
    yazımı aynı anahtara düşsün. Sonuç yalnız karşılaştırmada kullanılır, gösterilmez.
    """
    return metin.replace("İ", "i").replace("I", "i").replace("ı", "i").lower().strip()


def digermi(ad: str) -> bool:
    return kucuk_tr(ad) in DIGER_ADLARI

_TIP_BASLIK = {"kisisel": "KİŞİSEL", "isletme": "İŞLETME", "yatirim": "YATIRIM", "gelir": "GELİR"}
_TIP_BASLIK_EN = {"kisisel": "PERSONAL", "isletme": "BUSINESS", "yatirim": "INVESTMENT", "gelir": "INCOME"}


def kategori_bolumu(
    gruplar: dict[str, list[tuple[str, list[str]]]], *, keyword_limiti: int = 5, dil: str = "tr",
) -> str:
    """{tip: [(ad, keywords), ...]} -> prompt için kategori + anahtar kelime bloğu."""
    basliklar = _TIP_BASLIK_EN if dil == "en" else _TIP_BASLIK
    satirlar: list[str] = []
    for tip, ogeler in gruplar.items():
        if not ogeler:
            continue
        satirlar.append(f"- {basliklar[tip]}:")
        for ad, kws in ogeler:
            kws = [k for k in kws if k][:keyword_limiti]
            if kws:
                satirlar.append(f"  • {ad} — {', '.join(kws)}")
            else:
                satirlar.append(f"  • {ad}")
    return "\n".join(satirlar)


def varsayilan_bolum(dil: str = "tr") -> str:
    """Kullanıcı kategorisi yokken kullanılan varsayılan prompt bloğu."""
    gruplar = {
        tip: [(o["name"], o["keywords"]) for o in ogeler if not digermi(o["name"])]
        for tip, ogeler in varsayilan_kategoriler(dil).items()
    }
    return kategori_bolumu(gruplar, dil=dil)
