// src/atom.js
/*!
 * Mode Atom — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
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
    subs.forEach((fn) => {
      try {
        fn(v);
      } catch (e) {
        queueMicrotask(() => {
          throw e;
        });
      }
    });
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
  out.dispose = () => off.forEach((f) => f());
  return out;
}
function effect(fn, deps) {
  let cleanup = fn();
  const clean = () => {
    const c = cleanup;
    cleanup = void 0;
    if (typeof c === "function") c();
  };
  const off = deps.map((d) => d.sub(() => {
    clean();
    cleanup = fn();
  }, false));
  return () => {
    clean();
    off.forEach((f) => f());
  };
}
export {
  atom,
  computed,
  effect
};
