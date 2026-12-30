/*!
 * Mode.js — TypeScript Definitions
 * MIT License
 * Copyright (c) 2025 Silvio Corigliano
 * https://github.com/microdom/mode.js
 */

// ---------------------------------------------------------------------------
// Primitive types
// ---------------------------------------------------------------------------

/**
 * Any value accepted as a target by µ. Any `Element` counts (HTML, SVG, MathML,
 * elements from another frame). An `HTMLCollection` is snapshotted into an array
 * at the call. `[selector, container]` scopes the query to `container` (an
 * element, a selector, or `document`).
 */
export type ModeSelector =
  | string | ModeHtms | Element | NodeList | HTMLCollection | Element[]
  | [string, string | Element | Document];

/** The value held as the working selection: one element, a set, or nothing (null). */
export type ModeTarget = Element | NodeList | Element[] | null;

/**
 * What a µ call returns. By design it depends on the phrase: the working
 * selection (`Element`, `NodeList`, `Element[]`, a `DocumentFragment` for
 * multi-root markup), `null` when there is no result, a read's value
 * (`string`, `boolean`, `string[]`, a dict), `{ top, left }` from `offset`/`pos`,
 * or a `Promise` when the phrase animates. Typed `any` so reads need no cast.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ModeResult = any;

/** Generic DOM event handler */
export type ModeEventHandler = (event: Event) => void;

/** Handler of a delegated `on` entry: `el` is the descendant that matched `sel`. */
export type ModeDelegatedHandler = (event: Event, el: Element) => void;

/**
 * The atom protocol: any object exposing `get()` and `sub()` is a reactive
 * source. Passing one as a helper value binds it — µ keeps that helper in sync
 * with the atom (see `bindAtom`), instead of writing once.
 */
export type Atom<T> = {
  get(): T;
  sub(fn: (v: T) => void, runNow?: boolean): () => void;
};

/** A helper value that may be a plain value or a reactive atom of it. */
export type Bindable<T> = T | Atom<T>;

/** Content accepted by `text` / `html`: strings, finite numbers, bigints, or an atom of those. */
export type ModeContent = Bindable<string | number | bigint>;

/**
 * What `htms` returns: a `String` object µ treats as HTML whose interpolations
 * are already escaped. Nested in another `htms`, it is not escaped again.
 */
export interface ModeHtms extends String {}

/**
 * Content accepted by `insert`, `before` and `after`: an HTML string (or `htms`),
 * a `Node` (element incl. SVG, text node, fragment), or a list of nodes (moved, in
 * order, from a snapshot).
 */
export type ModeNodeContent = string | ModeHtms | Node | Node[] | NodeList | HTMLCollection;

// ---------------------------------------------------------------------------
// `on` command
// ---------------------------------------------------------------------------

/**
 * A listener attached to another target `tg` (an element, a set, `window`,
 * `document`) instead of the current selection. It is not delegation: no
 * selector matching happens.
 */
export interface ModeDelegatedListener {
  fn: ModeEventHandler;
  tg: EventTarget | NodeList | Element[];
}

/**
 * Config object for the `on` command. The entry itself is the options object
 * handed to `addEventListener`: without `sel`/`signal`/`once`/`passive`/`capture`
 * it behaves as before 2.4.0 (bubble phase; the browser dedupes the same `fn`).
 *
 * @example
 * µ('#btn', { on: { e: 'click', fn: (e) => console.log(e) } })
 *
 * @example
 * // Delegation: one listener on the host; the event is left untouched
 * µ('#list', { on: { e: 'click', sel: '.row', fn: (e, row) => open(row) } })
 *
 * @example
 * // Removable
 * const ac = new AbortController()
 * µ(panel, { on: { e: 'keydown', fn: onKey, signal: ac.signal } })
 * ac.abort()
 */
