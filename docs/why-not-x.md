# Why not X?

Modern UI tooling optimizes for developer convenience; the reader pays for it in
downloaded, parsed and executed bytes. Before asking how easy something is to build,
ask how much code it takes to exist — and to keep running.

Every stack below is compared on the same two concrete tasks. Sizes are **minified,
without gzip**, and intentionally conservative and approximate.

---

## Reference case 1 — multi-list sortable

Multi-list sortable, cross-list dragging, touch + pointer support, empty-list handling,
no visual glitches. This is the sortable demo in this repository (core `µ` only).

| Stack | What you need | Approx. weight (min) |
|-------|---------------|----------------------|
| jQuery | jQuery + jQuery UI (or a sortable plugin) | ≈ 90–120 KB |
| React | React + ReactDOM + a sortable library | ≈ 45–70 KB |
| Vue | Vue + a sortable library | ≈ 35–60 KB |
| **Mode** | mode.js core **7.4 KB** + demo code ≈ 1.5 KB | **≈ 8.9 KB** |

Most jQuery sortable solutions depend on jQuery UI, which alone outweighs the entire
Mode stack for this task.

---

## Reference case 2 — live-data table

A table of **500 instruments** updating from a feed: per-cell reactive updates (only the
cells whose values changed repaint), a two-way user field (an editable column the reader
owns, which survives feed refreshes), and stable scrolling under a high update rate. This
is the coinlist scenario.

| Stack | What you need | Approx. weight (min) |
|-------|---------------|----------------------|
| React | React + ReactDOM + a state library + list virtualization | ≈ 60–90 KB |
| Vue | Vue + a store + list virtualization | ≈ 45–70 KB |
| **Mode** | mode.js core + atom + data | **≈ 11 KB** |

At 500 rows updating continuously, the framework stacks reach for list virtualization to
keep re-render cost bounded, and for a state library to keep updates granular. Mode Data
diffs the feed at three levels (payload → row → cell) and hands each changed field to the
DOM through the atom protocol, so only the cells that moved are written — no virtualization
layer, no diff of a shadow tree. The two-way user field is a writable cell that the feed
does not overwrite unless it re-injects the value.

```js
const store = new DataStore("symbol")
µ(priceCell, { text: store.cell("BTC", "price"), clss: dirClass })
```

---

Numbers are labeled approximate on purpose: exact totals depend on versions and which
helper libraries a team picks. The gap is structural, not incidental — the frameworks
ship a runtime to manage a tree they own; Mode ships a grammar for the tree the browser
already has.
