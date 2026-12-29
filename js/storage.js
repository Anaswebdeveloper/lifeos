/* ============================================================
   LifeOS — storage layer
   LocalStorage for JSON state, IndexedDB for the avatar blob.
   All data stays on this device. Nothing is ever sent anywhere.
   ============================================================ */
(function () {
  'use strict';

  var NS = 'lifeos:';

  // ---------- shared application namespace ----------
  // Establish `window.LifeOS` here, in the first script to load, so that page
  // modules (widgets.js, profile.js, ...) which call LifeOS.Page.register(...)
  // at load time always find a namespace to attach to, regardless of script
  // order. app.js augments this same object later (toasts, modals,
  // achievements, boot) — it never replaces it, or the pages already
  // registered would be lost.
  if (!window.LifeOS) {
    var _ns = (window.LifeOS = { pages: {} });
    _ns.Page = {
      register: function (id, def) { _ns.pages[id] = def; }
    };
  }

  var KEY = {
    profile: 'profile',
    settings: 'settings',
    tasks: 'tasks',
    goals: 'goals',
    habits: 'habits',
    notes: 'notes',
    events: 'events',
    journal: 'journal',
    favs: 'favorites',       // { quotes: [], facts: [] }
    achievements: 'achievements', // { unlocked: {id: timestamp}, counters: {...} }
    daily: 'daily',          // { dateKey, quoteId, factId, triviaDone, challengeDone }
    stats: 'stats',          // misc counters (quotes generated, facts seen, etc.)
    onboardingDone: 'onboardingDone',
    interests: 'interests',  // user-chosen news interests (added in v2)
    news: 'news',            // news feed config: sources, hidden categories, refresh meta
    newsBookmarks: 'newsBookmarks', // { bookmarks: [], read: [], featured: null }
    weather: 'weather',      // weather prefs: unit, preferred location
    gamify: 'gamify',       // { xpTotal, claimed: {task: ts, ...}, streak: {...}, protection: {used, bank} }
    rewards: 'rewards',     // daily reward claims: { lastClaim, history: [{date, type, label}] }
    levels: 'levels',       // { current, history: [{level, at}], badges: [ids] }
    quests: 'quests',       // wave-2 daily quest board: { dateKey, quests: [...] }
    skilltree: 'skilltree', // { unlocked: {nodeId: ts}, points: 0 }
    cosmetics: 'cosmetics', // { owned: [ids], active: { theme, frame, title } }
    companion: 'companion', // { name, born, stage, care: { mood, fullness, lastCare } }
    timeline_items: 'timeline_items', // wave-1 life timeline entries
    bucket_list: 'bucket_list',       // wave-1 bucket list entries
    vision_items: 'vision_items',     // wave-1 vision board entries
    triviaQs: 'triviaQs',            // custom trivia questions
    worldclock: 'worldclock',        // wave-3: { zones: [IANA zone ids] }
    finance: 'finance',              // wave-3: { accounts: [], txns: [], budgets: [] }
    bookmarks: 'bookmarks',          // wave-3: [ { id, title, url, tag, fav, added } ]
    notifications: 'notifications', // wave-3: { items: [], read: [] }
    schemaVersion: 'schemaVersion'
  };

  // ---------- LocalStorage ----------
  function get(key, fallback) {
    try {
      var raw = localStorage.getItem(NS + key);
      if (raw === null) return fallback === undefined ? null : fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.warn('LifeOS: corrupt value for "' + key + '", using fallback.', e);
      return fallback === undefined ? null : fallback;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(NS + key, JSON.stringify(value));
    } catch (e) {
      console.error('LifeOS: failed to save "' + key + '".', e);
      if (typeof UI !== 'undefined' && UI.toast) UI.toast('Could not save. Storage may be full or blocked.', 'bad');
    }
  }

  function remove(key) {
    try { localStorage.removeItem(NS + key); } catch (e) { /* ignore */ }
  }

  /** All LifeOS data as a plain object, for export. */
  function exportAll() {
    var out = {
      app: 'LifeOS',
      version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      schemaVersion: get('schemaVersion', 1)
    };
    for (var k in KEY) {
      var v = get(k, null);
      if (v !== null && v !== undefined) out[KEY[k]] = v;
    }
    return out;
  }

  /** Replace all LifeOS data from an exported object. Returns true on success. */
  function importAll(obj) {
    if (!obj || typeof obj !== 'object' || obj.app !== 'LifeOS') return false;
    var keys = Object.keys(KEY);
    keys.forEach(function (k) {
      var key = KEY[k];
      if (obj[key] !== undefined) set(key, obj[key]);
    });
    // A restore may come from an older schema; run migrations to catch up.
    set('schemaVersion', obj.schemaVersion || SCHEMA_VERSION);
    migrate();
    return true;
  }

  /** Wipe every LifeOS key and rebuild fresh default state. */
  function resetAll() {
    Object.keys(KEY).forEach(function (k) { remove(KEY[k]); });
    removeAvatar();
    // Re-seed defaults so a reset user still has a valid gamify/news model.
    set('gamify', defaultGamify());
    set('rewards', { lastClaim: null, history: [] });
    set('levels', { current: 1, history: [{ level: 1, at: new Date().toISOString() }], badges: [] });
    set('interests', []);
    set('news', { sources: [], hidden: {}, lastRefresh: null });
    set('newsBookmarks', { bookmarks: [], read: [], featured: null });
    set('weather', { unit: 'C', loc: null });
    set('quests', defaultQuests());
    set('skilltree', { unlocked: {}, points: 0 });
    set('cosmetics', defaultCosmetics());
    set('companion', defaultCompanion());
    set('worldclock', defaultWorldClock());
    set('finance', defaultFinance());
    set('bookmarks', defaultBookmarks());
    set('notifications', defaultNotifications());
    set('schemaVersion', SCHEMA_VERSION);
    return clearCacheAll();
  }

  // ---------- schema versioning & migration ----------
  // LifeOS data is versioned so a future update can transform an older user's
  // data instead of discarding it. Each migration `up(m)` runs exactly once,
  // in order, when the stored version lags behind SCHEMA_VERSION.
  var SCHEMA_VERSION = 4;

  function defaultGamify() {
    return {
      xpTotal: 0,
      claimed: {},                    // activity id -> last award timestamp (anti-farm)
      streak: { current: 0, longest: 0, lastActiveDay: null },
      protection: { bank: 0, used: 0 } // streak-shield days earned in-app
    };
  }

  // wave-2 defaults
  function defaultQuests() {
    return { dateKey: null, quests: [] };
  }
  function defaultCosmetics() {
    return { owned: ['theme-slate', 'frame-none'], active: { theme: 'theme-slate', frame: 'frame-none', title: null } };
  }
  function defaultCompanion() {
    return { name: null, born: null, stage: 0, care: { mood: 80, fullness: 80, lastCare: null } };
  }

  // wave-3 defaults
  function defaultWorldClock() {
    return { zones: [] };
  }
  function defaultFinance() {
    return { accounts: [], txns: [], budgets: [] };
  }
  function defaultBookmarks() {
    return [];
  }
  function defaultNotifications() {
    return { items: [], read: [] };
  }

  var MIGRATIONS = {
    // v1 -> v2: introduce the gamified + news + weather data model.
    2: function (m) {
      if (m.get('gamify') === undefined) m.set('gamify', defaultGamify());
      if (m.get('rewards') === undefined) m.set('rewards', { lastClaim: null, history: [] });
      if (m.get('levels') === undefined) m.set('levels', { current: 1, history: [{ level: 1, at: new Date().toISOString() }], badges: [] });
      if (m.get('interests') === undefined) m.set('interests', []);
      if (m.get('news') === undefined) m.set('news', { sources: [], hidden: {}, lastRefresh: null });
      if (m.get('newsBookmarks') === undefined) m.set('newsBookmarks', { bookmarks: [], read: [], featured: null });
      if (m.get('weather') === undefined) m.set('weather', { unit: 'C', loc: null });
    },
    // v2 -> v3: wave-2 gamification modules (quest board, skill tree,
    // cosmetics inventory, companion).
    3: function (m) {
      if (m.get('quests') === undefined) m.set('quests', defaultQuests());
      if (m.get('skilltree') === undefined) m.set('skilltree', { unlocked: {}, points: 0 });
      if (m.get('cosmetics') === undefined) m.set('cosmetics', defaultCosmetics());
      if (m.get('companion') === undefined) m.set('companion', defaultCompanion());
    },
    // v3 -> v4: wave-3 smart dashboard (world clock, finance, bookmarks,
    // notification center) + export parity for wave-1 keys.
    4: function (m) {
      if (m.get('worldclock') === undefined) m.set('worldclock', defaultWorldClock());
      if (m.get('finance') === undefined) m.set('finance', defaultFinance());
      if (m.get('bookmarks') === undefined) m.set('bookmarks', defaultBookmarks());
      if (m.get('notifications') === undefined) m.set('notifications', defaultNotifications());
    }
  };

  /** Run any pending migrations. Idempotent; safe to call at every boot. */
  function migrate() {
    var v = get('schemaVersion', 1); // pre-v2 installs have no stored version
    while (v < SCHEMA_VERSION) {
      var next = v + 1;
      var fn = MIGRATIONS[next];
      if (fn) fn({ get: get, set: set, remove: remove });
      v = next;
      set('schemaVersion', v);
    }
    return SCHEMA_VERSION;
  }

  // ---------- IndexedDB (avatar) ----------
  var idb = null;
  var IDB_NAME = 'lifeos-files';
  var IDB_VER = 1;
  var IDB_STORE = 'files';

  function openIDB() {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
      if (idb) return resolve(idb);
      var req = indexedDB.open(IDB_NAME, IDB_VER);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = function () { idb = req.result; resolve(idb); };
      req.onerror = function () { reject(req.error || new Error('IDB open failed')); };
    });
  }

  function idbPut(key, value) {
    return openIDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function (e) {
      console.warn('LifeOS: IDB write failed, falling back to localStorage.', e);
      set('avatarDataUrl', value);
    });
  }

  function idbGet(key) {
    return openIDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () {
      // legacy fallback
      return get('avatarDataUrl', null);
    });
  }

  function idbDel(key) {
    return openIDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    }).catch(function () { remove('avatarDataUrl'); });
  }

  /** Persist the avatar (expected: data URL) to IndexedDB. */
  function saveAvatar(dataUrl) { return idbPut('avatar', dataUrl); }
  function loadAvatar() { return idbGet('avatar'); }
  function removeAvatar() { return idbDel('avatar'); }

  // ---------- generic key-value cache (IndexedDB, large payloads) ----------
  // Data too big for localStorage lives here: cached news, cached weather, etc.
  // If IDB is unavailable, values fall back to a single localStorage blob.
  var KVKEY = 'kvCache';
  var CACHE_KEYS = ['news-cache', 'weather-cache'];

  function kvAll() { return get(KVKEY, {}) || {}; }
  function kvSaveAll(obj) { set(KVKEY, obj); }

  function kvPut(key, value) {
    return openIDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, 'kv:' + key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error || new Error('kv write failed')); };
      });
    }).catch(function () {
      var all = kvAll(); all[key] = value; kvSaveAll(all);
    });
  }

  function kvGet(key) {
    return openIDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get('kv:' + key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error || new Error('kv read failed')); };
      });
    }).then(function (v) {
      if (v !== null && v !== undefined) return v;
      var all = kvAll();
      return (key in all) ? all[key] : null;
    }).catch(function () {
      var all = kvAll();
      return (key in all) ? all[key] : null;
    });
  }

  function kvDel(key) {
    return openIDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete('kv:' + key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    }).then(function () {
      var all = kvAll();
      if (key in all) { delete all[key]; kvSaveAll(all); }
    });
  }

  // ---------- export / import (localStorage + IndexedDB caches) ----------
  function exportKV() {
    return Promise.all(CACHE_KEYS.map(function (k) {
      return kvGet(k).then(function (v) { return { k: k, v: v }; });
    })).then(function (rows) {
      var out = {};
      rows.forEach(function (r) { if (r.v !== null && r.v !== undefined) out[r.k] = r.v; });
      return out;
    });
  }

  function importKV(obj) {
    obj = obj || {};
    return Promise.all(CACHE_KEYS.map(function (k) {
      return (obj[k] !== undefined) ? kvPut(k, obj[k]) : kvDel(k);
    }));
  }

  /** Full backup: localStorage keys + IndexedDB caches in one object. */
  function exportBundle() {
    var base = exportAll();
    return exportKV().then(function (kv) { base.caches = kv; return base; });
  }

  function importBundle(obj) {
    var ok = importAll(obj);
    return importKV(obj && obj.caches).then(function () { return ok; });
  }

  function clearCacheAll() {
    kvSaveAll({});
    return Promise.all(CACHE_KEYS.map(function (k) { return kvDel(k); }));
  }

  // ---------- Image helpers ----------
  /** Read a File into a data URL, downscaled to `max` px on the long edge. */
  function fileToDataUrl(file, max) {
    max = max || 320;
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var scale = Math.min(1, max / Math.max(img.width, img.height));
          var w = Math.max(1, Math.round(img.width * scale));
          var h = Math.max(1, Math.round(img.height * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = function () { reject(new Error('Could not read that image.')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('Could not read that file.')); };
      reader.readAsDataURL(file);
    });
  }

  // ---------- misc ----------
  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  /** YYYY-MM-DD in local time. */
  function todayKey(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  window.LifeOSStore = {
    get: get,
    set: set,
    remove: remove,
    KEY: KEY,
    NS: NS,
    exportAll: exportAll,
    importAll: importAll,
    resetAll: resetAll,
    // schema versioning + migration
    SCHEMA_VERSION: SCHEMA_VERSION,
    migrate: migrate,
    defaultGamify: defaultGamify,
    // generic key-value cache (large payloads: cached news / weather)
    kvPut: kvPut,
    kvGet: kvGet,
    kvDel: kvDel,
    exportKV: exportKV,
    importKV: importKV,
    exportBundle: exportBundle,
    importBundle: importBundle,
    clearCacheAll: clearCacheAll,
    // avatar
    saveAvatar: saveAvatar,
    loadAvatar: loadAvatar,
    removeAvatar: removeAvatar,
    fileToDataUrl: fileToDataUrl,
    uid: uid,
    todayKey: todayKey
  };
})();
