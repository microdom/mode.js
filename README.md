
# Mode JS

**Mode JS** is a low-level interaction engine for the web — the grammar of the
**Microdom** ecosystem. One function, `µ`, reads and writes the DOM through a
small, composable command vocabulary.

```js
µ("#price", { text: 42 })        // writes once
µ("#price", { text: priceAtom }) // keeps writing
```

That second line is the whole idea. Pass a plain value and µ writes it. Pass a
**reactive source** and µ stays subscribed — the DOM tracks the source until it
is re-bound. Only the helpers where writing again means "set again" bind
(`text`, `html`, `value`, `css`, `attr`, `classes`).

---

## The atom protocol

A reactive source is any object with two methods:

```
get()                    → the current value
sub(fn, runNow = true)   → subscribe; returns an unsubscribe function
```

That's the entire contract. Anything that speaks it — a Mode Atom, a Mode Data
cell, your own object — can be handed to any helper (`text`, `html`, `value`,
`css`, `classes`, `attr`) and µ keeps that helper in sync. Re-binding the same
helper on an element (through any element of a bound set) releases the previous
subscription first: no leaks, no double writers.

```js
import { atom, computed } from "@microdom/mode/atom"

const price = atom(9.99)
µ("#price", { text: computed(() => `$${price.get()}`, [price]) })
price.set(12.50)                 // #price updates on its own

µ("#qty", { value: qtyAtom })    // two-way for form controls
```

