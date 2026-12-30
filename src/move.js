/*!
 * Mode Move — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */

const _dur = { fast: 200, slow: 600 }
const _t   = t => typeof t === 'string' ? (_dur[t] ?? 400) : (t ?? 400)

const _ease = {
    linear:    t => t,
    swing:     t => 0.5 - Math.cos(t * Math.PI) / 2,
    easeIn:    t => t * t,
    easeOut:   t => t * (2 - t),
    easeInOut: t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
}

const _unitless = new Set(['opacity', 'zIndex', 'zoom', 'lineHeight', 'fontWeight', 'flex'])

const _queue    = new WeakMap()
const _stops    = new WeakMap()
const _timers   = new WeakMap()
const _pauseFns = new WeakMap()

// one queue per ELEMENT; it always advances: a throw rejects that entry's
// promise and the next entry runs. A cleared entry (stop {clear}) never resumes it.
function _enqueue(el, fn) {
    if (!_queue.has(el)) _queue.set(el, [])
    const q = _queue.get(el)
    return new Promise((resolve, reject) => {
        const entry = () =>
            new Promise(r => r(fn())).then(resolve, reject).finally(() => {   // a sync throw rejects too
                if (q[0] !== entry) return
                q.shift()
                if (q.length) q[0]()
            })
        entry.r = resolve                                          // stop({clear}) settles a dropped entry
        q.push(entry)
        if (q.length === 1) entry()
    })
}
// the user's callback runs before the entry settles; if it throws, the entry rejects
const _fin = (p, resolve, reject) => { try { p?.fn?.(); resolve() } catch (e) { reject(e) } }

function _tween(el, props, duration, easingName) {
    return new Promise(resolve => {
        const fn    = _ease[easingName] || _ease.swing
        const cs    = getComputedStyle(el)
        const start = {}
        const delta = {}
        const units = {}

        for (const prop in props) {
            start[prop] = parseFloat(cs[prop]) || 0
            const target = props[prop]
            delta[prop]  = (typeof target === 'string' ? parseFloat(target) : target) - start[prop]
            units[prop]  = _unitless.has(prop) ? '' : 'px'
        }

        function run(elapsed) {
            let startTs = null
            let rafId

            const frame = ts => {
                if (!startTs) startTs = ts
                const total = elapsed + (ts - startTs)
                const p = Math.min(total / duration, 1)
                const e = fn(p)
                for (const prop in props) el.style[prop] = (start[prop] + delta[prop] * e) + units[prop]
                if (p < 1) {
                    rafId = requestAnimationFrame(frame)
                } else {
                    _stops.delete(el)
                    _pauseFns.delete(el)
                    resolve()
                }
            }

            rafId = requestAnimationFrame(frame)

            _stops.set(el, (isPause) => {
                cancelAnimationFrame(rafId)
                if (isPause) {
                    const soFar = Math.min(elapsed + (performance.now() - (startTs ?? performance.now())), duration)
                    // a paused tween can still be stopped: stop() settles it through .end
                    _pauseFns.set(el, Object.assign(() => run(soFar), { end: resolve }))
                } else {
                    _pauseFns.delete(el)
                    resolve()
                }
            })
        }

        run(0)
    })
}

