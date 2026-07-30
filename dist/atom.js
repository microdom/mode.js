// src/atom.js
/*!
 * Mode Atom — Microdom Mode (mode.js family)
 * MIT License — Copyright (c) 2025 Silvio Corigliano
 *
 * The unit of state. Reactive primitives: atom, computed, effect.
 * Zero DOM. Nothing to "install": just import it.
 * The atom protocol: { get, sub } — anything speaking it can be bound with µ.
 * Mode Atom makes atoms; Mode Data cells and computeds already speak it.
 */
function atom(initial) {
  let v = initial;
  const subs = /* @__PURE__ */ new Set();
  function get() {
    return v;
  }
  function set(next) {
    if (Object.is(v, next)) return;
    v = next;
    subs.forEach((fn) => fn(v));
  }
  function update(fn) {
    set(fn(v));
  }
  const upd = update;
  function sub(fn, runNow = true) {
    subs.add(fn);
    if (runNow) fn(v);
    return () => subs.delete(fn);
  }
  return { get, set, update, upd, sub };
}
function computed(getter, deps) {
  const out = atom(getter());
  const off = deps.map((d) => d.sub(() => out.set(getter()), false));
  out.set(getter());
  out.dispose = () => off.forEach((f) => f());
  return out;
}
function effect(fn, deps) {
  let cleanup = fn();
  const off = deps.map((d) => d.sub(() => {
    if (typeof cleanup === "function") cleanup();
    cleanup = fn();
  }, false));
  return () => {
    if (typeof cleanup === "function") cleanup();
    off.forEach((f) => f());
  };
}
export {
  atom,
  computed,
  effect
};
