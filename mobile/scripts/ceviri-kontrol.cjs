#!/usr/bin/env node
/**
 * Çeviri denetimi: `node scripts/ceviri-kontrol.cjs` (mobile klasöründe).
 *  - _t / _tn ile işaretlenip lib/ceviri-en.ts'de karşılığı olmayan metin → hata
 *  - katalogda olup kodda kullanılmayan metin → uyarı
 *  - modül seviyesinde _t (dil değişince eski kalır) → hata
 *  - JSX içinde çıplak metin → hata
 *  - yer tutucu sayısı uyuşmayan çeviri → hata
 * `--aday`: işaretlenmemiş, metne benzeyen dizgeleri listeler (elle gözden geçirmek için).
 */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const kok = path.resolve(__dirname, "..");
const HARIC = /lib[\\/](dil|ceviri-en|yasal|kategoriIkon|kategoriRenk|kategoriAdi|cryptoPolyfill)\.ts$/;

function dosyalar(d) {
  const out = [];
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) out.push(...dosyalar(p));
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

function katalogOku() {
  const yol = path.join(kok, "lib/ceviri-en.ts");
  const s = ts.createSourceFile(yol, fs.readFileSync(yol, "utf8"), ts.ScriptTarget.Latest, true);
  const k = new Map();
  (function gez(n) {
    if (ts.isPropertyAssignment(n) && (ts.isStringLiteral(n.name) || ts.isIdentifier(n.name))) {
      const v = n.initializer;
      if (ts.isStringLiteralLike(v)) k.set(n.name.text, v.text);
    }
    ts.forEachChild(n, gez);
  })(s);
  return k;
}

const katalog = katalogOku();
const kullanilan = new Set();
const hatalar = [];
const adaylar = [];

function literaller(n, out = []) {
  if (ts.isStringLiteralLike(n)) out.push(n.text);
  else if (ts.isConditionalExpression(n)) {
    literaller(n.whenTrue, out);
    literaller(n.whenFalse, out);
  } else if (ts.isParenthesizedExpression(n)) literaller(n.expression, out);
  return out;
}

for (const yol of ["app", "components", "lib"].flatMap((d) => dosyalar(path.join(kok, d)))) {
  if (HARIC.test(yol)) continue;
  const metin = fs.readFileSync(yol, "utf8");
  const kaynak = ts.createSourceFile(yol, metin, ts.ScriptTarget.Latest, true, yol.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const goreli = path.relative(kok, yol).replace(/\\/g, "/");
  const satir = (n) => kaynak.getLineAndCharacterOfPosition(n.getStart(kaynak)).line + 1;
  const fonksiyonda = (n) => {
    for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return true;
    return false;
  };
  (function gez(n, cagriIci) {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && (n.expression.text === "_t" || n.expression.text === "_tn")) {
      const arg = n.arguments[n.expression.text === "_t" ? 0 : 1];
      if (!fonksiyonda(n)) hatalar.push(`${goreli}:${satir(n)} modül seviyesinde çeviri`);
      for (const k of arg ? literaller(arg) : []) {
        kullanilan.add(k);
        if (!katalog.has(k)) hatalar.push(`${goreli}:${satir(n)} çevirisi yok: ${JSON.stringify(k)}`);
      }
      n.arguments.slice(n.expression.text === "_t" ? 1 : 2).forEach((a) => gez(a, false));
      if (n.expression.text === "_tn") gez(n.arguments[0], false);
      return;
    }
    if (ts.isJsxText(n) && /\p{L}{2,}/u.test(n.getFullText(kaynak))) {
      hatalar.push(`${goreli}:${satir(n)} JSX'te çıplak metin: ${n.getText(kaynak).trim()}`);
    }
    if (process.argv.includes("--aday") && ts.isStringLiteralLike(n)) {
      const p = n.parent;
      const kod =
        ts.isImportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isCaseClause(p) ||
        (ts.isPropertyAssignment(p) && p.name === n) ||
        (ts.isJsxAttribute(p) && /^(name|style|key|keyboardType|autoCapitalize|autoComplete|textContentType|ikon)$/.test(p.name.getText(kaynak)));
      if (!kod && /\p{L}{2,}/u.test(n.text) && !/^(#|\/|https?:|\.\.?\/|Inter_|Newsreader_|rgba)/.test(n.text)) {
        adaylar.push(`${goreli}:${satir(n)} ${JSON.stringify(n.text)}`);
      }
    }
    ts.forEachChild(n, (c) => gez(c, cagriIci));
  })(kaynak, false);
}

const yerTutucu = (s) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort().join();
for (const [tr, en] of katalog) {
  const anahtar = tr.endsWith("|1") ? tr.slice(0, -2) : tr;
  if (!tr.endsWith("|1") && yerTutucu(tr) !== yerTutucu(en)) hatalar.push(`yer tutucu uyuşmuyor: ${JSON.stringify(tr)}`);
  if (tr.endsWith("|1")) continue;
  if (!kullanilan.has(anahtar)) console.warn(`kullanılmıyor: ${JSON.stringify(tr)}`);
}

if (process.argv.includes("--aday")) console.log(adaylar.join("\n"));
if (hatalar.length) {
  console.error(hatalar.join("\n"));
  console.error(`\n${hatalar.length} hata`);
  process.exit(1);
}
console.log(`Çeviri denetimi temiz: ${katalog.size} metin.`);
