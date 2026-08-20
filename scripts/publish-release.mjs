#!/usr/bin/env node
/**
 * Atomic release: publish the canonical package, then every alias under aliases/
 * in lockstep. Aliases physically embed a copy of the canonical dist/ (+ LICENSE)
 * so both `npm install` and the jsdelivr `/npm/<alias>/dist/...` CDN routes serve
 * byte-identical builds.
 *
 * Run from the repo root:
 *   node scripts/publish-release.mjs                # publish canonical + aliases
 *   node scripts/publish-release.mjs --dry-run      # pack everything, publish nothing
 *   node scripts/publish-release.mjs --otp=123456   # pass a single 2FA OTP through
 *
 * 2FA note: npm asks for a fresh OTP per publish. With several packages that is
 * impractical interactively — use an npm automation/granular token (no OTP) so
 * the whole run is non-interactive. --otp is provided for tokenless single runs.
 *
 * Fails LOUDLY and stops on the first error: leaving versions out of lockstep is
 * worse than a clean failure you can re-run.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, rmSync, cpSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const args = process.argv.slice(2)
const DRY = args.includes('--dry-run')
const otpArg = args.find(a => a.startsWith('--otp='))
const OTP = otpArg ? otpArg.slice('--otp='.length) : null

const readJSON = (p) => JSON.parse(readFileSync(p, 'utf8'))
const rootPkg = readJSON(join(ROOT, 'package.json'))
const VERSION = rootPkg.version
const CANONICAL = rootPkg.name

function publish(dir, label) {
  const cmd = ['publish']
  if (DRY) cmd.push('--dry-run')
  if (OTP) cmd.push(`--otp=${OTP}`)
  process.stdout.write(`\n▶ npm ${cmd.join(' ')}  (${label} @ ${dir})\n`)
  try {
    execFileSync('npm', cmd, { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' })
  } catch (e) {
    console.error(`\n✖ FAILED to publish ${label}. Stopping — fix and re-run.`)
    console.error(`  Packages already published in this run cannot be un-published; re-run only the remaining ones.`)
    process.exit(1)
  }
}

console.log(`Releasing ${CANONICAL}@${VERSION}${DRY ? '  (DRY RUN)' : ''}`)

// 1. Canonical
publish(ROOT, CANONICAL)

// 2. Aliases (in lockstep: sync version, embed dist/ + LICENSE, publish)
const aliasesRoot = join(ROOT, 'aliases')
if (existsSync(aliasesRoot)) {
  for (const name of readdirSync(aliasesRoot)) {
    const dir = join(aliasesRoot, name)
    if (!statSync(dir).isDirectory()) continue
    const pkgPath = join(dir, 'package.json')
    if (!existsSync(pkgPath)) continue

    const pkg = readJSON(pkgPath)
    // version in lockstep with the canonical
    pkg.version = VERSION
    // keep the alias's dependency on the canonical pinned to this version's range
    if (pkg.dependencies && pkg.dependencies[CANONICAL]) pkg.dependencies[CANONICAL] = `^${VERSION}`
    writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')

    // embed a byte-identical copy of the canonical build + license
    const distSrc = join(ROOT, 'dist')
    const distDst = join(dir, 'dist')
    rmSync(distDst, { recursive: true, force: true })
    cpSync(distSrc, distDst, { recursive: true })
    const lic = join(ROOT, 'LICENSE')
    if (existsSync(lic)) cpSync(lic, join(dir, 'LICENSE'))

    publish(dir, pkg.name)
  }
}

console.log(`\n✔ ${DRY ? 'Dry run' : 'Release'} complete for ${CANONICAL}@${VERSION} and its aliases.`)
