/*!
 * Mode List — TypeScript Definitions
 * MIT License — Copyright (c) 2025 Silvio Corigliano
 */

/** A reactive array source (atom protocol over `T[]`). */
export interface ListSource<T> {
  get(): T[];
  sub(fn: (v: T[]) => void, runNow?: boolean): () => void;
}

/** What `mount` returns: at minimum an element; anything else is your instance state. */
export interface ListInstance {
  el: Element;
  [key: string]: unknown;
}

export interface ListConfig<T> {
  /** Reactive array to render. Must speak the atom protocol. */
  source: ListSource<T>;
  /** Stable, UNIQUE identity per item — drives keyed reconciliation (called once per item per render; duplicate keys collapse to one node). */
  key: (item: T, i: number) => unknown;
  /** Create a node for a new item. Must return `{ el, ... }` with ONE root element (a multi-root fragment empties after the first render). */
  mount: (item: T, i: number) => ListInstance;
  /** Update an existing instance in place (optional). */
  update?: (inst: ListInstance, next: T, prev: T) => void;
  /** Called when an item leaves the list (optional). */
  unmount?: (inst: ListInstance, data: T) => void;
  /** Called after every render with the current array (optional). */
  empty?: (host: Element, arr: T[]) => void;
}

/**
 * Mount a keyed list into `host`; returns a stop function. Renders move only
 * the nodes that changed position: focus, selection, media and transitions
 * survive. The host's previous children are removed on the first render.
 */
export function list<T>(host: Element, cfg: ListConfig<T>): () => void;

/** Install the `list` helper onto a µ core, composing with any previous extension. */
export function register(core: unknown): boolean;
