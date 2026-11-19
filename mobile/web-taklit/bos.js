// Web taklidi: tarayıcıda olmayan native modüller (reklam, satın alma, Google girişi).
// Her erişim zararsız bir no-op döner; uygulama kodu bu modülleri zaten try/catch ile yüklüyor.
const noop = () => undefined;
const asyncNoop = async () => undefined;
const vekil = new Proxy(function () {}, {
  get: (_h, ad) => {
    if (ad === "__esModule") return true;
    if (ad === "default") return vekil;
    if (ad === "then") return undefined; // Promise sanılmasın
    return vekil;
  },
  apply: () => asyncNoop(),
  construct: () => vekil,
});
module.exports = vekil;
module.exports.noop = noop;