// µ extension factory — returns the animation methods closed over _el
function install(_el) {
    return {
        slideUp, slideDown, slideToggle,
        fadeIn, fadeOut, fadeTo, fadeToggle,
        show, hide, toggle,
        animate,
        stop, pause, resume, delay,
        offset, pos,
    }

    function slideUp(p) {
        return _enqueue(_el, () => new Promise((resolve, reject) => {
            const t  = _t(p?.t)
            const el = _el

            const shown = getComputedStyle(el).display     // remember a real display only: slideUp twice stays reversible
            if (shown !== 'none') el.setAttribute('data-mode-display', shown)
            el.style.boxSizing     = 'border-box'
            el.style.height        = el.offsetHeight + 'px'
            el.style.overflow      = 'hidden'
            el.offsetHeight
            el.style.transition    = `height ${t}ms, margin ${t}ms, padding ${t}ms`
            el.style.height        = '0'
            el.style.paddingTop    = '0'
            el.style.paddingBottom = '0'
            el.style.marginTop     = '0'
            el.style.marginBottom  = '0'

            const done = () => {
                _stops.delete(el); _timers.delete(el)
                ;['height','padding-top','padding-bottom','margin-top','margin-bottom',
                  'overflow','transition','box-sizing'].forEach(k => el.style.removeProperty(k))
                el.style.display = 'none'
                _fin(p, resolve, reject)
            }

            const id = setTimeout(done, t)
            _timers.set(el, id)
            _stops.set(el, () => {
                clearTimeout(_timers.get(el))
                el.style.height = getComputedStyle(el).height
                el.style.removeProperty('transition')
                resolve()
            })
        }))
    }

    function slideDown(p) {
        return _enqueue(_el, () => new Promise((resolve, reject) => {
            const t       = _t(p?.t)
            const el      = _el
            const display = getComputedStyle(el).display !== 'none'
                ? getComputedStyle(el).display
                : (el.getAttribute('data-mode-display') || 'block')

            el.style.display   = display
            el.style.boxSizing = 'border-box'

            const naturalHeight = el.scrollHeight

            el.style.overflow      = 'hidden'
            el.style.height        = '0'
            el.style.paddingTop    = '0'
            el.style.paddingBottom = '0'
            el.style.marginTop     = '0'
            el.style.marginBottom  = '0'
            el.offsetHeight
            el.style.transition = `height ${t}ms, margin ${t}ms, padding ${t}ms`
            el.style.height     = naturalHeight + 'px'
            ;['padding-top','padding-bottom','margin-top','margin-bottom']
                .forEach(k => el.style.removeProperty(k))

            const done = () => {
                _stops.delete(el); _timers.delete(el)
                ;['height','overflow','transition','box-sizing'].forEach(k => el.style.removeProperty(k))
                _fin(p, resolve, reject)
            }

            const id = setTimeout(done, t)
            _timers.set(el, id)
            _stops.set(el, () => {
                clearTimeout(_timers.get(el))
                el.style.height = getComputedStyle(el).height
                el.style.removeProperty('transition')
                resolve()
            })
        }))
    }

    function slideToggle(p) {
        return getComputedStyle(_el).display === 'none' ? slideDown(p) : slideUp(p)
    }

    function fadeOut(p) {
        return _enqueue(_el, () => new Promise((resolve, reject) => {
            const t  = _t(p?.t)
            const el = _el
            el.style.transition = `opacity ${t}ms`
            el.style.opacity    = '0'

            const done = () => {
                _stops.delete(el); _timers.delete(el)
                el.style.display = 'none'
                el.style.removeProperty('opacity'); el.style.removeProperty('transition')
                _fin(p, resolve, reject)
            }

            const id = setTimeout(done, t)
            _timers.set(el, id)
            _stops.set(el, () => {
                clearTimeout(_timers.get(el))
                el.style.opacity = getComputedStyle(el).opacity
                el.style.removeProperty('transition')
                resolve()
            })
        }))
    }

    function fadeIn(p) {
        return _enqueue(_el, () => new Promise((resolve, reject) => {
            const t  = _t(p?.t)
            const el = _el
            el.style.opacity  = '0'
            el.style.display  = p?.display || 'block'
            el.offsetHeight
            el.style.transition = `opacity ${t}ms`
            el.style.opacity    = '1'

            const done = () => {
                _stops.delete(el); _timers.delete(el)
                el.style.removeProperty('transition'); el.style.removeProperty('opacity')
                _fin(p, resolve, reject)
            }

            const id = setTimeout(done, t)
            _timers.set(el, id)
            _stops.set(el, () => {
                clearTimeout(_timers.get(el))
                el.style.opacity = getComputedStyle(el).opacity
                el.style.removeProperty('transition')
                resolve()
            })
        }))
    }

    function fadeTo(p) {
        return _enqueue(_el, () =>
            _tween(_el, { opacity: p.opacity }, _t(p?.t), 'swing')
                .then(() => p?.fn && p.fn())
        )
    }

    function fadeToggle(p) {
        return getComputedStyle(_el).display === 'none' ? fadeIn(p) : fadeOut(p)
    }

    function show(p) {
        return _enqueue(_el, () => {
            _el.style.opacity = '0'
            _el.style.display = p?.display || 'block'
            return _tween(_el, { opacity: 1 }, _t(p?.t), 'swing').then(() => {
                _el.style.removeProperty('opacity')
                p?.fn && p.fn()
            })
        })
    }

    function hide(p) {
        return _enqueue(_el, () =>
            _tween(_el, { opacity: 0 }, _t(p?.t), 'swing').then(() => {
                _el.style.display = 'none'
                _el.style.removeProperty('opacity')
                p?.fn && p.fn()
            })
        )
    }

    function toggle(p) {
        return getComputedStyle(_el).display === 'none' ? show(p) : hide(p)
    }

    function animate(p) {
        return _enqueue(_el, () =>
            _tween(_el, p.props, _t(p?.t), p?.easing || p?.e || 'swing')
                .then(() => p?.fn && p.fn())
        )
    }

    function stop(p) {
        const cancel = _stops.get(_el)
        if (cancel) { cancel(); _stops.delete(_el) }
        const paused = _pauseFns.get(_el)                  // a paused tween is stopped too, and settles
        if (paused) { _pauseFns.delete(_el); paused.end?.() }
        if (p?.clear) _queue.get(_el)?.splice(0).forEach(e => e.r()) // empty the real queue; dropped promises resolve
        p?.fn && p.fn()
    }

    function pause(p) {
        const cancel = _stops.get(_el)
        if (cancel) { cancel(true); _stops.delete(_el) }
        p?.fn && p.fn()
    }

    function resume(p) {
        const fn = _pauseFns.get(_el)
        if (fn) { _pauseFns.delete(_el); fn() }
        p?.fn && p.fn()
    }

    function delay(p) {
        return _enqueue(_el, () => new Promise((resolve, reject) => {
            const id = setTimeout(() => { _stops.delete(_el); _fin(p, resolve, reject) }, _t(p?.t))
            _stops.set(_el, () => { clearTimeout(id); resolve() })   // stop ends a delay; its fn never runs
        }))
    }

    function offset() {
        const r = _el.getBoundingClientRect()
        return { top: r.top + window.scrollY, left: r.left + window.scrollX }
    }

    function pos() {
        return { top: _el.offsetTop, left: _el.offsetLeft }
    }
}

// composes with any previously registered extension; warns if the core is missing
function register(core) {
    if (typeof core !== 'function') {
        console.warn('[Mode Move] mode.js core not found — extension not installed.')
        return false
    }
    const prev = core._ext
    core._ext = (_el) => {
        const base = typeof prev === 'function' ? prev(_el) : {}
        if (Object.prototype.toString.call(_el) !== '[object NodeList]' && !Array.isArray(_el)) return Object.assign(base, install(_el)) // realm-free check
        // a set fans out per element: animations return Promise.all, reads answer from the first
        const per = [..._el].map(install)
        for (const k in install()) base[k] = p => {
            const r = per.map(m => m[k](p))
            return /^(offset|pos)$/.test(k) ? r[0] ?? null : !per.length || r[0] ? Promise.all(r) : r[0] // an empty set resolves at once
        }
        return base
    }
    return true
}
// the core by fingerprint (a function with l, e, d), µdom first: a foreign µdom doesn't hide a sane µ
const isCore = c => typeof c === 'function' && !!(c.l && c.e && c.d)
register(typeof window !== 'undefined' ? [window.µdom, window.µ].find(isCore) : undefined)

export default install
export { install, register }