export interface ModeOnConfig {
  /** Event name or list of event names */
  e: string | string[];
  /** Handler attached to the current selection. With `sel`, it receives `(event, matchedEl)`. */
  fn?: ModeEventHandler | ModeDelegatedHandler;
  /** Listener(s) attached to another target `tg` (the options below apply too) */
  l?: ModeDelegatedListener | ModeDelegatedListener[];
  /**
   * Delegation: `fn(e, el)` runs when the event starts inside a descendant of the
   * target matching `sel` (`el`: the closest match). No `preventDefault`, no
   * `stopPropagation`. Survives re-renders of the content.
   */
  sel?: string;
  /** `abort()` removes the listener, delegated or not. Leave the key out rather than passing `null` (the browser throws). */
  signal?: AbortSignal;
  /** One call of `fn`. With `sel`: the first matching event, then the listener leaves that host. */
  once?: boolean;
  passive?: boolean;
  capture?: boolean;
}

// ---------------------------------------------------------------------------
// `css` command
// ---------------------------------------------------------------------------

/**
 * Map of camelCase CSS properties to their values. A `--` key is a custom
 * property (written with `setProperty`). `null` clears: on a `--` key it
 * removes the variable (`''` too), on a normal key it clears the property.
 *
 * @example
 * µ('.box', { css: { backgroundColor: 'red', display: 'none' } })
 * µ(':root', { css: { '--gap': '8px' } })
 * µ(document.documentElement, { css: themeAtom })   // reactive theming
 */
export type ModeCSSCommand = Record<string, string | number | null | undefined>;

// ---------------------------------------------------------------------------
// `classes` / `clss` command
// ---------------------------------------------------------------------------

/**
 * Keys map to `classList` methods; writes act on every element of a set.
 * `has` and `list` read the first element (and end the phrase with the value).
 *
 * @example
 * µ('.el', { classes: { add: 'active', remove: ['foo', 'bar'] } })
 * µ('.el', { classes: { replace: ['old', 'new'] } })
 * µ('.el', { classes: { has: 'active' } })   // → boolean (null on an empty set)
 */
export type ModeClassOperation = 'add' | 'remove' | 'toggle';
export type ModeClassesCommand = Partial<Record<ModeClassOperation, string | string[]>> & {
  /** Replace one class with another: `[oldName, newName]` */
  replace?: [string, string];
  /** Read: does the first element have this class? */
  has?: string;
  /** Read: the first element's classes */
  list?: true;
};

// ---------------------------------------------------------------------------
// `attr` command
// ---------------------------------------------------------------------------

/**
 * An attribute value. `undefined` removes the attribute; `false` removes it too,
 * except on `aria-*` / `data-*` names, where it writes `"false"`; `true` writes
 * `"true"`; anything else is written as a string. In the main form `null` reads;
 * in `set` and in a bound dict `null` removes. Enumerated attributes outside
 * `aria-*`/`data-*` (`draggable`, `spellcheck`…): `false` removes — pass `"false"`.
 */
export type ModeAttrValue = string | number | boolean | undefined;

/**
 * Attribute manipulation, explicit form. On a set, writes (`set`, `del`, `tog`)
 * act on every element; reads (`get`, `has`, `list`) return the first's (null on
 * an empty set).
 *
 * @example
 * µ('input', { attr: { set: { placeholder: 'Type here…' } } })
 * µ('input', { attr: { del: 'disabled' } })
 */
export interface ModeAttrExplicit {
  /** Set one attribute (exactly one pair): `{ attrName: attrValue }` */
  set?: Record<string, ModeAttrValue>;
  /** Get the value of an attribute by name */
  get?: string;
  /** Remove an attribute by name */
  del?: string;
  /** Check whether an attribute exists by name */
  has?: string;
  /** Toggle a boolean attribute by name — each element by its own state */
  tog?: string;
  /** List all attribute names on the element */
  list?: true;
}

/**
 * `attr` takes the explicit form or the main form: `{ name: value }` (several at
 * once; `false`/`undefined` remove, `true` writes `""`) and `{ name: null }` to read.
 *
 * @example
 * µ('button', { attr: { disabled: false, title: 'Save' } })
 * µ('#el', { attr: { id: null } })   // → the id
 */
export type ModeAttrCommand = ModeAttrExplicit | Record<string, ModeAttrValue | null>;

