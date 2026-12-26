# Changelog

## 2.2.0

Two fixes, released together (the 2.1.1 tag was never published to npm).

**(a) Sets are sets** — bugfix against the documented contract: the options table says
every option iterates a NodeList; `attr`'s explicit write forms acted on the first element
only, and `insert` threw.

- **`attr` explicit writes iterate.** `{ set }`, `{ del }` and `{ tog }` now act on every
  element of a set (NodeList, `/selector/`, or array), on a snapshot taken before writing,
  so live lists skip no node. `set` still writes exactly one pair. `tog` flips each element
  by its own state, like `classes.toggle`. Reads (`get`, `has`, `list`, and the `null` read)
  still return the first element's value. `classes`/`css` were already correct.
- **`insert` takes one home.** On a set it no longer throws (`n.appendChild is not a
  function`): the first element receives the content — a node lives in one place; clone it
  yourself if you want copies.
- **Behaviour note:** code that relied on `{ set | del | tog }` touching only the first
  element of a set changes — that behaviour was against the contract.

**(b) `insert` accepts any DOM content.** Besides an HTML string, `insert` now takes any
`Node` — an element (SVG included), a text node, a fragment — and an Array or NodeList of
nodes, appended in order from a snapshot (nodes move; a live list such as `childNodes` is
read before it empties). Previously these inputs were silently ignored. Keeping an
element's live children and putting them back is now one phrase:
`µ(el, { html: '', insert: kids })`. The target selector still requires an HTMLElement.

Sizes (`dist/mode.esm.min.js`, gzip -9): 7,637 → 7,762 B min, 3,060 → 3,078 B gz
((a) +80 / +3, (b) +45 / +15). IIFE `dist/mode.min.js`: 7,603 → 7,728 B min,
3,038 → 3,055 B gz. Other modules unchanged.

## 2.1.0

- **`µ.l` takes listener options.** `µ.l(node, event, fn, options)` passes `options`
  straight to `addEventListener`: `true` for the capture phase, or
  `{ capture, once, passive, signal }`. An `AbortSignal` gives µ.l the inverse it never
  had — `ac.abort()` unsubscribes. Without a fourth argument nothing changes.
- **Traversal helpers declare their own temporary.** `parents`, `children`, `siblings`,
  `siblingsAll` and `filter` no longer reuse µ's `el` parameter as scratch space. This was
  never a bug — two audits misread the reuse as a ReferenceError — so behaviour is
  identical; a new core suite (`test/core.test.js`) now pins the helpers and µ.l.
- **Re-binding is documented, not warned.** An element holds one reactive subscription
  per helper: binding `attr`/`css`/`classes` reactively a second time releases the
  previous binding, silently and by design. Derive the whole command from one computed;
  the duplicate-key trick (`attr`, `_attr`) is for plain writes only. README and
  `docs/mental-models.md` now say so. No code change.

Sizes (`dist/mode.esm.min.js`, gzip -9): 7,616 → 7,637 B min, 3,069 → 3,060 B gz.
IIFE `dist/mode.min.js`: 7,582 → 7,603 B min, 3,046 → 3,038 B gz. Other modules unchanged.

## 2.0.1

Metadata only — no code or build changes. package.json now carries a description,
discoverability keywords (`mode.js`, `mode-js`, `modejs`, …) and `homepage` →
microdom.dev/mode-js, so npm/search/AI indexes can find the package from its branding.
Alias packages `@microdom/mode.js` and `@microdom/mode-js` track this version.

## 2.0.0

µ binds reactive sources natively: any object with get()/sub() (the atom protocol)
passed as a helper value keeps the DOM updated. New `value` helper (two-way for form
controls). New modules: atom (atom/computed/effect), list (keyed rendering with
lifecycle), data (columnar store for high-frequency feeds, atom-compatible cells).
Extension install is now automatic and composable on import.

Breaking: `window._` removed. `window.html` removed — use `import { html }` or
`const html = String.raw`. `text`/`html` now accept finite numbers and bigints
(coerced to strings); NaN and ±Infinity are ignored.
