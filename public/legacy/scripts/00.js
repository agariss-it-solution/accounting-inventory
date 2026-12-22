/* =========================================================================
   DataService — the ONLY place in Agariss Bill Desk that touches browser storage.
   Every read/write elsewhere in this file goes through DataService.

   Moving to a backend later:
     1. Implement an adapter { getItem(key), setItem(key,str), removeItem(key), keys() }
        (a sync cache that mirrors your REST/GraphQL API works well).
     2. Call DataService.useAdapter(myAdapter)  — no other code needs to change.
     3. Or keep localStorage and mirror writes with DataService.subscribe(fn),
        which receives {type:'set'|'remove', key, value} after every write.
   Each resource also has a named accessor (DataService.parties.load()/save()),
   which maps 1:1 onto a future  GET/PUT /api/<resource>  endpoint.
   ========================================================================= */
const DataService = (() => {
  const memory = new Map(); // fallback if storage is blocked/full
  const localAdapter = {
    getItem(k) {
      if (memory.has(k)) return memory.get(k);
      try {
        return window.localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    setItem(k, v) {
      try {
        window.localStorage.setItem(k, v);
        memory.delete(k);
      } catch (e) {
        memory.set(k, String(v));
        console.warn('DataService: storage unavailable, keeping "' + k + '" in memory only', e);
      }
    },
    removeItem(k) {
      memory.delete(k);
      try {
        window.localStorage.removeItem(k);
      } catch (e) {}
    },
    keys() {
      let a = [];
      try {
        a = Object.keys(window.localStorage);
      } catch (e) {}
      return [...new Set([...a, ...memory.keys()])];
    },
  };
  let adapter = localAdapter;
  const listeners = new Set();
  const emit = (ev) =>
    listeners.forEach((fn) => {
      try {
        fn(ev);
      } catch (e) {
        console.warn("DataService listener failed", e);
      }
    });
  const clone = (v) => (v === null || v === undefined ? v : JSON.parse(JSON.stringify(v)));

  const svc = {
    useAdapter(a) {
      ["getItem", "setItem", "removeItem"].forEach((m) => {
        if (typeof a?.[m] !== "function")
          throw new Error("DataService adapter must implement " + m + "()");
      });
      adapter = a;
      return svc;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /* JSON values. get() returns `fallback` when the key is missing, null or unreadable. */
    get(key, fallback = null) {
      let raw;
      try {
        raw = adapter.getItem(key);
      } catch (e) {
        console.warn("DataService.get failed", key, e);
        return fallback;
      }
      if (raw === null || raw === undefined) return fallback;
      try {
        const v = JSON.parse(raw);
        return v === null || v === undefined ? fallback : v;
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      adapter.setItem(key, JSON.stringify(value));
      emit({ type: "set", key, value });
      return value;
    },
    remove(key) {
      adapter.removeItem(key);
      emit({ type: "remove", key });
    },

    /* Plain-string values (small UI flags such as '1' / '0'). */
    getRaw(key, fallback = null) {
      const v = adapter.getItem(key);
      return v === null || v === undefined ? fallback : v;
    },
    setRaw(key, value) {
      adapter.setItem(key, String(value));
      emit({ type: "set", key, value: String(value), raw: true });
    },

    keys(prefix = "") {
      return (typeof adapter.keys === "function" ? adapter.keys() : []).filter((k) =>
        k.startsWith(prefix),
      );
    },
  };

  /* Named resources: one entry per storage key (key + default shape). */
  const resources = {
    parties: ["vyaparflow_parties", []],
    transactions: ["vyaparflow_transactions", {}],
    items: ["vyaparflow_items", []],
    itemCategories: ["vyaparflow_item_categories", []],
    stockAdjustments: ["vyaparflow_stock_adjustments", []],
    settings: ["vyaparflow_settings", {}],
    cashbook: ["vyaparflow_cashbook", { opening: 0, entries: [] }],
    auth: ["vyaparflow_auth", null],
    session: ["vyaparflow_session", null],
    firms: ["vyaparflow_firms", []],
    activeFirm: ["vyaparflow_active_firm", null],
  };
  Object.entries(resources).forEach(([name, [key, def]]) => {
    svc[name] = {
      key,
      load: () => svc.get(key, clone(def)),
      save: (v) => svc.set(key, v),
      clear: () => svc.remove(key),
    };
  });
  return svc;
})();
window.DataService = DataService;
