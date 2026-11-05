"""Sunucunun kullanıcıya döndürdüğü metinlerin dili.

Mobil uygulama her istekte `X-Dil` başlığı gönderir (api.main'deki ara katman okur). Başlık yoksa
(eski sürüm, Telegram botu, cron) dil Türkçedir: mevcut davranış değişmez.

Kaynak metin Türkçedir ve aynı zamanda anahtardır: `t("Kayıt bulunamadı")`. İngilizce karşılığı
`_EN`'de. tests/test_dil.py, kodda geçen her `t("...")` için çeviri olduğunu denetler.
"""
from __future__ import annotations

from contextvars import ContextVar
from typing import Literal

Dil = Literal["tr", "en"]
VARSAYILAN_DIL: Dil = "tr"

_aktif: ContextVar[Dil] = ContextVar("aktif_dil", default=VARSAYILAN_DIL)


def dil_coz(ham: str | None) -> Dil:
    """'en', 'en-GB', 'EN' → 'en'. Tanınmayan ya da boş değer varsayılan dile düşer."""
    return "en" if (ham or "").strip().lower()[:2] == "en" else VARSAYILAN_DIL


def aktif_dil() -> Dil:
    return _aktif.get()


def dil_ayarla(dil: str | None) -> None:
    _aktif.set(dil_coz(dil))