// ---------------------------------------------------------------------------
// Commands object (second argument to µ)
// ---------------------------------------------------------------------------

/**
 * All commands that µ can execute on the current selection when passed as
 * the second argument.
 *
 * Every key is optional; they are processed in the order they appear in the
 * object (JavaScript property iteration order).
 *
 * A dispatch-key value of `null` or the string `'get'` triggers read mode
 * (e.g. `{ html: 'get' }`, `{ offset: null }`). The sentinel applies only at
 * this top level — nested option objects are untouched, so `attr: { method:
 * 'get' }` still SETS `method="get"`. To write the literal string `'get'` as
 * content, use the DOM property directly (`el.textContent = 'get'`).
 *
 * Animation commands (Mode Move) return Promises; when an object contains
 * several, µ dispatches all of them (serialized per element via the queue) and
 * returns a single Promise that resolves when the whole choreography ends.
 */
export interface ModeCommands {
  /**
   * Set `innerHTML` of the selection. Finite numbers and bigints are coerced to
   * strings (NaN/±Infinity are ignored). An `Atom` keeps it updated. `null` /
   * `'get'` read the first element's innerHTML.
   */
  html?: ModeContent | ModeHtms | null | 'get';

  /**
   * Set `textContent` of the selection. Finite numbers and bigints are coerced
   * to strings (NaN/±Infinity are ignored). An `Atom` keeps it updated. `null` /
   * `'get'` read the first element's textContent.
   */
  text?: ModeContent | null | 'get';

  /**
   * Get/set a form control's `.value` (checkbox/radio → `.checked` with a
   * boolean). An `Atom` makes it two-way: atom → control and input/change →
   * atom. `null` / `'get'` read the current value.
   */
  value?: Bindable<string | number | bigint> | boolean | null | 'get';

  /**
   * Insert content into the selection. A node lives in one place: on a set,
   * the first element receives it (clone it yourself for copies).
   * - HTML string → trimmed, parsed and appended (text before/after the markup: ignored)
   * - `Node` (element incl. SVG, text node, fragment) → appended
   * - Array / NodeList / HTMLCollection of nodes → appended in order from a snapshot (nodes move)
   * Not bindable: an atom here does nothing (insert accumulates).
   */
  insert?: ModeNodeContent;

  /**
   * Insert content (what `insert` takes) as the previous sibling of the first
   * element. The selection stays on the element. No element to anchor → `null`
   * and the following keys skip.
   */
  before?: ModeNodeContent;

  /**
   * Take the element (each of a set) out of the DOM. Runs only with a truthy
   * value (`remove: 1`); `false`/`undefined`/`null`/`0`/`''` do nothing. Releases
   * the atom bindings µ made on it and its descendants (not `list:` registries,
   * not `on` listeners: use `signal`).
   */
  remove?: unknown;

  /** Clear the element's content (each of a set). Truthy only, like `remove`; releases the descendants' bindings. */
  empty?: unknown;

  /** Attach one or more event listeners to the selection. Not bindable. */
  on?: ModeOnConfig | ModeOnConfig[];

  /** Iterate over each element: a set passes `(el, i, list)`, one element `(el)` */
  each?: (element: Element, index?: number, list?: NodeList | Element[]) => void;

  /**
   * Replace the current selection with the return value of `fn`.
   * Useful for chaining custom transformations.
   */
  proceed?: (current: ModeTarget) => ModeTarget;

  /**
   * Find descendants of the current selection. Nothing is moved.
   * - Plain selector → `querySelector` (on a set: the first match per element, collected)
   * - `/selector/` syntax → `querySelectorAll` (on a set: every match, collected)
   * On a set the result is an array; no match is `null`.
   */
  find?: string;

  /** Apply one or more CSS style properties (camelCase keys). An `Atom` keeps them updated. */
  css?: ModeCSSCommand | Atom<ModeCSSCommand>;

  /** Manipulate CSS classes via `classList` methods. An `Atom` keeps them updated. */
  classes?: ModeClassesCommand | Atom<ModeClassesCommand>;

  /** Alias for `classes` */
  clss?: ModeClassesCommand | Atom<ModeClassesCommand>;

