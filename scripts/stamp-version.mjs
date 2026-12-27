// Writes src/version.js from package.json, so every core build carries µ.version.
// Runs first in build:mode (plain node: works the same on Windows and POSIX shells).
import { readFileSync, writeFileSync } from 'node:fs'
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
writeFileSync(new URL('../src/version.js', import.meta.url),
  `// stamped from package.json by scripts/stamp-version.mjs at build time — do not edit\nexport const version = '${version}'\n`)
