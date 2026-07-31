# Philosophy

**Most of the web is content. It shouldn't cost application infrastructure.**
Blogs, news sites, documentation, catalogs — more than half the web serves pages, not
apps. Microdom is an engineering standard for exactly that web: full interactivity,
reactive data, animation — built on the browser's native engine, in kilobytes that
respect the reader's battery, data plan and RAM.

## The resource argument

This is a measurable claim, not a preference. A page assembled from an application
framework ships and then runs a runtime the content never needed:

- **Browser RAM.** Each framework app keeps its component tree, virtual DOM and state
  graph resident. A single tab commonly holds tens of megabytes of JS heap beyond the
  document itself; a 10-tab session of such apps easily exceeds **1 GB** of resident
  memory. Native pages hold the document and not much more.
- **Mobile data and battery.** Every megabyte of shipped JavaScript is downloaded over
  the reader's connection, then parsed, compiled and executed on the reader's CPU —
  the most energy-expensive work a page does. On content that could have been static,
  that cost is paid on every cold visit, disproportionately on low-end phones.
- **Process overhead.** Hydration, scheduling and re-render cycles run for pages whose
  content never changes after paint. Multiplied by millions of page views, the aggregate
  is real infrastructure — CPU, energy, memory — spent to display text and images.

Microdom does not reduce the application stack; it declines to install one where pages
never required it. The core is **7.5 KB** minified; grammar + atom + list + data is
**14.3 KB**; with Move, **20.3 KB**. Zero dependencies, no build step.

## Three doctrines, one synthesis

**The same synthesis that shortens the code shortens the execution.** What you don't
write, the browser doesn't run: no virtual DOM to diff, no render cycles to schedule, no
wrappers to allocate. Granular bindings touch only the cell that changed. And a good
default is *state you never have to compute* — a decision already made, sitting there,
free. Readability, weight and runtime economy are not three virtues: they are one
synthesis, seen from three sides.

The weight numbers above are the visible face of this. The other two faces follow from
the same decision — to phrase the native platform rather than replace it.

**µ doesn't wrap the DOM — it phrases it.** Every output is a plain native element or
NodeList: no wrapper objects, no library residue mounted on nodes, no re-implemented
events. µ abstracts the *phrasing* of your code, never the objects it hands you. That's
why Mode coexists with any other library, and why leaving it costs nothing: your DOM was
native all along.

Because nothing is wrapped, there is nothing to reconcile and nothing to tear down. An
element touched by µ is indistinguishable from one written by hand — which is what makes
the runtime economy above possible in the first place.

**Classes are state, not decoration.** Static design lives in the cascade — zero classes.
State lives first in native attributes (`disabled`, `aria-*`, `:checked`). A class is the
marker of last resort: a circumstance no native tag can express — a price turning `neg`,
a row going `stale`. That's why Mode markup stays clean: every class you *do* see means
something is happening right now.

This is the same principle applied to markup: express state where the platform already
expresses it, and reach for a class only for the residue the platform cannot name. The
document stays legible to browsers, assistive technology and machine readers alike.

---

**Not a smaller version of the app stack — a different model for the pages that never
needed one.**
