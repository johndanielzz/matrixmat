(function(){
  // Lightweight client-side cache that uses MMStorage when available, else localStorage.
  // Provides get/set with TTL and memoize for async loaders.
  const PREFIX = '__mm_cache__';
  function now(){ return Date.now(); }
  function storageAvailable(){ return typeof window !== 'undefined' && !!window.localStorage; }
  function mmStorage() {
    if (window.MMStorage && typeof window.MMStorage.getItem === 'function') return window.MMStorage;
    if (storageAvailable()) return window.localStorage;
    return null;
  }

  function serialize(v){ try{ return JSON.stringify(v); }catch(e){ return null; } }
  function deserialize(s){ try{ return JSON.parse(s); }catch(e){ return null; } }

  const MMCache = {
    _driver: mmStorage(),
    getRaw(key){
      if (!this._driver) return null;
      try{ return this._driver.getItem(PREFIX + key); }catch(e){ return null; }
    },
    setRaw(key, val){
      if (!this._driver) return false;
      try{ this._driver.setItem(PREFIX + key, val); return true; }catch(e){ return false; }
    },
    removeRaw(key){ if (!this._driver) return false; try{ this._driver.removeItem(PREFIX + key); return true;}catch(e){return false;} },

    set(key, value, ttlMs){
      const payload = { v: value, t: ttlMs ? (now() + Number(ttlMs || 0)) : null };
      const s = serialize(payload);
      return this.setRaw(key, s);
    },
    get(key, fallback){
      const s = this.getRaw(key);
      if (!s) return fallback === undefined ? null : fallback;
      const parsed = deserialize(s);
      if (!parsed) return fallback === undefined ? null : fallback;
      if (parsed.t && now() > parsed.t) { this.removeRaw(key); return fallback === undefined ? null : fallback; }
      return parsed.v;
    },
    clear(key){ return this.removeRaw(key); },

    // memoize an async loader (returns Promise). ttlMs optional.
    memoize(key, ttlMs, loader){
      try{
        const cached = this.get(key, null);
        if (cached != null) return Promise.resolve(cached);
      }catch(_){}
      // loader may be sync or return Promise
      try{
        const res = loader();
        const p = (res && typeof res.then === 'function') ? res : Promise.resolve(res);
        return p.then((value) => { try{ this.set(key, value, ttlMs); }catch(_){}; return value; });
      }catch(err){ return Promise.reject(err); }
    }
  };

  // expose globally
  try{ window.MMCache = MMCache; }catch(e){}
})();
