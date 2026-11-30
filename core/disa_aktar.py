"""Kayıtları Excel (xlsx) ve yazdırılabilir HTML'e (mobilde PDF'e çevrilir) döker. I/O yok."""
from __future__ import annotations

import html
import io
from datetime import date

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from core.dates import AYLAR_EN, AYLAR_TR
from core.dil import SEMBOL, aktif_dil, aktif_para, para_yaz, t
from core.models import TIP_ETIKETI, Transaction
from core.varsayilan_kategoriler import kategori_adi


def tarih_yazi(d: date) -> str:
    if aktif_dil() == "en":
        return f"{AYLAR_EN[d.month]} {d.day}, {d.year}"
    return f"{d.day} {AYLAR_TR[d.month]} {d.year}"


def _para_bicimi() -> str:
    """Excel hücre biçimi: TL '1.234,50 ₺', diğerleri '$1,234.50' (ayraçları Excel yerel ayara göre çizer)."""
    simge = SEMBOL[aktif_para()]
    return f'#,##0.00 "{simge}"' if aktif_para() == "TRY" else f'"{simge}"#,##0.00'


def _tl(x: float) -> str:
    return para_yaz(x)


def _diger() -> str:
    return t("Diğer")


def _yon(yon: str) -> str:
    return t("Gelir") if yon == "gelir" else t("Gider")


def ozet(txs: list[Transaction]) -> dict:
    gelir = round(sum(t.tutar for t in txs if t.direction == "gelir"), 2)
    gider = round(sum(t.tutar for t in txs if t.direction != "gelir"), 2)
    kat: dict[tuple[str, str], list[float]] = {}
    for t in txs:
        acc = kat.setdefault((t.direction, kategori_adi(t.kategori) if t.kategori else _diger()), [0.0, 0])
        acc[0] += t.tutar
        acc[1] += 1
    satirlar = sorted(
        ((yon, ad, round(tut, 2), int(adet)) for (yon, ad), (tut, adet) in kat.items()),
        key=lambda r: (r[0] != "gider", -r[2]),
    )
    return {"gelir": gelir, "gider": gider, "net": round(gelir - gider, 2), "kategoriler": satirlar}


def _sirali(txs: list[Transaction]) -> list[Transaction]:
    return sorted(txs, key=lambda t: (t.tarih, t.direction, t.kategori), reverse=True)


def xlsx(
    txs: list[Transaction], bas: date, bit: date, ekleyen: dict[str, str] | None = None, filtre: str = "",
) -> bytes:
    wb = Workbook()
    kalin = Font(bold=True)
    baslik_dolgu = PatternFill("solid", fgColor="E4EEE5")

    ws = wb.active
    ws.title = t("Kayıtlar")
    hane = bool(ekleyen)
    kolonlar = [t("Tarih"), t("Tür"), t("Bölüm"), t("Kategori"), t("Açıklama"), t("Tutar")] + ([t("Ekleyen")] if hane else [])
    bicim = _para_bicimi()
    ws.append(kolonlar)
    for h in ws[1]:
        h.font, h.fill = kalin, baslik_dolgu
    for tx in _sirali(txs):
        satir = [
            tx.tarih, _yon(tx.direction),
            t("Gelir") if tx.direction == "gelir" else t(TIP_ETIKETI.get(tx.tip, tx.tip)),
            kategori_adi(tx.kategori) if tx.kategori else _diger(), tx.aciklama,
            tx.tutar if tx.direction == "gelir" else -tx.tutar,
        ]
        if hane:
            satir.append((ekleyen or {}).get(tx.user_id, ""))
        ws.append(satir)
    for r in ws.iter_rows(min_row=2):
        r[0].number_format = "MM/DD/YYYY" if aktif_dil() == "en" else "DD.MM.YYYY"
        r[5].number_format = bicim
    for i, gen in enumerate([12, 8, 10, 18, 34, 14, 14][: len(kolonlar)], start=1):
        ws.column_dimensions[get_column_letter(i)].width = gen
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    o = ozet(txs)
    oz = wb.create_sheet(t("Özet"))
    oz.append([f"{t('Paraİzi dökümü')}{' · ' + filtre if filtre else ''}", f"{tarih_yazi(bas)} – {tarih_yazi(bit)}"])
    oz["A1"].font = Font(bold=True, size=13)
    oz.append([])
    for ad, deger in ((t("Toplam gelir"), o["gelir"]), (t("Toplam gider"), o["gider"]), (t("Net"), o["net"])):
        oz.append([ad, deger])
        oz.cell(oz.max_row, 1).font = kalin
        oz.cell(oz.max_row, 2).number_format = bicim
    oz.append([])
    oz.append([t("Tür"), t("Kategori"), t("Tutar"), t("Kayıt")])
    for h in oz[oz.max_row]:
        h.font, h.fill = kalin, baslik_dolgu
    for yon, ad, tut, adet in o["kategoriler"]:
        oz.append([_yon(yon), ad, tut, adet])
        oz.cell(oz.max_row, 3).number_format = bicim
    for i, gen in enumerate([16, 24, 16, 8], start=1):
        oz.column_dimensions[get_column_letter(i)].width = gen
    oz["B1"].alignment = Alignment(horizontal="left")

    tampon = io.BytesIO()
    wb.save(tampon)
    return tampon.getvalue()


