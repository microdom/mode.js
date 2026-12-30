# Changelog

## 2.4.0

The whole phrase: the things that forced code out of µ now have a key. Everything
is added; one return value changes (`after` with nothing to anchor), signed off.
`µ.t` is untouched and becomes legacy.

**Added**
- **`css` writes custom properties.** A `--` key goes through `setProperty`;
  `null` or `''` removes the variable. Bound to an atom holding a dict of variables,
  it is reactive theming in one phrase: `µ(root, { css: theme })`. Normal keys are
  unchanged (`color: null` clears the property, as before). Before, a `--` key
  silently did nothing.
- **`on` takes options and delegates.** The entry itself is the options object
  handed to `addEventListener`: `signal`, `once`, `passive`, `capture` reach the
  browser, also in the `l/tg` form. **`sel`** delegates: one listener on the target,
  `fn(e, el)` runs when the event starts inside a descendant matching `sel` (`el`:
  the closest match), the event untouched — no `preventDefault`, no
  `stopPropagation` — and it survives re-renders. `once` with `sel`: `fn` runs for
  the first matching event, then the listener leaves that host (a non-matching
  event does not consume it). Without the new keys an entry behaves as before,
  including the browser's dedupe of the same function. Leave `signal` out rather
  than passing `null` (the browser throws).
- **`before`, `remove`, `empty`.** `before` mirrors `after`, and both now take
  what `insert` takes (HTML string, `htms`, Node, list of nodes; `after` took only a
  node); on a set, the first element anchors. `remove` takes the element (each of a
  set) out of the DOM; `empty` clears it. Both run only with a truthy value —
  `false`, `undefined`, `null`, `0`, `''` do nothing — and **release the atom
  bindings µ made** on what leaves (a binding shared by a set goes with its last
  element). They do not release `list:` registries nor `on` listeners (`signal` is
  for those). An extension that defines these names still wins.
- **`htms`**, the tag that escapes (named export, and `µ.htms` in every build).
  Literal parts stay HTML, interpolations are escaped; a nested `htms` is not
  escaped again; an array is joined with nothing; `null`/`undefined` → empty. It
  enters wherever a string does. It protects text and quoted attribute values; it
  does **not** protect an unquoted attribute, a URL (`javascript:`), or the inside of
  a literal handler — stated in the README and fixed by tests. `html` is unchanged
  (`String.raw`, escapes nothing).
- **The HTML seam `µ.hw(el, value)`.** Every HTML write of µ — the `html` helper,
  the parser and the content of `insert`/`before`/`after` — goes through one
  replaceable function. The default writes `innerHTML` for strings; a replacement can
  change how µ writes and make it accept a value that is not a string (a
  `TrustedHTML`). The core ships no Trusted Types policy.
- **`µ.ax`: progress, cancel, and what was missing.** `progress(e)` (download) and
  `up(e)` (upload; attached only when passed). The returned promise carries `.xhr`
  and `.abort()` from the first moment: `abort()` rejects with `status: 0`, a late one
  does nothing. `responseType` (`response` is `xhr.response`, `responseText` is never
  read) and `credentials` (`withCredentials`). A rejection by status carries
  `response`, the body parsed as on success. Without `XMLHttpRequest` it still
  returns a rejected promise.
- `['sel', document]` is a valid container (it threw).

**Behavior change**
- `after` (and the new `before`) with no element to anchor return `null` (was
  `false`), and the following keys are skipped: "no result is `null`, always".
  An element without a parent still throws.

**Fixed**
- Mode List and Mode Move find the core by fingerprint among `window.µdom` and
  `window.µ`: a foreign `µdom` no longer hides a sane core in `µ` ("core not found").
- The NodeList checks in List and Move are realm-free (a NodeList from an iframe fans
  out).
- A malformed array target no longer prints `Array error` (it still gives nothing).

**Legacy**
- `µ.t` is unchanged — it always stops propagation. Existing code keeps working;
  new code delegates with `on: { e, sel, fn }`.

Sizes (gzip -9, no filename header), 2.3.0 → 2.4.0: `mode.esm.min.js` 7,522 → 8,669 B
min, 3,165 → 3,687 B gz; `mode.min.js` 7,488 → 8,624 B, 3,147 → 3,667 B gz;
`list.min.js` 1,586 → 1,664 B, 875 → 918 B gz; `move.min.js` 5,858 → 5,935 B,
2,000 → 2,039 B gz; `atom` and `data` unchanged. By piece, in the core (min / gz):
`css` +43 / +21; `on` +162 / +88 (of which `once` with `sel` +75 / +30); `before` /
`remove` / `empty` +478 / +185 (of which releasing bindings +153 / +70); `htms`
+206 / +109; the seam +38 / +31; `µ.ax` +256 / +116; cleanups −31 / −20.

## 2.3.0

The sand sweep: one minor that fixes everything a full audit of the core found
(about 600 probes in a real browser), so that silence can follow. Nothing is removed.
Every behavior change below fixes something nobody meant; all are in the README's
compatibility table.

**The window belongs to the first core; the family's home is the reserved handle
`µdom`.** The builds write `window.µ`, `µdom`, `µatom` and `µdata` only if they are
absent (`??=`), and ES-module importers always get their own binding. Mode List and
Mode Move register on `window.µdom` first, then `window.µ`: on a page whose `µ`
belongs to another library they install on the core and leave the other library
alone. A pre-existing non-Mode `window.µdom` is not overwritten (the family loader
handles that case: microtools ≥ 1.0.1). Before, a page with the classic core in its layout and a tool
importing the ESM core got its `µ` replaced by the module's copy — with a version
mismatch, the layout's code died silently. This does **not** merge two copies' state
(atoms, registries and animation queues stay per copy): one core per page is still the
recommendation.