> **One reactive subscription per helper, per element.** Binding `attr`/`css`/`classes`
> reactively a second time releases the previous binding, silently and by design —
> derive the whole command from one computed. The duplicate-key trick
> (`attr`, `_attr`, `attr_` in one call) is for plain writes only.
> See [docs/mental-models.md](docs/mental-models.md#3-the-atom-protocol--two-methods).

---

## The family

| Module     | Import                    | One line |
|------------|---------------------------|----------|
| mode.js    | `@microdom/mode`          | The grammar: select, read, write, traverse, bind. |
| Mode Atom  | `@microdom/mode/atom`     | The unit of state: `atom`, `computed`, `effect`. Zero DOM. |
| Mode List  | `@microdom/mode/list`     | Keyed list rendering with lifecycle — nodes keep their identity and their state (focus, selection, media). |
| Mode Data  | `@microdom/mode/data`     | Columnar store for high-frequency feeds; cells speak the atom protocol. |
| Mode Move  | `@microdom/mode/move`     | Animation and movement, chained through the same `µ(...)` call. |

Every module is independent and **zero-dependency**.

---

## Install

```bash
npm install @microdom/mode
```

```js
import µ from "@microdom/mode"
// or: import { µ, html } from "@microdom/mode"
```

**Browser — native ES module (CDN, pinned):**
```html
<script type="module">
  import µ from "https://cdn.jsdelivr.net/npm/@microdom/mode@2/dist/mode.esm.min.js"
  µ("body", { /* ... */ })
</script>
```

**Browser — classic `<script>` (global `µ`):**
```html
<script src="https://cdn.jsdelivr.net/npm/@microdom/mode@2/dist/mode.min.js"></script>
<script>
  const html = String.raw   // optional: editor highlighting for µ templates
  µ("body", { html: html`<p>hello</p>` })
</script>
```

`html` is `String.raw` — a naming convenience so editors colorize your template
strings. µ takes plain strings; the tag does not process escapes, so write real
newlines.

> **The window belongs to the first core on the page; the family's home is the
> reserved handle `µdom`. ES-module importers always get their own binding.** The
> builds write `µ`, `µdom`, `µatom` and `µdata` only if they are absent — loading a
> second copy never replaces the page's core, its bindings or its extensions, and a
> page whose `window.µ` belongs to another library keeps it: the core is still at
> `µdom`, and Mode List and Mode Move register there first. A pre-existing
> `window.µdom` that is not Mode is not overwritten either; that case is the family
> loader's to handle (microtools ≥ 1.0.1), not the core's. Two copies never merge
> state (atoms, registries and animation queues stay per copy): one core per page is
> still the recommendation.
>
> `µ.version` says which Mode this is (`"2.3.0"`).


---

## Extensions — the import is the installation

Mode List and Mode Move extend the core. Importing them installs them:

```js
import µ from "@microdom/mode"
import "@microdom/mode/move"    // registers the animation vocabulary
import "@microdom/mode/list"    // registers the list vocabulary

µ("#panel", { slideUp: { t: 300 } })
µ("#books", { list: { source: booksAtom, key: b => b.id, mount } })
```

Import the core before any extension — extensions register against it at import time.

Registration is **composable**: each extension wraps the previous `µ._ext`
instead of replacing it, so several can coexist in one dispatch. It is also
**guarded** — loaded without the core present, an extension warns and no-ops
rather than throwing. For script tags, load `mode.min.js` first, then the
extension's `.min.js`.

---

## Reading values

On a dispatch key, `null` or the string `'get'` triggers read mode:

```js
µ("#price", { text: "get" })          // read textContent
µ("#name",  { value: null })          // read a control's value
µ("#el",    { attr: { id: null } })   // read one attribute
```

The sentinel applies only at the dispatch-key level, never inside nested option
objects — so `µ(form, { attr: { method: "get" } })` still *sets* `method="get"`.
Finite numbers and bigints passed to `text`/`html`/`value` are coerced to
strings; `NaN` and `±Infinity` are ignored.

## Sets

A selector between slashes (`'/li/'`, `['/i/', box]`), a NodeList, an
HTMLCollection or an array of elements is a set. Every write acts on the whole
set — animations included, each element in its own queue; every read returns the
first element's value. Live collections are snapshotted at the call: what you
selected is what you operate on. Any element counts — SVG, MathML, or one from
another frame.

**No result is `null`, always.** A read on an empty set, a traversal that matches
nothing (`prev`, `next`, `first`, `last`, `filter`, `children`, `parents`, `find`…)
or that does not apply to the target gives `null`, and the keys after it are
skipped. A traversal that finds several elements gives an array.

```js
µ(["/i/", box], { attr: { del: "aria-current" } })   // removed from every <i>
µ(["/i/", box], { attr: { tog: "hidden" } })         // each flips by its own state
µ(["/i/", box], { attr: { get: "aria-current" } })   // read: the first <i>
```

Writes run on a snapshot, so a live list that shrinks while you write skips no
node. `attr` values:

| value | does |
|---|---|
| `null` | reads (the main form's read sentinel) |
| `undefined` | removes |
| `false` | removes — except on `aria-*` / `data-*`, where it writes `"false"` |
| `true` | writes `"true"` |
| anything else | is written as a string |

`µ(btn, { attr: { disabled: false } })` enables the button;
`{ 'aria-expanded': false }` writes `"false"`. In the explicit `set` form and in a
dict bound to an atom, `null` removes (nothing can read there). Enumerated attributes
outside `aria-*`/`data-*` (`draggable`, `spellcheck`, `translate`, `contenteditable`):
`false` removes them — pass the string `"false"` if you need it. `insert` takes one home: on a set, the first element receives the node —
a node lives in one place; clone it yourself if you want copies.

`insert` takes an HTML string or any DOM content: an element (SVG included), a
text node, a fragment, or an Array/NodeList of nodes — appended in order, moved,
not copied:

```js
const kids = [...panel.childNodes]
µ(panel, { html: "", insert: kids })   // put the same live nodes back
```

---

## Versioning & compatibility

Mode follows semver: a patch fixes, a minor adds or fixes without removing anything,
a major may remove or change documented behavior. Pin `@2` and you get every 2.x.

| Release | Compatibility note |
|---|---|
| 2.3.0 | Behavior changes (all fixes of what nobody meant), in short: see the table below. Nothing removed. |
| 2.3.0 + microtools 1.0.0 | microtools 1.0.0 works with core 2.3.0 unless the page already defines a non-Mode `window.µ`; in that case the tool does not start and prints nothing (before 2.3.0 the same page broke the other library instead). Upgrade the tool to ≥1.0.1. |
| 2.2.0 | `attr` explicit writes now iterate NodeLists (were first-element-only, against the documented contract); `insert` accepts Node/Array/NodeList/fragment (were silently ignored) and, on a set of targets, inserts into the first (was a TypeError). Nothing removed; single-element behavior unchanged. |
| 2.1.0 | `µ.l` gains an optional 4th `options` argument; additive. |

2.3.0 in one table:

| Was | Now |
|---|---|
| `attr: { disabled: false }` wrote `"false"` (and disabled) | `false`/`undefined` remove (except `aria-*`/`data-*`: `"false"`), `true` writes `"true"` |
| traversal results were NodeLists marked via a temporary attribute | arrays, no marks; `filter` on them works |
| no result was `null`, `undefined`, `false` or an empty list, by helper | `null`, always; the following keys are skipped |
| `find` on a set moved the matches out of the document | it collects them, nothing moves |
| move on a set rejected or hung | every element animates; µ returns `Promise.all` |
| a list render re-inserted every node | only moved nodes are touched |
| a throwing subscriber stopped the others (and threw out of `set`) | it is isolated and re-thrown asynchronously |
| SVG / MathML / cross-frame elements were silent no-ops | they are elements |
| an atom on `insert`/`on`/`wrap` re-ran per emission | atoms bind only idempotent helpers |
| a second classic core replaced `window.µ` | the first core keeps the window; the family's home is `µdom` |
| no way to ask which Mode is loaded | `µ.version` |
| `stop({ clear })` dropped entries that kept running (a forked queue) | dropped entries never run; their promises resolve |
| move on an empty set threw or never settled | it resolves at once |

Details in the [CHANGELOG](CHANGELOG.md).

---

## Philosophy

> **Most of the web is content. It shouldn't cost application infrastructure.**
>
> Not a smaller version of the app stack — a different model for the pages that
> never needed one.

Read more in [`docs/philosophy.md`](docs/philosophy.md),
[`docs/mental-models.md`](docs/mental-models.md) and
[`docs/why-not-x.md`](docs/why-not-x.md).

## License

MIT
