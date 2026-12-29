/* ============================================================
   LifeOS — application core
   Router, toasts, modals, clock, achievements, boot.
   ============================================================ */
(function () {
  'use strict';

  var S = window.LifeOSStore;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  // The namespace skeleton (Page.register) was created in storage.js so that
  // page modules can register at load time. Augment that same object rather
  // than replacing it — replacing would discard pages already registered.
  if (!window.LifeOS) {
    window.LifeOS = { pages: {} };
    window.LifeOS.Page = {
      register: function (id, def) { window.LifeOS.pages[id] = def; }
    };
  }
  var LifeOS = window.LifeOS;
  LifeOS.$ = $; LifeOS.$$ = $$; LifeOS.esc = esc;
  LifeOS.toast = null; LifeOS.modal = null; LifeOS.confetti = null;
  LifeOS.avatarData = null;
  if (!LifeOS.pages) LifeOS.pages = {};

  // ---------- Toasts ----------
  LifeOS.toast = function (msg, type) {
    type = type || 'ok';
    var root = $('#toast-root');
    var t = document.createElement('div');
    t.className = 'toast t-' + type;
    var ico = type === 'ok' ? '✓' : type === 'bad' ? '✕' : 'ℹ';
    t.innerHTML = '<span class="t-ico">' + ico + '</span><span>' + esc(msg) + '</span>';
    root.appendChild(t);
    setTimeout(function () {
      t.classList.add('hide');
      setTimeout(function () { t.remove(); }, 300);
    }, 3400);
  };

  // ---------- Modal ----------
  /**
   * LifeOS.modal({ title, sub, body, actions, wide })
   * body: element | html string
   * actions: [{ label, cls, onClick, primary }]
   * returns { el, close }
   */
  LifeOS.modal = function (opts) {
    opts = opts || {};
    var host = $('#modal-root');
    var wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    var box = document.createElement('div');
    box.className = 'modal' + (opts.wide ? ' wide' : '');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', opts.title || 'Dialog');

    var head = document.createElement('div');
    head.innerHTML = '<h2>' + esc(opts.title || '') + '</h2>' +
      (opts.sub ? '<p class="modal-sub">' + esc(opts.sub) + '</p>' : '');
    box.appendChild(head);

    var body = document.createElement('div');
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);
    box.appendChild(body);

    if (opts.actions && opts.actions.length) {
      var acts = document.createElement('div');
      acts.className = 'modal-actions';
      opts.actions.forEach(function (a) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (a.cls || '') + (a.primary ? ' btn-primary' : ' btn-ghost');
        b.textContent = a.label;
        b.addEventListener('click', function () {
          var r = a.onClick ? a.onClick(b, box) : undefined;
          if (r !== false) close();
        });
        acts.appendChild(b);
      });
      box.appendChild(acts);
    }

    wrap.appendChild(box);
    host.appendChild(wrap);

    function close() {
      wrap.remove();
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) close(); });
    var first = box.querySelector('input, button, select, textarea');
    if (first) first.focus();
    return { el: box, close: close };
  };

  // ---------- Confetti ----------
  LifeOS.confetti = (function () {
    var canvas, ctx, parts = [], running = false;
    function ensure() {
      if (canvas) return;
      canvas = document.createElement('canvas');
      canvas.id = 'confetti-canvas';
      canvas.width = innerWidth; canvas.height = innerHeight;
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d');
      addEventListener('resize', function () { canvas.width = innerWidth; canvas.height = innerHeight; });
    }
    var COLORS = ['#4f5bff', '#0d9488', '#e11d48', '#d97706', '#7c3aed', '#17977e', '#f59e0b'];
    return function (n) {
      n = n || 90;
      ensure();
      for (var i = 0; i < n; i++) {
        parts.push({
          x: innerWidth / 2 + (Math.random() - 0.5) * 200,
          y: innerHeight / 3,
          vx: (Math.random() - 0.5) * 9,
          vy: -Math.random() * 9 - 4,
          w: 5 + Math.random() * 5,
          h: 8 + Math.random() * 6,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.3,
          c: COLORS[i % COLORS.length],
          life: 130 + Math.random() * 50
        });
      }
      if (running) return;
      running = true;
      (function tick() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        parts = parts.filter(function (p) {
          p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.rot += p.vr; p.life--;
          if (p.life <= 0 || p.y > canvas.height + 30) return false;
          ctx.save();
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillStyle = p.c;
          ctx.globalAlpha = Math.min(1, p.life / 40);
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
          return true;
        });
        if (parts.length) requestAnimationFrame(tick);
        else { running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
      })();
    };
  })();

  // ---------- Avatar ----------
  LifeOS.renderAvatar = function (el, profile) {
    el.innerHTML = '';
    if (!profile || !profile.name) { el.textContent = '☺'; return; }
    var name = profile.name.trim();
    var initials = name.split(/\s+/).filter(Boolean).map(function (w) { return w[0].toUpperCase(); }).slice(0, 2).join('');
    if (LifeOS.avatarData) {
      var img = document.createElement('img');
      img.src = LifeOS.avatarData;
      img.alt = name + "'s photo";
      el.appendChild(img);
    } else {
      el.textContent = initials || '☺';
      if (profile.color) {
        el.style.background = profile.color + '22';
        el.style.color = profile.color;
      }
    }
  };

  // ---------- Date / time helpers ----------
  LifeOS.dayOfYear = function (d) {
    d = d || new Date();
    var start = new Date(d.getFullYear(), 0, 1);
    return Math.floor((d - start) / 86400000) + 1;
  };

  LifeOS.daysInYear = function (d) {
    d = d || new Date();
    var y = d.getFullYear();
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
  };

  LifeOS.age = function (dobStr, ref) {
    var dob = new Date(dobStr + 'T00:00:00');
    ref = ref || new Date();
    var age = ref.getFullYear() - dob.getFullYear();
    var m = ref.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && ref.getDate() < dob.getDate())) age--;
    return age;
  };

  LifeOS.daysToBirthday = function (dobStr) {
    var now = new Date();
    var y = now.getFullYear();
    var next = new Date(y, +dobStr.slice(5, 7) - 1, +dobStr.slice(8, 10));
    if (next < new Date(y, now.getMonth(), now.getDate())) next = new Date(y + 1, next.getMonth(), next.getDate());
    var diff = Math.round((next - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    return diff;
  };

  LifeOS.greeting = function (d) {
    d = d || new Date();
    var h = d.getHours();
    if (h < 5) return 'Good night';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  };

  LifeOS.fmtDate = function (d, opts) {
    d = d || new Date();
    return d.toLocaleDateString(undefined, opts || { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  };

  LifeOS.fmtShort = function (key) {
    var p = key.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // ---------- Achievements ----------
  LifeOS.Award = function (id, silent) {
    var ach = S.get('achievements', { unlocked: {}, counters: {} });
    if (ach.unlocked[id]) return;
    ach.unlocked[id] = new Date().toISOString();
    S.set(S.KEY.achievements, ach);
    if (!silent) {
      var def = LifeOS.BadgeDefs[id];
      LifeOS.confetti(70);
      LifeOS.toast('Achievement unlocked: ' + (def ? def.name : id), 'ok');
      var el = LifeOS.achievementsRefresh;
      if (el) el();
    }
  };

  LifeOS.Bump = function (counter) {
    var ach = S.get('achievements', { unlocked: {}, counters: {} });
    ach.counters[counter] = (ach.counters[counter] || 0) + 1;
    S.set(S.KEY.achievements, ach);
    return ach.counters[counter];
  };

  LifeOS.Counter = function (counter) {
    var ach = S.get('achievements', { unlocked: {}, counters: {} });
    return ach.counters[counter] || 0;
  };

  // Badge definitions (id: {name, desc, ico})
  LifeOS.BadgeDefs = {
    'first-steps':      { name: 'First Steps', desc: 'Created your profile', ico: '🌱' },
    'task-1':           { name: 'Off the Ground', desc: 'Completed your first task', ico: '✅' },
    'task-25':          { name: 'Task Machine', desc: 'Completed 25 tasks', ico: '⚡' },
    'task-100':         { name: 'Centurion', desc: 'Completed 100 tasks', ico: '🏆' },
    'goal-done':        { name: 'Goal Getter', desc: 'Completed a daily goal', ico: '🎯' },
    'habit-7':          { name: 'Week of It', desc: 'A habit streak of 7 days', ico: '🔥' },
    'habit-30':         { name: 'Monthly Master', desc: 'A habit streak of 30 days', ico: '🌟' },
    'journal-1':        { name: 'First Entry', desc: 'Wrote a journal entry', ico: '✍️' },
    'journal-30':       { name: 'Storyteller', desc: 'Wrote 30 journal entries', ico: '📚' },
    'pomodoro-1':       { name: 'Deep Dive', desc: 'Finished a Pomodoro focus session', ico: '⏱️' },
    'pomodoro-20':      { name: 'Focus Expert', desc: 'Finished 20 Pomodoro sessions', ico: '🧠' },
    'event-1':          { name: 'Planner', desc: 'Added a calendar event', ico: '📅' },
    'fav-1':            { name: 'Keeping It', desc: 'Saved a favorite quote or fact', ico: '💛' },
    'quiz-1':           { name: 'Quiz Kid', desc: 'Answered a trivia question', ico: '🧩' },
    'wheel-1':          { name: 'Wheel of Fate', desc: 'Spun the wheel', ico: '🎡' },
    'customize-1':      { name: 'Make It Yours', desc: 'Changed a customization setting', ico: '🎨' },
    'notes-1':          { name: 'Note Taker', desc: 'Created a note', ico: '🗒️' }
  };

  // ---------- Pages / router ----------
  LifeOS.Page.register = function (id, def) { LifeOS.pages[id] = def; };

  var PAGES_DEFAULT = 'dashboard';
  var TITLES = {
    dashboard: 'Dashboard', profile: 'My Profile', tasks: 'Tasks',
    calendar: 'Calendar', timeline: 'Timeline', bucket: 'Bucket List',
    wrapped: 'Life Wrapped', vision: 'Vision Board',
    notes: 'Notes', journal: 'Journal',
    news: 'News',
    fun: 'Fun Zone', achievements: 'Achievements', favorites: 'Favorites',
    quests: 'Quest Board', skilltree: 'Skill Tree', rewards: 'Reward Inventory',
    companion: 'Companion', worldclock: 'World Clock', finance: 'Finance', bookmarks: 'Bookmarks', search: 'Search', notifications: 'Notifications', settings: 'Settings'
  };

  function parseRoute() {
    var h = location.hash.replace(/^#\/?/, '');
    return h || PAGES_DEFAULT;
  }

  function navigate() {
    var id = parseRoute();
    var page = LifeOS.pages[id];
    if (!page) { id = PAGES_DEFAULT; page = LifeOS.pages[id]; history.replaceState(null, '', '#/' + id); }

    $$('.nav-link').forEach(function (a) {
      a.classList.toggle('active', a.dataset.page === id);
    });
    $('#topbar-title').textContent = TITLES[id] || 'LifeOS';

    var root = $('#page-root');
    var title = document.createElement('div');
    title.className = 'page-head';
    var h = document.createElement('h1');
    h.textContent = TITLES[id] || '';
    title.appendChild(h);
    var sub = page.subtitle || null;
    if (sub) { var p = document.createElement('p'); p.textContent = sub; title.appendChild(p); }

    root.innerHTML = '';
    var pageEl = document.createElement('div');
    pageEl.className = 'page';
    pageEl.appendChild(title);
    var content = document.createElement('div');
    content.className = 'page-content';
    pageEl.appendChild(content);
    root.appendChild(pageEl);
    root.focus({ preventScroll: true });
    window.scrollTo(0, 0);

    try { page.render(content, id); }
    catch (err) {
      console.error('LifeOS: page "' + id + '" failed to render.', err);
      content.innerHTML = '<div class="card"><div class="empty"><h4>Something went wrong on this page.</h4><p>' +
        esc(err.message || 'Unknown error') + '. Your data is safe — try reloading.</p></div></div>';
    }
  }

  LifeOS.navigateTo = function (id) { location.hash = '#/' + id; };
  LifeOS.reloadPage = function () { navigate(); }; // soft re-render, no full reload

  // ---------- Live clock ----------
  var clockEls = [];
  LifeOS.bindClock = function (el) {
    clockEls.push(el);
    (function tick() {
      var now = new Date();
      var time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      clockEls.forEach(function (c) { c.textContent = time; });
    })();
    setInterval(function () {
      var now = new Date();
      var time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      clockEls.forEach(function (c) { if (c.isConnected) c.textContent = time; else clockEls = clockEls.filter(function (x) { return x !== c; }); });
    }, 1000);
  };

  // ---------- Settings application ----------
  LifeOS.getProfile = function () { return S.get('profile', null); };
  LifeOS.getSettings = function () {
    return S.get('settings', {
      theme: 'system', accent: '#4f5bff', font: 'sans',
      title: 'LifeOS', compactSidebar: false,
      widgets: {
        order: ['quote', 'fact', 'inspiration', 'stats', 'todo', 'pomodoro'],
        hidden: {}, sizes: {}
      }
    });
  };

  LifeOS.applySettings = function (set) {
    set = set || LifeOS.getSettings();
    var html = document.documentElement;
    html.dataset.theme = set.theme;
    html.dataset.font = set.font || 'sans';
    if (set.accent) {
      var r = parseInt(set.accent.slice(1, 3), 16),
          g = parseInt(set.accent.slice(3, 5), 16),
          b = parseInt(set.accent.slice(5, 7), 16);
      html.style.setProperty('--accent', set.accent);
      html.style.setProperty('--accent-soft', 'rgba(' + r + ',' + g + ',' + b + ',0.12)');
    }
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.content = set.theme === 'dark' ? '#141519' : '#f7f7f8';
    $('#dashboard-title').textContent = set.title || 'LifeOS';
    document.title = (set.title || 'LifeOS') + ' — your personal dashboard';
    document.body.classList.toggle('compact-side', !!set.compactSidebar);

    // Customization extras (font size, glassmorphism, roundedness, opacity, motion)
    var extra = set.extras || {};
    ['fontSize', 'glass', 'radius', 'opacity', 'motion'].forEach(function (k) {
      if (extra[k] !== undefined && extra[k] !== null && extra[k] !== '') {
        html.dataset[k] = String(extra[k]);
      } else {
        delete html.dataset[k];
      }
    });
    if (extra.opacity) {
      html.style.setProperty('--card-pct', extra.opacity + '%');
    } else {
      html.style.removeProperty('--card-pct');
    }
  };

  var themeCycle = { light: 'dark', dark: 'light', system: 'system' };
  LifeOS.cycleTheme = function () {
    var set = LifeOS.getSettings();
    set.theme = themeCycle[set.theme] || 'light';
    S.set('settings', set);
    LifeOS.applySettings(set);
    var icon = $('#theme-toggle');
    if (icon) {
      var dark = (set.theme === 'dark') || (set.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      icon.textContent = dark ? '☀' : '☾';
    }
    LifeOS.Award('customize-1', true);
  };

  // ---------- Onboarding / shell switching ----------
  LifeOS.showShell = function () {
    $('#onboarding').hidden = true;
    $('#onboarding').classList.add('hidden');
    $('#shell').hidden = false;
    $('#shell').classList.remove('hidden');
    refreshSidebarProfile();
    navigateToHash();
  };

  function refreshSidebarProfile() {
    var p = LifeOS.getProfile();
    $('#mini-name').textContent = p ? p.name : '—';
    $('#mini-age').textContent = p && p.dob ? LifeOS.age(p.dob) + ' years' : '';
    LifeOS.renderAvatar($('#mini-avatar'), p);
    var tg = $('#theme-toggle');
    var set = LifeOS.getSettings();
    var dark = (set.theme === 'dark') || (set.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    tg.textContent = dark ? '☀' : '☾';
  }

  function navigateToHash() {
    navigate();
  }

  // ---------- Mobile nav ----------
  function wireMobileNav() {
    var shell = $('#shell');
    var toggle = $('#menu-toggle');
    var close = function () {
      shell.classList.remove('nav-open');
      var ov = shell.querySelector('.sidebar-overlay');
      if (ov) ov.remove();
    };
    toggle.addEventListener('click', function () {
      var open = shell.classList.toggle('nav-open');
      var ov = shell.querySelector('.sidebar-overlay');
      if (open && !ov) {
        ov = document.createElement('div');
        ov.className = 'sidebar-overlay';
        ov.addEventListener('click', close);
        shell.appendChild(ov);
      }
      if (!open && ov) ov.remove();
    });
    $$('.nav-link').forEach(function (a) {
      a.addEventListener('click', close);
    });
  }

  // ---------- Boot ----------
  function boot() {
    // icon injection
    $$('[data-icon]').forEach(function (el) {
      var name = el.dataset.icon;
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-' + name);
      svg.appendChild(use);
      el.appendChild(svg);
    });

    LifeOS.applySettings();

    var profile = LifeOS.getProfile();
    S.loadAvatar().then(function (data) {
      LifeOS.avatarData = data;
      refreshSidebarProfile();
      if (profile) {
        LifeOS.showShell();
      } else {
        startOnboarding();
      }
    });

    $('#theme-toggle').addEventListener('click', LifeOS.cycleTheme);
    wireMobileNav();

    $('#mini-profile').addEventListener('click', function () {
      var shell = $('#shell');
      shell.classList.remove('nav-open');
      LifeOS.navigateTo('profile');
    });

    addEventListener('hashchange', function () {
      if (LifeOS.getProfile()) navigate();
    });

    // PWA install: Settings page can call LifeOS.promptInstall()
    var deferredPrompt = null;
    addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
    });
    LifeOS.promptInstall = function () {
      if (!deferredPrompt) {
        LifeOS.toast('Install is only offered after a few visits, or use your browser menu.', 'info');
        return;
      }
      deferredPrompt.prompt();
    };

    LifeOS.bindClock($('#topbar-clock'));

    // Service worker — offline cache for the app shell
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(function () {
        // silently skip if unsupported or blocked
      });
    }
  }

  function startOnboarding() {
    $('#shell').hidden = true;
    $('#shell').classList.add('hidden');
    $('#onboarding').hidden = false;
    $('#onboarding').classList.remove('hidden');
    if (window.ProfileOnboarding) ProfileOnboarding.start();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
