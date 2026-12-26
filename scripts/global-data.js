// Classic-script entry for dist/data.min.js: the global is written only if absent
// (the window belongs to the first copy on the page). Not part of the ESM API.
import * as m from '../src/data.js'
globalThis.µdata ??= m
