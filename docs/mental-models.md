# Mental Models

Five models for working with Mode 2.0. Each is small; together they are the whole
way of thinking.

---

## 1. µ is a DOM crafter, not a component factory

µ does not produce components. It reads, writes and binds native nodes at whatever
granularity the moment requires — one attribute, one text node, a whole list. There is
no unit you must adopt, no tree you must own. You point µ at an element and phrase what
should happen:

```js
µ("#price", { text: "42.10" })
µ("/tr.stale/", { classes: { add: "flash" } })
```

The output is always a plain element or NodeList. Think in surfaces to touch, not
components to mount.

---

## 2. Grammar and vocabulary

The core is a **grammar**: selection, reading, writing, traversal, binding — the fixed
rules for phrasing DOM work. Modules are **vocabulary** you install into that grammar:
Mode Move adds `slideUp`/`animate`, Mode List adds `list`. The import is the
installation, and each module registers against the core it finds:

```js
import µ from "@microdom/mode"
import "@microdom/mode/move"    // vocabulary: animation
import "@microdom/mode/list"    // vocabulary: keyed rendering
```

Learn the grammar once; add only the words a page actually speaks.

---

## 3. The atom protocol — two methods

A reactive source is any object with `get()` and `sub(fn)`. That is the entire contract.
Hand one to a helper and µ keeps that helper in sync; hand a plain value and it writes
once:

```js
µ("#price", { text: 42 })         // writes once
µ("#price", { text: priceAtom })  // keeps writing
```

A Mode Atom, a Mode Data cell, or your own object all bind the same way, because they all
speak the same two methods. Bindings are granular: only the cell that changed is touched.

**One subscription per helper.** An element holds one reactive binding per helper.
Binding the same helper reactively again releases the previous binding — silently, by
design: that is what keeps re-renders leak-free. So two reactive `attr` binds do not add
up; the second replaces the first:

```js
// ✗ the second bind releases the first: only aria-busy stays live
µ(btn, { attr: computed(() => ({ title: label.get() }), [label]) })
µ(btn, { attr: computed(() => ({ "aria-busy": String(busy.get()) }), [busy]) })

// ✓ one computed derives the whole command
µ(btn, { attr: computed(() => ({
  title: label.get(),
  "aria-busy": String(busy.get()),
}), [label, busy]) })
```

The duplicate-key trick (`{ attr: …, _attr: … }` — underscores are stripped, so the same
helper runs twice in one call) is for **plain writes only**. With atoms, the second key
is a re-bind and releases the first.

---

## 4. Classes are state

**Classes are state, not decoration.** Static design lives in the cascade — zero classes.
State lives first in native attributes (`disabled`, `aria-*`, `:checked`). A class is the
marker of last resort: a circumstance no native tag can express — a price turning `neg`,
a row going `stale`. That's why Mode markup stays clean: every class you *do* see means
something is happening right now.

In a live table, the price cell carries no class until it moves; then a bound computed
sets exactly one:

```js
µ(cell, { clss: computed(() => ({ [dir.get()]: true }), [dir]) }) // "pos" or "neg"
```

Read the markup and you read the live state — nothing decorative in the way.

---

## 5. Defaults are decisions already made

A good default is *state you never have to compute*. If the common case is expressed in
the cascade and in native attributes, the running code has nothing to decide for it — the
decision was made once, at authoring time, and sits there for free. Reach for a binding
only where the value genuinely changes at runtime; leave everything else to the defaults
the platform already gives you. The cheapest update is the one that never runs.
