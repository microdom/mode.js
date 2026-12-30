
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
newlines. **`html` escapes nothing**: for markup that carries data, use `htms`
(see [HTML with data](#html-with-data-htms)).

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

## HTML with data: `htms`

A string that starts with `<` is HTML to µ — `µ('<li>…</li>')`, `html`, `insert`,
`before`, `after`. That stays. When the markup carries data, build it with
`htms` (since 2.4.0): the literal parts stay HTML, every interpolation is
escaped.

```js
import µ, { htms } from '@microdom/mode'    // classic builds: µ.htms

const items = ['Ana', 'Luis & Co', '<img src=x onerror=alert(1)>']
µ('#list', { html: htms`<ul>${items.map(i => htms`<li>${i}</li>`)}</ul>` })
// <ul><li>Ana</li><li>Luis &#38; Co</li><li>&#60;img …&#62;</li></ul>
```

A nested `htms` is not escaped again, an array is joined with nothing,
`null`/`undefined` give an empty string and `0` gives `"0"`. With `text:` you
need no tag at all: text is never parsed (and `text: htms`…`` shows the entities
as they are).

**What `htms` protects: text, and attribute values in quotes. What it does not,
by design:**

| Where | Why it passes | Write instead |
|---|---|---|
| an unquoted attribute — `` htms`<a href=${x}>` `` | a space in `x` starts a new attribute | quote it: `href="${x}"` |
| a URL — `href="${url}"` | `javascript:…` has nothing to escape | check the scheme yourself |
| inside a literal handler — `onclick="go('${x}')"` | the browser decodes `&#39;` back into a quote | `on: { e: 'click', fn }` |

Every HTML write of µ goes through one replaceable function, `µ.hw(el, value)`
(the seam): the `html` helper, the parser and the content of
`insert`/`before`/`after`. The core ships no Trusted Types policy; an add-on
can replace `µ.hw` to write through one and to make µ accept a `TrustedHTML`.

---

## Requests with progress

`µ.ax` is a promise around `XMLHttpRequest`, so it can report progress, which
`fetch` cannot do for uploads.

```js
const bar = µ('#bar')
const req = µ.ax({
  url: '/upload', method: 'POST', data: formData,      // FormData: files travel as is
  up: e => e.lengthComputable && µ(bar, { attr: { value: e.loaded / e.total } }),
  progress: e => {},                                    // download progress, same event
})
µ('#cancel', { on: { e: 'click', fn: () => req.abort(), once: true } })

try {
  const { response } = await req                        // JSON parsed when it parses
} catch ({ status, response }) {
  // status 0: aborted, network error or timeout. 4xx/5xx: response is the body
}
```

- `up` is attached only when you pass it (an upload listener can force a CORS
  preflight).
- `req.xhr` and `req.abort()` exist from the first moment; a late `abort()`
  does nothing.
- `responseType: 'blob' | 'arraybuffer' | 'json' | 'document'` hands
  `xhr.response` back untouched; `credentials: true` sets `withCredentials`.
- Chains are plain `await`s, one after the other; `Promise.all` for parallel.
- No success/error callbacks: that is the promise.

---

## Versioning & compatibility

Mode follows semver: a patch fixes, a minor adds or fixes without removing anything,
a major may remove or change documented behavior. Pin `@2` and you get every 2.x.

| Release | Compatibility note |
|---|---|
| 2.4.0 | Additive: `css` variables, `on` options and delegation, `before`/`remove`/`empty`, `htms`, the seam `µ.hw`, `µ.ax` progress/abort. One behavior change: `after` (and the new `before`) with no element to anchor return `null` (was `false`). `µ.t` is unchanged and legacy. |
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

2.4.0 in one table:

| Was | Now |
|---|---|
| `css: { '--gap': '4px' }` did nothing | it sets the variable; `null`/`''` remove it |
| `on` was always a bubble listener, no options | the entry is the options object: `sel`, `signal`, `once`, `passive`, `capture` |
| delegating meant `µ.t(e, sel)`, which stops propagation | `on: { e, sel, fn(e, el) }` leaves the event alone |
| `after` took only a node | `after` and `before` take what `insert` takes |
| `after` with no element returned `false` | `null`, and the following keys are skipped |
| removing an element kept its atom bindings alive | `remove`/`empty` release them |
| `µ.ax` had no progress and no way to cancel | `progress`, `up`, `.abort()`, `.xhr`, `responseType`, `credentials` |
| a 4xx rejection lost the parsed body | it carries `response` |
| `['sel', document]` threw | `document` is a container |
| List and Move missed the core behind a foreign `µdom` | they find the core by fingerprint |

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