def yazdirilabilir_html(
    txs: list[Transaction], bas: date, bit: date, ekleyen: dict[str, str] | None = None, filtre: str = "",
) -> str:
    """expo-print ile PDF'e çevrilecek A4 HTML."""
    e = html.escape
    o = ozet(txs)
    hane = bool(ekleyen)
    tarih_bicimi = "%m/%d/%Y" if aktif_dil() == "en" else "%d.%m.%Y"
    kat_satir = "".join(
        f"<tr><td>{_yon(yon)}</td><td>{e(ad)}</td>"
        f"<td class='s'>{adet}</td><td class='s'>{_tl(tut)}</td></tr>"
        for yon, ad, tut, adet in o["kategoriler"]
    )
    kayit_satir = "".join(
        f"<tr><td>{tx.tarih.strftime(tarih_bicimi)}</td>"
        f"<td>{e(kategori_adi(tx.kategori) if tx.kategori else _diger())}</td>"
        f"<td>{e(tx.aciklama)}</td>"
        + (f"<td>{e((ekleyen or {}).get(tx.user_id, ''))}</td>" if hane else "")
        + f"<td class='s {'g' if tx.direction == 'gelir' else ''}'>"
        f"{_tl(tx.tutar) if tx.direction == 'gelir' else _tl(-tx.tutar)}</td></tr>"
        for tx in _sirali(txs)
    )
    return f"""<!doctype html><html lang="{aktif_dil()}"><head><meta charset="utf-8">
<style>
  @page {{ size: A4; margin: 16mm 14mm; }}
  body {{ font-family: -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif; color: #1d2421; font-size: 11px; }}
  h1 {{ font-size: 20px; margin: 0 0 2px; }}
  .alt {{ color: #6b7470; margin-bottom: 14px; }}
  .kartlar {{ display: flex; gap: 10px; margin-bottom: 16px; }}
  .kart {{ flex: 1; background: #f3f6f4; border-radius: 10px; padding: 10px 12px; }}
  .kart b {{ display: block; font-size: 15px; margin-top: 2px; }}
  h2 {{ font-size: 13px; margin: 18px 0 6px; }}
  table {{ width: 100%; border-collapse: collapse; }}
  th {{ text-align: left; background: #e4eee5; padding: 6px; font-size: 10.5px; }}
  td {{ padding: 5px 6px; border-bottom: 1px solid #e6e9e7; vertical-align: top; }}
  .s {{ text-align: right; white-space: nowrap; }}
  .g {{ color: #2f7d4f; }}
  tr {{ page-break-inside: avoid; }}
</style></head><body>
<h1>{t('Paraİzi dökümü')}{' · ' + e(filtre) if filtre else ''}</h1>
<div class="alt">{tarih_yazi(bas)} – {tarih_yazi(bit)} · {t('{adet} kayıt', adet=len(txs))}</div>
<div class="kartlar">
  <div class="kart">{t("Toplam gelir")}<b class="g">{_tl(o['gelir'])}</b></div>
  <div class="kart">{t("Toplam gider")}<b>{_tl(o['gider'])}</b></div>
  <div class="kart">{t("Net")}<b>{_tl(o['net'])}</b></div>
</div>
<h2>{t("Kategorilere göre")}</h2>
<table><tr><th>{t("Tür")}</th><th>{t("Kategori")}</th><th class="s">{t("Kayıt")}</th><th class="s">{t("Tutar")}</th></tr>{kat_satir}</table>
<h2>{t('Tüm kayıtlar')}</h2>
<table><tr><th>{t('Tarih')}</th><th>{t('Kategori')}</th><th>{t('Açıklama')}</th>{'<th>' + t('Ekleyen') + '</th>' if hane else ''}<th class="s">{t('Tutar')}</th></tr>{kayit_satir}</table>
</body></html>"""