**Behavior changes**
- `attr` booleans: `undefined` removes the attribute; `false` removes it too, except on
  `aria-*`/`data-*` names, where it writes `"false"` (`aria-expanded: false` stays
  expressible); `true` writes `"true"` (as before). `attr: { disabled: false }` used to
  write `disabled="false"` — which disables. `null` still reads in the main form; in the
  explicit `set` form and in a dict bound to an atom it removes (it wrote `"null"`, or
  left the old value).
- **`µ.version`**: the core says which Mode it is (stamped from `package.json` at build).
  `µ.l.length === 4` stays an auditor's trick, not a contract.
- `stop({ clear: true })` drops the queued entries: they never run and **their promises
  resolve**. A running `delay` is stopped too (its timer kept running and its `fn`
  fired). Move on an empty set (`µ('/.none/', …)`) resolves at once (it threw or hung).
- `each` iterates a snapshot: a callback that removes nodes from a live target
  (`childNodes`) skips none.
- **No result is `null`, always.** Reads on an empty set, traversal with no match or on
  the wrong target type (`prev`, `next`, `first`, `last`, `filter`, `children`, `childs`,
  `siblings`, `siblingsAll`, `parents`), and `find` with no match on a set give `null`;
  the keys after it are skipped. Before: `null`, `undefined`, `false` or an empty
  NodeList depending on the helper, and reads on an empty set threw.
- Traversal returns an **array** (it was a NodeList built by marking nodes with a
  temporary attribute and re-querying the whole document): no marks in anyone's DOM,
  works in detached trees, shadow roots and `<template>` content, and `filter` on the
  result works. `first`/`last` no longer end the phrase when they match.
- **Move iterates sets**: each element animates in its own queue and µ returns
  `Promise.all`; `offset`/`pos` read the first element. Before, an animation on a set
  rejected or never settled. The queue is per element, always.
- **List renders with a keyed minimal move**: a node already in place is not touched, so
  focus, selection, media, iframes and transitions survive a render (before, every
  render re-inserted every node).
- **Subscribers are isolated** (atom and DataStore): a throwing subscriber no longer
  starves the others; its error is re-thrown asynchronously instead of out of `set()`.
- **Any `Element` is an element**: SVG, MathML and elements from another frame stop
  being silent no-ops everywhere in µ.
- **Atoms bind only idempotent helpers** (`text`, `html`, `value`, `css`, `attr`,
  `classes`). An atom passed to `insert`, `on` or `wrap` is a usage error: it does
  nothing (it used to re-run, and accumulate, on every emission).
- **DataStore is honest**: the feed wins (an identical resend overwrites a `patch`);
  rows are copied on ingest (feeds that mutate their payload in place notify; `patch`
  never writes into the caller's array); removed rows and fields notify `null` to their
  subscribers and cells, which are then pruned.
- An `HTMLCollection` is a set (target or `insert` content), snapshotted at the call.

**Fixes against the documented contract**
- `find` on a set collected matches by appending them to a scratch element — which
  removed them from the document; `/sel/` on a set produced `"[object NodeList]"` text
  nodes. It now collects into an array and moves nothing.
- `insert` trims an HTML string before deciding it is HTML (template-literal markup with
  surrounding whitespace was silently ignored).
- `stop({ clear: true })` empties the real queue instead of forking a second one; a
  paused tween can be stopped, and it settles (`resume` no longer resurrects it).
- The move queue always advances: a throw in an animation or in its `fn` rejects that
  entry's promise and the next entry runs (it used to wedge the element for good).
- `classes.replace` works (`replace: ['old', 'new']`).
- `null` / `'get'` on `attr`, `css` and `list` no longer throw.
- `slideUp` twice stays reversible (it stored `display: none`).
- `wrap` with a fragment wrapper leaves the element in place (it vanished); the wrapper
  is cloned shallow, as the types now say.
- A newline in a selector is a space: a multi-line descendant selector keeps its meaning.
- Dispatch keys never reach `Object.prototype` (`valueOf`, `constructor`… ran inherited
  members and returned internals).
- `parents` stops at the element tree (it threw inside shadow roots and fragments).
- Easing accepts `easing` and its alias `e`.
- `value` bound to a read-only source (no `set`) is one-way instead of throwing.
- List: a failing first render leaves no live subscription; `key` runs once per item.
- `µ.ax` always settles: timeout and abort reject like a network error.
- DataStore: the payload hash covers `fields` (a schema change with equal values was
  dropped); cell cache keys no longer collide.
- `computed` evaluates its getter once at creation; an `effect` cleanup runs at most once.
- Types: `ModeResult` (reads need no cast), the main `attr` form, `classes` `has`/`list`/
  `replace`, the `[selector, container]` tuple, `list` as a command, `µ.d`/`µ.t` returns,
  `window.µatom`/`µdata`; no more `µ._ext = install` advice (the import is the
  installation; it composes).

Not in this release: re-entrant `atom.set` ordering, a `signal` option to release a
binding, and `pause` for the fade/slide families (documented as tween-only).

Sizes (gzip -9), 2.2.0 → 2.3.0: `mode.esm.min.js` 7,762 → 7,522 B min, 3,078 → 3,181 B gz;
`mode.min.js` 7,728 → 7,488 B, 3,055 → 3,159 B gz; `move.min.js` 5,397 → 5,858 B,
1,764 → 2,012 B gz; `list.min.js` 1,456 → 1,586 B, 809 → 887 B gz; `data.min.js`
2,461 → 2,567 B, 1,143 → 1,175 B gz; `atom.min.js` 1,113 → 832 B, 630 → 542 B gz.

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