  /** Manipulate element attributes. An `Atom` keeps them updated. */
  attr?: ModeAttrCommand | Atom<ModeAttrCommand>;

  // Traversal: the result becomes the selection for the following keys. A set
  // result is an `Element[]`; no result (or the wrong target type) is `null`,
  // and the remaining keys are skipped.

  /** Move selection to the previous sibling, optionally filtered by a selector */
  prev?: string | null;

  /** Move selection to the next sibling, optionally filtered by a selector */
  next?: string | null;

  /** Collect the ancestor elements (stops at the element tree: document, fragment, shadow root) */
  parents?: string | null;

  /** Collect direct child elements, optionally filtered by a selector */
  childs?: string | null;

  /**
   * Insert content (what `insert` takes) as the next sibling of the first
   * element; the selection stays on the element. No element to anchor → `null`
   * and the following keys skip.
   */
  after?: ModeNodeContent;

  /** Return filtered `children` of a single element */
  children?: string | null;

  /**
   * From a NodeList / Array, select the last element.
   * Pass a selector string to get the last element that matches.
   */
  last?: string | null;

  /**
   * From a NodeList / Array, select the first element.
   * Pass a selector string to get the first element that matches.
   */
  first?: string | null;

  /** Get all siblings of the current element including itself, optionally filtered */
  siblingsAll?: string | null;

  /** Get all siblings of the current element excluding itself, optionally filtered */
  siblings?: string | null;

  /** Filter a NodeList / Array to elements matching a selector */
  filter?: string;

  /** Wrap each element in its own SHALLOW clone of `element` (children of the wrapper are not copied; a fragment wraps nothing) */
  wrap?: Element;

  /** Mode List: render a keyed list into the first element of the selection (`null` does nothing) */
  list?: import('./list.js').ListConfig<any> | null;

  // -------------------------------------------------------------------------
  // Mode Move extension commands (available once `@microdom/mode/move` is
  // imported or move.min.js is loaded: the import is the installation). On a
  // set, every element animates in its own queue and µ returns Promise.all;
  // `offset` / `pos` read the first element.
  // -------------------------------------------------------------------------

  /** Collapse height to zero, then hide. */
  slideUp?: MoveAnimParams;
  /** Expand from zero to natural height. */
  slideDown?: MoveAnimParams;
  /** slideDown when hidden, slideUp when visible. */
  slideToggle?: MoveAnimParams;
  /** Fade opacity in (sets display first). */
  fadeIn?: MoveAnimParams;
  /** Fade opacity out, then hide. */
  fadeOut?: MoveAnimParams;
  /** Tween opacity to an explicit value. */
  fadeTo?: MoveFadeToParams;
  /** fadeIn when hidden, fadeOut when visible. */
  fadeToggle?: MoveAnimParams;
  /** Reveal via opacity tween. */
  show?: MoveAnimParams;
  /** Hide via opacity tween. */
  hide?: MoveAnimParams;
  /** show when hidden, hide when visible. */
  toggle?: MoveAnimParams;
  /** rAF tween of arbitrary numeric CSS properties. */
  animate?: MoveAnimateParams;
  /** Cancel the running animation (optionally clearing the queue). */
  stop?: MoveStopParams;
  /** Pause the running tween (animate / fadeTo / show / hide); resume continues from here. Not for the fade and slide families. */
  pause?: MoveControlParams;
  /** Resume a paused animation. */
  resume?: MoveControlParams;
  /** Queue a no-op delay before the next animation. */
  delay?: MoveAnimParams;
  /** Getter — `{ top, left }` relative to the document. Pass `null` or `'get'`. */
  offset?: null | 'get';
  /** Getter — `{ top, left }` relative to the offset parent. Pass `null` or `'get'`. */
  pos?: null | 'get';
}

// ---------------------------------------------------------------------------
// µ.ax — AJAX helper
// ---------------------------------------------------------------------------

