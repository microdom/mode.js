/*!
 * Mode Data — Microdom Mode (mode.js family)
 * MIT License — Copyright (c) 2025 Silvio Corigliano
 *
 * Columnar state engine for high-frequency data (polling/WebSocket).
 * Zero DOM. Triple diff filter (global → row → cell) with granular
 * per-row notifications. The bridge to the µ language is cell(id, field):
 * it returns an object speaking the atom protocol { get, sub, set } —
 * bindable with µ and composable with Mode Atom's computed()/effect().
 *
 * Design guarantees:
 *   - normalized keys (String) in ALL maps — numeric or string pk
 *   - Level 1 filter (global payload hash)
 *   - O(1) previous-row lookup (Map) — fit for 500/1000+ rows
 *   - per-cell diff by field NAME → survives column reordering
 *   - removed-row cleanup (no ghost hashes or idMap entries)
 *
 * Design note (user fields, e.g. "rank"): patch() updates the store and
 * notifies, but if the remote feed sends the old value again, the feed
 * wins. Keep fully-local fields out of the feed payload, or re-inject
 * them into it as the demo does.
 */

class DataStore {
    /** @param {string} pk — field acting as the unique ID (default "id") */
    constructor(pk = 'id') {
        this.pk = pk
        this.fields = []
        this.values = []
        this.idMap = new Map()          // key -> row index
        this.rowHashes = new Map()      // key -> row JSON (Level 2 diff)
        this.subscriptions = new Map()  // key -> Set<cb(changes)>
        this._cells = new Map()         // key\0field -> cell (atom protocol)
        this._lastHash = ''             // Level 1 diff (whole payload)
    }

    _k(id) { return String(id) }

    /** Per-row subscription: cb receives ONLY the fields that changed. */
    subscribe(id, callback) {
        const k = this._k(id)
        if (!this.subscriptions.has(k)) this.subscriptions.set(k, new Set())
        this.subscriptions.get(k).add(callback)
        return () => this.subscriptions.get(k)?.delete(callback)
    }

    /** Local write (user input): granular and instantaneous. */
    patch(id, changes) {
        const k = this._k(id)
        const rowIndex = this.idMap.get(k)
        if (rowIndex === undefined) return
        const row = this.values[rowIndex]
        const updatedFields = {}
        for (const fieldName of Object.keys(changes)) {
            const colIndex = this.fields.indexOf(fieldName)
            if (colIndex !== -1 && row[colIndex] !== changes[fieldName]) {
                row[colIndex] = changes[fieldName]
                updatedFields[fieldName] = row[colIndex]
            }
        }
        if (Object.keys(updatedFields).length > 0) {
            this.rowHashes.set(k, JSON.stringify(row))
            const subs = this.subscriptions.get(k)
            if (subs) subs.forEach(cb => cb(updatedFields))
        }
    }

    /** Update engine (API/socket payload). */
    update(data) {
        const currentHash = JSON.stringify(data.values)
        if (currentHash === this._lastHash) return          // Level 1: nothing changed
        this._lastHash = currentHash

        const idI = data.fields.indexOf(this.pk)
        if (idI === -1) return

        // Previous-generation indexes (for the by-field-name diff)
        const prevFields = this.fields
        const prevIdI = prevFields.indexOf(this.pk)
        const prevColIdx = new Map(prevFields.map((n, i) => [n, i]))
        const oldByKey = new Map()
        if (prevIdI !== -1) this.values.forEach(r => oldByKey.set(this._k(r[prevIdI]), r))

        this.fields = data.fields
        this.values = data.values
        this.idMap.clear()
        const seen = new Set()

        this.values.forEach((newRow, i) => {
            const k = this._k(newRow[idI])
            seen.add(k)
            this.idMap.set(k, i)
            const rowString = JSON.stringify(newRow)

            if (this.rowHashes.get(k) !== rowString) {      // Level 2: the row mutated
                this.rowHashes.set(k, rowString)
                const oldRow = oldByKey.get(k)
                const changedFields = {}
                this.fields.forEach((name, fIdx) => {       // Level 3: which cell
                    const oldV = oldRow ? oldRow[prevColIdx.get(name)] : undefined
                    if (newRow[fIdx] !== oldV) changedFields[name] = newRow[fIdx]
                })
                if (Object.keys(changedFields).length > 0) {
                    const subs = this.subscriptions.get(k)
                    if (subs) subs.forEach(cb => cb(changedFields))
                }
            }
        })

        // Rows the feed stopped sending: gone, no ghosts
        for (const k of [...this.rowHashes.keys()]) {
            if (!seen.has(k)) { this.rowHashes.delete(k) }
        }
    }

    getValue(id, fieldName) {
        const rowIdx = this.idMap.get(this._k(id))
        const colIdx = this.fields.indexOf(fieldName)
        return (rowIdx !== undefined && colIdx !== -1) ? this.values[rowIdx][colIdx] : null
    }

    /**
     * cell(id, field) — the bridge to the atom protocol.
     *   get()          → current value
     *   sub(fn, now)   → notifies ONLY when that field of that row changes
     *   set(v)         → patch({ field: v })  (writable cell)
     * Cached: asking for the same cell twice returns the same object.
     */
    cell(id, fieldName) {
        const k = this._k(id) + ' ' + fieldName
        let c = this._cells.get(k)
        if (c) return c
        const store = this
        const subs = new Set()
        store.subscribe(id, changes => {
            if (fieldName in changes) subs.forEach(fn => fn(changes[fieldName]))
        })
        c = {
            get: () => store.getValue(id, fieldName),
            sub: (fn, runNow = true) => {
                subs.add(fn)
                if (runNow) fn(c.get())
                return () => subs.delete(fn)
            },
            set: v => store.patch(id, { [fieldName]: v }),
        }
        this._cells.set(k, c)
        return c
    }
}

export { DataStore as default, DataStore }
