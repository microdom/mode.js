/*!
 * move.js — Mode Move · TypeScript Definitions
 * MIT License
 * Copyright (c) 2025 Silvio Corigliano
 * https://github.com/microdom/mode.js
 */

import type { ModeMoveInstaller } from './mode.js';

/**
 * The Mode Move extension. The import is the installation: importing
 * `@microdom/mode/move` (or loading move.min.js after mode.min.js) registers it
 * on the page's core — `window.µdom`, then `window.µ` — composing with other
 * extensions. Never assign `µ._ext`.
 * An ES-module importer that holds its own core can call `register(µ)`.
 * On a set, every element animates in its own queue (µ returns Promise.all).
 *
 * @example
 * import µ from '@microdom/mode'
 * import '@microdom/mode/move'
 * µ('/.card/', { fadeOut: { t: 300 } })
 */
declare const install: ModeMoveInstaller;

/** Register Mode Move on a µ core, composing with any previous extension. */
export function register(core: unknown): boolean;

export default install;
export { install };