export interface ModeAjaxOptions {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | (string & {});
  /** Sent as JSON body (POST/PUT/PATCH) or query-string params (GET) */
  data?: Record<string, unknown> | FormData;
  headers?: Record<string, string>;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Download progress: the native ProgressEvent */
  progress?: (e: ProgressEvent) => void;
  /** Upload progress: attached only when passed (an upload listener can force a CORS preflight) */
  up?: (e: ProgressEvent) => void;
  /** Anything but `'text'`: `response` is `xhr.response`, untouched */
  responseType?: XMLHttpRequestResponseType;
  /** Sets `withCredentials` */
  credentials?: boolean;
}

/** What `µ.ax` returns: the promise, with the request and a way to cancel it from the first moment. */
export type ModeAjaxRequest<T = unknown> = Promise<ModeAjaxResponse<T>> & {
  xhr: XMLHttpRequest | undefined;
  /** Rejects the promise with `status: 0`; after the request settled, does nothing. */
  abort(): void;
};

export interface ModeAjaxResponse<T = unknown> {
  response: T;
  status: number;
  xhr: XMLHttpRequest;
}

export interface ModeAjaxError {
  error: string;
  status: number;
  xhr: XMLHttpRequest;
  /** On a rejection by status (4xx/5xx): the body, parsed as on success */
  response?: unknown;
}

// ---------------------------------------------------------------------------
// Mode Move extension types  (installed via µ._ext — see the `move` export)
// ---------------------------------------------------------------------------

/** Duration: milliseconds, or the named presets `'fast'` (200) / `'slow'` (600). */
export type MoveDuration = number | 'fast' | 'slow';

/** Easing functions available to `animate`. */
export type MoveEasing = 'linear' | 'swing' | 'easeIn' | 'easeOut' | 'easeInOut';

/** Common params for slide / fade / show / hide / delay. */
export interface MoveAnimParams {
  /** Duration (default 400ms). */
  t?: MoveDuration;
  /** Callback fired after the animation completes. */
  fn?: () => void;
  /** `display` value to apply when revealing (fadeIn/show). */
  display?: string;
}

/** Params for `fadeTo` — tween opacity to a target value. */
export interface MoveFadeToParams extends MoveAnimParams {
  /** Target opacity (0–1). */
  opacity: number;
}

/** Params for `animate` — rAF tween of numeric CSS properties. */
export interface MoveAnimateParams {
  /** Map of CSS property → target numeric value (px assumed unless unitless). */
  props: Record<string, number | string>;
  t?: MoveDuration;
  easing?: MoveEasing;
  /** Short alias of `easing` */
  e?: MoveEasing;
  fn?: () => void;
}

/** Params for `stop`. */
export interface MoveStopParams {
  /** Also drop the queued entries: they never run and their promises resolve. A paused tween or a running delay is stopped too. */
  clear?: boolean;
  fn?: () => void;
}

/** Params for `pause` / `resume`. */
export interface MoveControlParams {
  fn?: () => void;
}

/** Return value of the `offset` and `pos` getters. */
export interface ModeMoveOffset {
  top: number;
  left: number;
}

/**
 * The animation method table returned by the Mode Move installer for a given
 * element. Merged into µ's command dispatch via `µ._ext`.
 */
export interface ModeMoveMethods {
  slideUp(p?: MoveAnimParams): Promise<void>;
  slideDown(p?: MoveAnimParams): Promise<void>;
  slideToggle(p?: MoveAnimParams): Promise<void>;
  fadeIn(p?: MoveAnimParams): Promise<void>;
  fadeOut(p?: MoveAnimParams): Promise<void>;
  fadeTo(p: MoveFadeToParams): Promise<void>;
  fadeToggle(p?: MoveAnimParams): Promise<void>;
  show(p?: MoveAnimParams): Promise<void>;
  hide(p?: MoveAnimParams): Promise<void>;
  toggle(p?: MoveAnimParams): Promise<void>;
  animate(p: MoveAnimateParams): Promise<void>;
  stop(p?: MoveStopParams): void;
  pause(p?: MoveControlParams): void;
  resume(p?: MoveControlParams): void;
  delay(p?: MoveAnimParams): Promise<void>;
  offset(): ModeMoveOffset;
  pos(): ModeMoveOffset;
}

