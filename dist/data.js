// src/data.js
/*!
 * Mode Data — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */
var DataStore = class {
  constructor(pk = "id") {
    this.pk = pk;
    this.fields = [];
    this.values = [];
    this.idMap = /* @__PURE__ */ new Map();
    this.rowHashes = /* @__PURE__ */ new Map();
    this.subscriptions = /* @__PURE__ */ new Map();
    this._cells = /* @__PURE__ */ new Map();
    this._lastHash = "";
  }
  _k(id) {
    return String(id);
  }
  // a throwing subscriber doesn't starve the others: re-thrown asynchronously
  _emit(k, changes) {
    this.subscriptions.get(k)?.forEach((cb) => {
      try {
        cb(changes);
      } catch (e) {
        queueMicrotask(() => {
          throw e;
        });
      }
    });
  }
  // per-row subscription: cb receives only the fields that changed
  subscribe(id, callback) {
    const k = this._k(id);
    if (!this.subscriptions.has(k)) this.subscriptions.set(k, /* @__PURE__ */ new Set());
    this.subscriptions.get(k).add(callback);
    return () => this.subscriptions.get(k)?.delete(callback);
  }
  // user fields: the feed wins — the next update overwrites a patch, even an
  // identical resend (the payload hash is reset). Keep local fields out of the payload.
  patch(id, changes) {
    const k = this._k(id);
    const rowIndex = this.idMap.get(k);
    if (rowIndex === void 0) return;
    const row = this.values[rowIndex];
    const updatedFields = {};
    for (const fieldName of Object.keys(changes)) {
      const colIndex = this.fields.indexOf(fieldName);
      if (colIndex !== -1 && row[colIndex] !== changes[fieldName]) {
        row[colIndex] = changes[fieldName];
        updatedFields[fieldName] = row[colIndex];
      }
    }
    if (Object.keys(updatedFields).length > 0) {
      this.rowHashes.set(k, JSON.stringify(row));
      this._lastHash = "";
      this._emit(k, updatedFields);
    }
  }
  // update engine (API/socket payload)
  update(data) {
    const currentHash = JSON.stringify([data.fields, data.values]);
    if (currentHash === this._lastHash) return;
    const idI = data.fields.indexOf(this.pk);
    if (idI === -1) return;
    const prevFields = this.fields;
    const prevIdI = prevFields.indexOf(this.pk);
    const prevColIdx = new Map(prevFields.map((n, i) => [n, i]));
    const oldByKey = /* @__PURE__ */ new Map();
    if (prevIdI !== -1) this.values.forEach((r) => oldByKey.set(this._k(r[prevIdI]), r));
    this.fields = [...data.fields];
    this.values = data.values.map((r) => r.slice());
    this.idMap.clear();
    const seen = /* @__PURE__ */ new Set();
    this.values.forEach((newRow, i) => {
      const k = this._k(newRow[idI]);
      seen.add(k);
      this.idMap.set(k, i);
      const rowString = JSON.stringify(newRow);
      if (this.rowHashes.get(k) !== rowString) {
        this.rowHashes.set(k, rowString);
        const oldRow = oldByKey.get(k);
        const changedFields = {};
        this.fields.forEach((name, fIdx) => {
          const oldV = oldRow ? oldRow[prevColIdx.get(name)] : void 0;
          if (newRow[fIdx] !== oldV) changedFields[name] = newRow[fIdx];
        });
        if (oldRow) prevFields.forEach((n) => {
          if (n !== this.pk && !this.fields.includes(n)) changedFields[n] = null;
        });
        if (Object.keys(changedFields).length > 0) this._emit(k, changedFields);
      }
    });
    for (const [ck, c] of this._cells) if (!this.fields.includes(c._f)) {
      c._off();
      this._cells.delete(ck);
    }
    for (const k of [...this.rowHashes.keys()]) {
      if (seen.has(k)) continue;
      this.rowHashes.delete(k);
      this._emit(k, Object.fromEntries(prevFields.filter((n) => n !== this.pk).map((n) => [n, null])));
      this.subscriptions.delete(k);
      for (const ck of this._cells.keys()) if (ck.startsWith(k + "\0")) this._cells.delete(ck);
    }
    this._lastHash = currentHash;
  }
  getValue(id, fieldName) {
    const rowIdx = this.idMap.get(this._k(id));
    const colIdx = this.fields.indexOf(fieldName);
    return rowIdx !== void 0 && colIdx !== -1 ? this.values[rowIdx][colIdx] : null;
  }
  // atom-protocol bridge; cached — the same (id, field) returns the same cell object
  cell(id, fieldName) {
    const k = this._k(id) + "\0" + fieldName;
    let c = this._cells.get(k);
    if (c) return c;
    const store = this;
    const subs = /* @__PURE__ */ new Set();
    const off = store.subscribe(id, (changes) => {
      if (fieldName in changes) subs.forEach((fn) => fn(changes[fieldName]));
    });
    c = {
      _f: fieldName,
      _off: off,
      get: () => store.getValue(id, fieldName),
      sub: (fn, runNow = true) => {
        subs.add(fn);
        if (runNow) fn(c.get());
        return () => subs.delete(fn);
      },
      set: (v) => store.patch(id, { [fieldName]: v })
    };
    this._cells.set(k, c);
    return c;
  }
};
export {
  DataStore,
  DataStore as default
};
