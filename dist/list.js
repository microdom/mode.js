// src/list.js
/*!
 * Mode List — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */
var isAtom = (x) => !!x && typeof x.get === "function" && typeof x.sub === "function";
var isList = (e) => NodeList.prototype.isPrototypeOf(e);
var _regs = /* @__PURE__ */ new WeakMap();
function mountList(host, cfg) {
  if (!isAtom(cfg.source)) throw new Error("\xB5 list: source must speak the atom protocol");
  if (typeof cfg.key !== "function") throw new Error("\xB5 list: key is required");
  if (typeof cfg.mount !== "function") throw new Error("\xB5 list: mount is required");
  const pool = /* @__PURE__ */ new Map();
  function render(arr) {
    const next = arr || [];
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i < next.length; i++) {
      const item = next[i];
      const k = cfg.key(item, i);
      seen.add(k);
      let inst = pool.get(k);
      if (!inst) {
        inst = cfg.mount(item, i);
        if (!inst || !inst.el) throw new Error("\xB5 list: mount must return { el, ... }");
        pool.set(k, inst);
        inst._data = item;
      } else {
        cfg.update?.(inst, item, inst._data);
        inst._data = item;
      }
    }
    for (const [k, inst] of pool.entries()) {
      if (seen.has(k)) continue;
      cfg.unmount?.(inst, inst._data);
      pool.delete(k);
    }
    const frag = document.createDocumentFragment();
    for (let i = 0; i < next.length; i++) frag.appendChild(pool.get(cfg.key(next[i], i)).el);
    host.replaceChildren(frag);
    if (cfg.empty) cfg.empty(host, next);
  }
  const off = cfg.source.sub(render);
  return () => {
    off();
    for (const inst of pool.values()) cfg.unmount?.(inst, inst._data);
    pool.clear();
  };
}
function register(core) {
  if (typeof core !== "function") {
    console.warn("[Mode List] mode.js core not found \u2014 extension not installed.");
    return false;
  }
  const prev = core._ext;
  core._ext = (_el) => {
    const base = typeof prev === "function" ? prev(_el) : {};
    base.list = (cfg) => {
      const host = isList(_el) || Array.isArray(_el) ? _el[0] : _el;
      if (!host) return;
      const rec = _regs.get(host) || {};
      rec.list?.();
      rec.list = mountList(host, cfg);
      _regs.set(host, rec);
    };
    return base;
  };
  return true;
}
register(typeof window !== "undefined" ? window.\u00B5 : void 0);
export {
  mountList as list,
  register
};