/** The Mode Move installer factory (registered for you by the import). */
export type ModeMoveInstaller = (el: Element) => ModeMoveMethods;

/** An extension factory: called with the selection, returns helpers merged into the dispatch. */
export type ModeExtension = (selection: ModeTarget) => Record<string, (p: unknown) => unknown>;

// ---------------------------------------------------------------------------
// Main function declaration
// ---------------------------------------------------------------------------

/**
 * µ — Mode.js DOM selection and manipulation.
 *
 * **Selector forms:**
 * - `'#id'` / `'.class'` / `'tag'` → `document.querySelector` → `Element | null`
 * - `'/selector/'` (slash-wrapped) → `document.querySelectorAll` → `NodeList`
 * - `'<tag>…</tag>'` (angle-bracket-wrapped) → creates and returns a new element
 *   (SVG markup needs its `<svg>`: `µ('<svg><circle/></svg>')`)
 * - `Element` / `NodeList` / `Element[]` → returned as-is; `HTMLCollection` → snapshotted to an array
 * - `[selector, container]` → the query scoped to `container`
 * - `null` → returns `null`
 *
 * Newlines in a selector are spaces (a multi-line descendant selector keeps its meaning).
 *
 * **Commands (second argument):**
 * When a `ModeCommands` object is provided, all listed operations are executed
 * against the resolved selection and the (possibly transformed) selection is
 * returned.
 *
 * @example
 * // Simple selection
 * const el = µ('#app') as HTMLElement
 *
 * @example
 * // Chained commands
 * µ('.card', { css: { opacity: '0.5' }, classes: { add: 'disabled' } })
 *
 * @example
 * // NodeList via slash syntax
 * µ('/li/', { each: (el) => console.log(el.textContent) })
 */
declare function µ(selector: ModeSelector | null, commands?: ModeCommands): ModeResult;

// ---------------------------------------------------------------------------
// Static methods on µ
// ---------------------------------------------------------------------------

declare namespace µ {
  /**
   * Create a `CustomEvent` (with detail) or a plain `Event`.
   *
   * @param name    - Event type string (e.g. `'my:event'`)
   * @param detail  - Payload attached to `event.detail` (produces a CustomEvent)
   * @param bubbles - Whether the event bubbles (default `true`)
   *
   * @example
   * const ev = µ.e('item:selected', { id: 42 })
   * µ.d(ev, listEl)
   */
  function e(name: string, detail?: unknown, bubbles?: boolean): CustomEvent | Event;

  /**
   * Shorthand for `element.addEventListener(event, handler, options)`.
   * `options` is passed through untouched: `true` for the capture phase, or
   * `{ capture, once, passive, signal }`. An `AbortSignal` is µ.l's inverse.
   *
   * @example
   * µ.l(document, 'keydown', (e) => console.log(e.key))
   * µ.l(form, 'focus', onFocus, true)              // capture phase
   * const ac = new AbortController()
   * µ.l(window, 'resize', onResize, { signal: ac.signal })
   * ac.abort()                                       // unsubscribes
   */
  function l(
    element: HTMLElement | Document | Window | EventTarget,
    event: string,
    handler: ModeEventHandler,
    options?: boolean | AddEventListenerOptions,
  ): void;

  /**
   * Dispatch `event` on `element`.
   *
   * @example
   * µ.d(µ.e('refresh'), containerEl)
   */
  function d(event: Event | CustomEvent, element?: EventTarget | null): boolean | null;

  /**
   * Legacy. Call `preventDefault()` + `stopPropagation()` on the event, then return
   * `event.target` (or the closest ancestor matching `selector`). It always stops
   * propagation; to delegate, use `on: { e, sel, fn(e, el) }`.
   *
   * @deprecated Kept unchanged for existing code; write `on` with `sel` instead.
   *
   * @example
   * btn.addEventListener('click', (e) => {
   *   const target = µ.t(e, '.card')  // returns closest .card ancestor
   * })
   */
  function t(event: Event, selector?: string): ModeResult;