_EN: dict[str, str] = {
    # Yapay zeka ve kayıt
    "Yapay zeka servisi yoğun, birazdan tekrar dene.": "The AI service is busy. Please try again shortly.",
    "Ses dosyası çok büyük": "The audio file is too large.",
    "Ses anlaşılamadı": "We couldn't understand the audio.",
    "Bir şey yaz ya da sesli kayıt yap.": "Type something or record your voice.",
    "Yapay zeka servisine ulaşılamıyor": "We can't reach the AI service right now.",
    "Çok fazla istek gönderdin, biraz bekle.": "Too many requests. Please wait a moment.",
    "Daha önce böyle kategorilemiştin": "You categorized this the same way before",
    # Onay ekranı sebepleri
    "Tutar yüksek ({tutar} ₺ ≥ {esik} ₺)": "High amount ({tutar} ₺ ≥ {esik} ₺)",
    "AI bu kayıttan emin değil": "AI isn't sure about this entry",
    "Kategori seçilmedi": "No category selected",
    'Kategori belirsiz ("Diğer")': 'Category unclear ("Other")',
    "Açıklama çok genel": "Description is too general",
    "Tarih gelecekte": "Date is in the future",
    "Tarih 90 günden eski": "Date is more than 90 days old",
    "Toplu giriş — gözden geçir": "Multiple entries: please review",
    # Kayıt, kategori, bütçe
    "Bugünkü {limit} kayıt hakkını kullandın.": "You've used all {limit} of today's entries.",
    "Kayıt bulunamadı": "Entry not found.",
    "Değişecek alan yok": "There's nothing to update.",
    "Bu bölümde bu isimde bir kategori zaten var": "This section already has a category with that name.",
    "Kategori bulunamadı": "Category not found.",
    "Bütçe için bir kategori ya da tür seçmelisin.": "Choose a category or type for the budget.",
    "Bütçe bulunamadı": "Budget not found.",
    "Geçersiz ya da süresi dolmuş token.": "This token is invalid or has expired.",
    # Hane
    "Bir hanede değilsin.": "You're not in a household.",
    "Bu işlem için hane kurucusu olmalısın.": "Only the household owner can do this.",
    "Hane oluşturmak Pro üyelik gerektirir. (Bir haneye katılmak ücretsiz.)": (
        "Creating a household requires Pro. (Joining one is free.)"
    ),
    "Zaten bir hanedesin.": "You're already in a household.",
    "Kod bulunamadı.": "Code not found.",
    "Kendi rolünü değiştiremezsin.": "You can't change your own role.",
    "Owner rolü devredilemez.": "The owner role can't be transferred.",
    "Kurucu ayrılamaz — haneyi silmelisin.": "The owner can't leave. Delete the household instead.",
    "Üye çıkarmak için kurucu olmalısın.": "Only the owner can remove members.",
    "Kurucu çıkarılamaz.": "The owner can't be removed.",
    # Genel hatalar
    "Şu an isteğini tamamlayamadık. Lütfen biraz sonra tekrar dene.": (
        "We couldn't complete your request. Please try again shortly."
    ),
    "Gönderilen bilgiler eksik ya da hatalı.": "Some of the information sent is missing or invalid.",
    # Bütçe ve yatırım bildirimleri
    "Toplam": "Total",
    "Kişisel": "Personal",
    "İşletme": "Business",
    "Yatırım": "Investment",
    "Bugün": "Today",
    "Bu hafta": "This week",
    "{etiket} limitini aştın": "You've exceeded your {etiket} limit",
    "{harcanan} ₺ harcadın, limit {limit} ₺. Ay sonuna {gun} gün var.": (
        "You've spent {harcanan} ₺ of your {limit} ₺ limit. {gun} days left this month."
    ),
    "{etiket} limitinin %{oran}'i doldu": "{oran}% of your {etiket} limit used",
    "{kalan} ₺ kaldı. Ay sonuna {gun} gün var, biraz yavaşlamakta fayda var.": (
        "{kalan} ₺ left with {gun} days to go this month. It may be time to slow down."
    ),
    "{etiket} kategorisinde iyi gidiyorsun": "You're doing well on {etiket}",
    "Limitinin altında {kalan} ₺ kaldı — bunu yatırımda değerlendirebilirsin.": (
        "You're {kalan} ₺ under your limit. You could put that toward investing."
    ),
    "Yatırım hedefine ulaştın! 🎉": "You reached your investment goal! 🎉",
    "Bu ay {tutar} ₺ yatırdın.": "You've invested {tutar} ₺ this month.",
    "Yatırım hedefin yaklaşıyor": "You're getting close to your investment goal",
    "Hedefe {kalan} ₺ kaldı, {gun} gün var. Şu ana kadar {birikmis} ₺.": (
        "{kalan} ₺ to go with {gun} days left. {birikmis} ₺ so far."
    ),
    "Yeni işlem kaydedildi": "New entry saved",
    # Planlı anlık bildirimler
    "{harcanan} / {limit} ₺ · %{oran}": "{harcanan} / {limit} ₺ · {oran}%",
    "{etiket}: limitin %{oran}'i doldu": "{etiket}: {oran}% of your limit used",
    "{kalan} ₺ kaldı": "{kalan} ₺ left",
    "Bugün {adet} harcama, toplam {toplam} ₺.": "{adet} expenses today, {toplam} ₺ in total.",
    "En çok: {kategori} ({tutar} ₺)": "Top category: {kategori} ({tutar} ₺)",
    "Bu ay bütçende {kalan} ₺ kaldı 💪": "{kalan} ₺ left in this month's budget 💪",
    "Aylık bütçeni {asim} ₺ aştın ⚠️": "You're {asim} ₺ over your monthly budget ⚠️",
    "Bu ay toplam {toplam} ₺ harcadın.": "You've spent {toplam} ₺ this month.",
    "🌙 Bugünün özeti": "🌙 Today's summary",
    "Bu hafta {adet} harcama, toplam {toplam} ₺.": "{adet} expenses this week, {toplam} ₺ in total.",
    "Geçen haftadan %{oran} daha az 👏": "{oran}% less than last week 👏",
    "Geçen haftadan %{oran} daha fazla.": "{oran}% more than last week.",
    "Geçen haftayla hemen hemen aynı.": "About the same as last week.",
    "Yeni haftaya iyi başlangıçlar ✨": "Have a great week ahead ✨",
    "📊 Haftan nasıl geçti?": "📊 How was your week?",
}


def t(metin: str, **degiskenler: object) -> str:
    """`metin`in aktif dildeki karşılığı; `{ad}` yer tutucuları doldurulur.

    Çevirisi yoksa Türkçe metin döner: eksik çeviri kullanıcıya hata olarak yansımaz.
    """
    sablon = _EN.get(metin, metin) if aktif_dil() == "en" else metin
    return sablon.format(**degiskenler) if degiskenler else sablon


def tutar_yaz(x: float) -> str:
    """Aktif dilin sayı biçimi: tr '1.234,50', en '1,234.50'."""
    yazi = f"{x:,.2f}"
    return yazi if aktif_dil() == "en" else yazi.replace(",", "_").replace(".", ",").replace("_", ".")


def tam_tutar_yaz(x: float) -> str:
    """Kuruşsuz tutar: tr '1.250', en '1,250'."""
    yazi = f"{round(x):,}"
    return yazi if aktif_dil() == "en" else yazi.replace(",", ".")


def harf_buyut(harf: str) -> str:
    """Tek harfi aktif dile göre büyütür: tr 'i' → 'İ', en 'i' → 'I'."""
    if aktif_dil() == "tr" and harf in ("i", "ı"):
        return {"i": "İ", "ı": "I"}[harf]
    return harf.upper()
