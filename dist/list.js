// src/list.js
/*!
 * Mode List — Microdom Mode (mode.js family)
 * MIT License — Copyright (c) 2025 Silvio Corigliano
 *
 * Keyed list rendering with lifecycle: nodes keep their identity — a changed
 * item gets update, a new one gets mount, a removed one gets unmount, and
 * reordered items are MOVED without being recreated.
 *
 * Installable: importing this module registers the helper on µ._ext
 * (composing with previous extensions, e.g. Mode Move). From then on:
 *
 *   µ('#books', { list: {
 *     source: booksAtom,          // atom protocol { get, sub } — array
 *     key:    b => b.id,          // stable identity per item
 *     mount(item)  { ... return { el, update(next){}, unmount(){} } },
 *     update(inst, next, prev) { ... },   // optional
 *     unmount(inst) { ... },              // optional
 *     empty(host, arr) { ... },           // optional
 *   }})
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