  /**
   * Convert an object or array-like value.
   *
   * - No `type` → `Object.entries(obj)` → `[key, value][]`
   * - `'array'`  → `Array.from(obj)`
   * - `'keys'`   → `Object.keys(obj)`
   * - `'values'` → `Object.values(obj)`
   * - `'entries'`→ `Object.entries(obj)`
   *
   * @example
   * µ.a({ color: 'red', size: 'lg' })         // → [['color','red'],['size','lg']]
   * µ.a(document.querySelectorAll('li'), 'array') // → HTMLElement[]
   */
  function a(
    obj: object | ArrayLike<unknown>,
    type?: 'array' | 'keys' | 'values' | 'entries',
  ): unknown[];

  /** Alias for `µ.a` */
  const ar: typeof µ.a;

  /**
   * Promise-based XHR wrapper.
   *
   * - GET requests: `data` is serialized as query-string parameters
   * - POST/PUT/PATCH: `data` is sent as JSON (or raw FormData)
   * - Automatically parses JSON responses
   * - Always settles: timeout, abort and network errors reject
   * - `progress` / `up` report download / upload; the returned promise carries
   *   `.xhr` and `.abort()`
   *
   * @example
   * const { response } = await µ.ax({ url: '/api/items', method: 'GET' })
   *
   * @example
   * await µ.ax({
   *   url: '/api/items',
   *   method: 'POST',
   *   data: { name: 'Widget' },
   *   headers: { 'X-CSRF-Token': token },
   * })
   */
  function ax<T = unknown>(options: ModeAjaxOptions): ModeAjaxRequest<T>;

  /**
   * The tag that escapes: literal parts stay HTML, every interpolation is escaped
   * (`& < > " '`). A nested `htms` is not escaped again; an array is joined with
   * nothing; `null`/`undefined` → empty. Protects text and QUOTED attribute values
   * only: not unquoted attributes, not URLs (`javascript:`), not the inside of a
   * literal handler.
   *
   * @example
   * µ('#list', { html: µ.htms`<ul>${items.map(i => µ.htms`<li>${i}</li>`)}</ul>` })
   */
  function htms(strings: TemplateStringsArray, ...values: unknown[]): ModeHtms;

  /**
   * The HTML seam: every HTML write of µ (`html`, the parser, the content of
   * `insert`/`before`/`after`) goes through it. Default: writes `el.innerHTML`
   * when `value` is a string and returns `true`; otherwise returns `false` and µ
   * treats the value as not HTML. Replace it to write differently or to accept a
   * value that is not a string (a `TrustedHTML`).
   */
  let hw: (el: Element, value: unknown) => boolean;

  /**
   * Extension hook (internal). Extensions compose here by wrapping the previous
   * factory — import them, never assign: `µ._ext = …` would drop the others.
   *
   * @example
   * import µ from '@microdom/mode'
   * import '@microdom/mode/move'      // the import is the installation
   * µ('#box', { slideUp: { t: 300 } })
   */
  let _ext: ModeExtension | undefined;

  /**
   * The core's version (`package.json`'s, stamped at build time). The API for
   * "which Mode is this"; `µ.l.length === 4` is an auditor's trick, not a contract.
   */
  const version: string;
}

// ---------------------------------------------------------------------------
// Global augmentation (window.µ)
// ---------------------------------------------------------------------------

// The window belongs to the first core on the page; the family's home is the
// reserved handle µdom. The builds write these globals only if absent.
// ES-module importers always get their own binding.
declare global {
  interface Window {
    µ: typeof µ;
    /** The family's reserved handle: the first core on the page. Extensions register here first. */
    µdom?: typeof µ;
    /** Classic atom.min.js */
    µatom?: typeof import('./atom.js');
    /** Classic data.min.js */
    µdata?: typeof import('./data.js');
  }
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

/**
 * `String.raw` — a tagged-template alias for authoring raw HTML strings with
 * editor highlighting. µ itself takes plain strings; this is only a naming
 * convenience (escape sequences are NOT processed, so write real newlines).
 */
export declare const html: typeof String.raw;

/** The tag that escapes (same as `µ.htms`). */
export declare const htms: typeof µ.htms;

export default µ;
export { µ };
