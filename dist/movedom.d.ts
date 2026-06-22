/*!
 * moveDOM.js — TypeScript Definitions
 * MIT License
 * Copyright (c) 2025 Silvio Corigliano
 * https://github.com/microdom/mode.js
 */

import type { MoveDOMInstaller } from './mode.js';

/**
 * The moveDOM extension installer. Assign to `µ._ext` to enable the animation
 * commands (`slideUp`, `fadeIn`, `animate`, …) on µ selections.
 *
 * When loaded as a classic `<script>` after mode.js it self-registers on
 * `window.µ._ext`. In module contexts, attach it explicitly.
 *
 * @example
 * import install from '@microdom/mode/movedom'
 * µ._ext = install
 * µ('#box', { slideUp: { t: 300 } })
 */
declare const install: MoveDOMInstaller;

export default install;
export { install };
