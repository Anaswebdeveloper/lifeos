/* ============================================================
   LifeOS — Dashboard widgets (v2: widget library + presets)
   The dashboard is a 12-column grid of user-composable widgets.
   Each widget can be resized (4/6/12), hidden, reordered by
   drag, and re-added from the Widget Library. Layouts can be
   snapped to built-in presets or saved as your own.

   Widget defs come from two places: the local defs below and
   the external self-registered ones (Weather, News) found on
   `Life.WidgetDefs` at render time. Because this module loads
   before gamify/weather/news, every cross-module reference is
   resolved lazily inside the builders, never at module load.
   ============================================================ */
(function () {
  'use strict';

  var S = window.LifeOSStore;
  var Life = window.LifeOS;
  var D = window.LifeOSData;

  function todayKey() { return S.todayKey(); }

  // ---------- DOM helpers ----------
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function chip(text) { var c = el('span', 'chip'); c.textContent = text; return c; }

  // ---------- daily picker (stable per calendar day) ----------
  function daily() {
    var d = S.get('daily', {});
    if (d.dateKey !== S.todayKey()) {
      d = { dateKey: S.todayKey(), quoteId: null, factCat: null, factId: null };
      S.set('daily', d);
    }
    return d;
  }

  // ---------- profile completion ----------
  function completion(p) {
    var checks = [
      !!(p && p.name), !!(p && p.dob), !!(p && p.gender), !!(p && p.bio),
      !!(p && p.interests && p.interests.length), !!(p && p.color), !!Life.avatarData
    ];
    var n = checks.filter(Boolean).length;
    return Math.round((n / checks.length) * 100);
  }

  // ============================================================
  //  Widget body builders — each fills a `body` container.
  // ============================================================

  // ---- welcome (full-width banner, not part of the grid) ----
  function welcomeCard(root) {
    var p = Life.getProfile() || {};
    var set = Life.getSettings();
    var card = el('div', 'card welcome-card');

    var row = el('div', 'row-between wrap');
    var av = el('div', 'avatar avatar-lg');
    Life.renderAvatar(av, p);
    var txt = el('div', 'grow');
    var greet = el('div', 'w-greet');
    greet.textContent = Life.greeting() + ', ' + (p.name ? p.name.split(' ')[0] : 'friend');
    var sub = el('div', 'w-sub');
    sub.textContent = Life.fmtDate(new Date());
    row.appendChild(av); row.appendChild(txt);
    txt.appendChild(greet); txt.appendChild(sub);
    if (set.welcomeMsg) { var msg = el('div', 'w-msg'); msg.textContent = set.welcomeMsg; txt.appendChild(msg); }
    card.appendChild(row);

    var meta = el('div', 'row wrap');
    meta.style.marginTop = '0.75rem';
    var age = p.dob ? Life.age(p.dob) : null;
    meta.appendChild(chip(age != null ? age + ' yrs' : 'Age —'));
    var bday = p.dob ? Life.daysToBirthday(p.dob) : null;
    meta.appendChild(chip(bday != null ? 'Birthday in ' + bday + 'd' : 'Birthday —'));
    meta.appendChild(chip(completion(p) + '% profile'));
    card.appendChild(meta);

    var acts = el('div', 'widget-actions');
    var eBtn = el('button', 'btn btn-ghost btn-sm'); eBtn.type = 'button'; eBtn.textContent = '✎ Edit welcome message';
    acts.appendChild(eBtn);
    card.appendChild(acts);
    eBtn.addEventListener('click', function () { welcomeModal(); });

    root.appendChild(card);
  }

  function welcomeModal() {
    var set = Life.getSettings();
    Life.modal({
      title: 'Welcome message',
      sub: 'Shown under your name on the dashboard. Leave blank to hide it.',
      body: '<label class="field-label" for="wm">Message</label>' +
        '<input id="wm" maxlength="140" placeholder="Make today count." value="' + esc(set.welcomeMsg || '') + '" />',
      actions: [
        { label: 'Cancel', cls: 'btn-ghost', onClick: function () {} },
        { label: 'Save', primary: true, onClick: function (b, box) {
          var v = Life.$('#wm', box).value.trim();
          var s2 = Life.getSettings(); s2.welcomeMsg = v; S.set('settings', s2);
          Life.reloadPage(); Life.toast('Welcome message saved.', 'ok'); return true;
        } }
      ]
    });
  }

  // ---- quote ----
  var FACT_CATS = Object.keys(D.facts);
  function pickQuote(random) {
    var d = daily();
    if (random || d.quoteId == null) { d.quoteId = Math.floor(Math.random() * D.quotes.length); S.set('daily', d); }
    var q = D.quotes[d.quoteId];
    return { t: q.t, a: q.a };
  }
  function saveQuote(q) {
    var fav = S.get('favorites', { quotes: [], facts: [] });
    if (fav.quotes.some(function (x) { return x.t === q.t && x.a === q.a; })) { Life.toast('Already in your favorites.', 'info'); return; }
    fav.quotes.unshift(Object.assign({ savedAt: new Date().toISOString() }, q));
    S.set('favorites', fav); Life.Award('fav-1'); Life.toast('Quote saved to favorites.', 'ok');
    if (Life.achievementsRefresh) Life.achievementsRefresh();
  }
  function quoteHistory() {
    var fav = S.get('favorites', { quotes: [], facts: [] });
    var list = fav.quotes.length
      ? fav.quotes.slice(0, 40).map(function (q) {
          return '<div class="fav-item"><div class="fav-quote">“' + esc(q.t) + '”</div><div class="fav-src">— ' + esc(q.a) + '</div></div>';
        }).join('')
      : '<div class="empty"><h4>No saved quotes yet</h4><p>Tap “Save” on any quote and it will show up here.</p></div>';
    Life.modal({
      title: 'Saved quotes', sub: fav.quotes.length + (fav.quotes.length === 1 ? ' favorite' : ' favorites'),
      body: list, actions: [{ label: 'Close', cls: 'btn-ghost', onClick: function () {} }], wide: true
    });
  }
  function quoteBody(body) {
    var state = { q: pickQuote(false) };
    body.innerHTML =
      '<div class="qz"></div>' +
      '<div class="widget-actions">' +
        '<button type="button" class="btn btn-subtle btn-sm" id="q-save">♥ Save</button>' +
        '<button type="button" class="btn btn-subtle btn-sm" id="q-next">↻ Another</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="q-hist">Saved</button>' +
      '</div>';
    var qz = body.querySelector('.qz');
    function paint(q) { state.q = q; qz.innerHTML = '<div class="quote-text">“' + esc(q.t) + '”</div><div class="quote-author">— ' + esc(q.a) + '</div>'; }
    paint(state.q);
    body.querySelector('#q-save').onclick = function () { saveQuote(state.q); };
    body.querySelector('#q-next').onclick = function () { paint(pickQuote(true)); };
    body.querySelector('#q-hist').onclick = quoteHistory;
  }

  // ---- fact ----
  function factBody(body) {
    var cats = FACT_CATS;
    var d = daily();
    var cat = (d.factCat && D.facts[d.factCat]) ? d.factCat : cats[0];
    var chips = el('div', 'chips-row');
    cats.forEach(function (c) {
      var b = el('button', 'chip-btn' + (c === cat ? ' active' : '')); b.type = 'button'; b.textContent = c;
      b.addEventListener('click', function () {
        cat = c;
        Array.prototype.slice.call(chips.querySelectorAll('.chip-btn')).forEach(function (x) { x.classList.toggle('active', x === b); });
        showFact();
      });
      chips.appendChild(b);
    });
    body.appendChild(chips);
    var box = el('div'); body.appendChild(box);
    var acts = el('div', 'widget-actions');
    var saveB = el('button', 'btn btn-subtle btn-sm'); saveB.type = 'button'; saveB.textContent = '♥ Save'; saveB.id = 'f-save';
    var nextB = el('button', 'btn btn-subtle btn-sm'); nextB.type = 'button'; nextB.textContent = '↻ Discover more'; nextB.id = 'f-next';
    acts.appendChild(saveB); acts.appendChild(nextB);
    body.appendChild(acts);

    var current = null;
    function showFact(random) {
      var dd = daily(); dd.factCat = cat;
      var pool = D.facts[cat];
      if (random || dd.factId == null || dd.factId >= pool.length) { dd.factId = Math.floor(Math.random() * pool.length); }
      S.set('daily', dd);
      var fact = pool[dd.factId]; current = fact;
      box.innerHTML = '<div class="quote-text" style="font-size:var(--fs-md);font-weight:500">' + esc(fact) + '</div><div class="quote-author">' + esc(cat) + '</div>';
    }
    showFact();
    saveB.onclick = function () {
      var f = current || showFact();
      var fav = S.get('favorites', { quotes: [], facts: [] });
      if (fav.facts.some(function (x) { return x.text === f; })) { Life.toast('Already in your favorites.', 'info'); return; }
      fav.facts.unshift({ text: f, cat: cat, savedAt: new Date().toISOString() });
      S.set('favorites', fav); Life.Award('fav-1'); Life.toast('Fact saved to favorites.', 'ok');
      if (Life.achievementsRefresh) Life.achievementsRefresh();
    };
    nextB.onclick = function () { showFact(true); };
  }

  // ---- inspiration + challenge ----
  function inspirationBody(body) {
    var d = daily();
    var insp = d.inspId != null ? D.inspirations[d.inspId] : null;
    if (insp == null || insp === undefined) { d.inspId = Math.floor(Math.random() * D.inspirations.length); insp = D.inspirations[d.inspId]; }
    var chal = d.chalId != null ? D.challenges[d.chalId] : null;
    if (chal == null || chal === undefined) { d.chalId = Math.floor(Math.random() * D.challenges.length); chal = D.challenges[d.chalId]; }
    S.set('daily', d);
    var done = d.challengeDone === todayKey();
    body.innerHTML =
      '<div class="quote-text" style="font-size:var(--fs-lg);font-weight:600">' + esc(insp) + '</div>' +
      '<div class="divider"></div>' +
      '<div class="row-between wrap">' +
        '<div class="grow"><div class="stat-label" style="margin:0 0 .2rem">Today’s challenge</div><div style="font-weight:550">' + esc(chal) + '</div></div>' +
        '<button type="button" class="btn btn-' + (done ? 'subtle' : 'primary') + ' btn-sm insp-done">' + (done ? '✓ Done' : 'Mark done') + '</button>' +
      '</div>';
    body.querySelector('.insp-done').addEventListener('click', function () {
      var dd = S.get('daily', {});
      dd.challengeDone = done ? null : S.todayKey(); S.set('daily', dd);
      if (!done && Life.Gamify) Life.Gamify.earn('challenge');
      Life.reloadPage();
    });
  }

  // ---- stats ----
  function statsBody(body) {
    var p = Life.getProfile() || {};
    var d = new Date(); var doy = Life.dayOfYear(d); var total = Life.daysInYear(d);
    var tiles = [
      p.dob ? [Life.age(p.dob), 'years old'] : ['—', 'years old'],
      p.dob ? [Life.daysToBirthday(p.dob), 'days to your birthday'] : ['—', 'days to your birthday'],
      [doy + ' / ' + total, 'day of the year'],
      [total - doy, 'days left in ' + d.getFullYear()],
      [completion(p) + '%', 'profile completion']
    ];
    var grid = el('div', 'stats-grid');
    tiles.forEach(function (t) {
      var tile = el('div', 'stat-tile');
      var v = el('div', 'stat-value'); v.textContent = t[0];
      var l = el('div', 'stat-label'); l.textContent = t[1];
      tile.appendChild(v); tile.appendChild(l); grid.appendChild(tile);
    });
    body.appendChild(grid);
  }

  // ---- today (tasks due today) ----
  function todayBody(body) {
    var tasks = S.get('tasks', []);
    var open = tasks.filter(function (t) { return !t.done; });
    var todayOpen = open.filter(function (t) { return t.due === todayKey(); });
    if (todayOpen.length) {
      var list = el('div');
      todayOpen.slice(0, 5).forEach(function (t) {
        var item = el('div', 'task-item');
        item.innerHTML = '<input type="checkbox" disabled><span class="task-title">' + esc(t.title) + '</span>';
        list.appendChild(item);
      });
      body.appendChild(list);
    } else if (open.length) {
      body.innerHTML = '<div class="muted small">No tasks due today. You have ' + open.length +
        ' open task' + (open.length === 1 ? '' : 's') + ' on the list.</div>';
    } else {
      body.innerHTML = '<div class="empty"><h4>Nothing due today</h4><p>Add a task in the Tasks page and it will appear here.</p></div>';
    }
    var link = el('a', 'btn btn-ghost btn-sm w-link'); link.href = '#/tasks'; link.textContent = 'Open tasks';
    body.appendChild(link);
  }

  // ---- level & XP ----
  function levelBody(body) {
    if (Life.Gamify && Life.Gamify.renderLevelCard) {
      var box = el('div'); body.appendChild(box); Life.Gamify.renderLevelCard(box);
    } else {
      emptyBody(body, 'Level', 'Your XP and level will show up here.');
    }
  }
  // ---- streak ----
  function streakBody(body) {
    if (Life.Gamify && Life.Gamify.renderStreakCard) {
      var box = el('div'); body.appendChild(box); Life.Gamify.renderStreakCard(box);
    } else {
      emptyBody(body, 'Streak', 'Keep daily activities going to build your streak.');
    }
  }
  // ---- rewards ----
  function rewardsBody(body) {
    if (Life.Gamify && Life.Gamify.renderRewardsCard) {
      var box = el('div'); body.appendChild(box); Life.Gamify.renderRewardsCard(box);
    } else {
      emptyBody(body, 'Rewards', 'Claim your daily rewards here.');
    }
  }

  // ---- habits preview ----
  function habitsBody(body) {
    var habits = S.get('habits', []);
    if (!habits.length) { emptyBody(body, 'Habits', 'Track a habit in the Tasks page to see it here.'); return; }
    var keys = last7Keys();
    var top = habits.slice(0, 4);
    top.forEach(function (h) {
      var row = el('div', 'habit-row');
      var nm = el('div', 'habit-name'); nm.textContent = h.name; row.appendChild(nm);
      var strip = el('div', 'habit-strip');
      keys.forEach(function (k) {
        var cell = el('span', 'habit-cell' + (h.days && h.days[k] ? ' on' : ''));
        cell.title = k; strip.appendChild(cell);
      });
      row.appendChild(strip);
      body.appendChild(row);
    });
    var link = el('a', 'btn btn-ghost btn-sm w-link'); link.href = '#/tasks'; link.textContent = 'Manage habits';
    body.appendChild(link);
  }
  function last7Keys() {
    var out = []; var now = new Date();
    for (var i = 6; i >= 0; i--) { var d = new Date(now); d.setDate(now.getDate() - i); out.push(S.todayKey(d)); }
    return out;
  }

  // ---- upcoming events ----
  function calendarBody(body) {
    var ev = S.get('events', []).filter(function (e) { return e.date >= todayKey(); });
    ev.sort(function (a, b) { var ka = a.date + ' ' + (a.time || '99:99'), kb = b.date + ' ' + (b.time || '99:99'); return ka < kb ? -1 : ka > kb ? 1 : 0; });
    var list = ev.slice(0, 5);
    if (!list.length) { emptyBody(body, 'Upcoming', 'Add an event in the Calendar and it will show up here.'); return; }
    var wrap = el('div');
    list.forEach(function (e) {
      var row = el('div', 'ev-row');
      var dot = el('span', 'ev-dot'); row.appendChild(dot);
      var txt = el('div', 'ev-txt');
      var t = el('div', 'ev-title'); t.textContent = e.title;
      var s = el('div', 'ev-sub'); s.textContent = fmtEvent(e); txt.appendChild(t); txt.appendChild(s);
      row.appendChild(txt); wrap.appendChild(row);
    });
    body.appendChild(wrap);
    var link = el('a', 'btn btn-ghost btn-sm w-link'); link.href = '#/calendar'; link.textContent = 'Open calendar';
    body.appendChild(link);
  }
  function fmtEvent(e) {
    var d = new Date(e.date + 'T' + (e.time || '00:00'));
    var out = Life.fmtShort(e.date);
    if (e.time) out += ' · ' + e.time;
    return out;
  }

  // ---- recent achievements ----
  function achievementsBody(body) {
    var a = S.get('achievements', {}); var u = a.unlocked || {};
    var ids = Object.keys(u).map(function (id) { return [id, u[id]]; }).sort(function (x, y) { return x[1] < y[1] ? -1 : 1; });
    var total = ids.length;
    if (!total) { emptyBody(body, 'Achievements', 'Earn your first badge and it will appear here.'); return; }
    var top = ids.slice(-5).reverse();
    var wrap = el('div');
    top.forEach(function (pair) {
      var def = (Life.BadgeDefs && Life.BadgeDefs[pair[0]]) || { name: pair[0], ico: '🏅' };
      var row = el('div', 'badge-mini');
      row.innerHTML = '<span class="badge-mini-ico">' + def.ico + '</span><span class="badge-mini-name">' + esc(def.name) + '</span>';
      wrap.appendChild(row);
    });
    body.appendChild(wrap);
    var link = el('a', 'btn btn-ghost btn-sm w-link'); link.href = '#/achievements'; link.textContent = 'All badges (' + total + ')';
    body.appendChild(link);
  }

  function emptyBody(body, title, text) {
    body.innerHTML = '<div class="empty"><h4>' + esc(title) + '</h4><p>' + esc(text) + '</p></div>';
  }

  // ============================================================
  //  Widget definitions + presets
  // ============================================================
  var LOCAL_DEFS = {
    level:        { name: 'Level & XP', icon: '⭐', defaultSpan: 6, build: levelBody },
    streak:       { name: 'Streak',     icon: '🔥', defaultSpan: 6, build: streakBody },
    rewards:      { name: 'Rewards',    icon: '🎁', defaultSpan: 6, build: rewardsBody },
    quote:        { name: 'Quote',      icon: '💬', defaultSpan: 6, build: quoteBody },
    fact:         { name: 'Facts',      icon: '🧠', defaultSpan: 6, build: factBody },
    inspiration:  { name: 'Inspiration', icon: '✨', defaultSpan: 6, build: inspirationBody },
    stats:        { name: 'At a glance', icon: '📊', defaultSpan: 12, build: statsBody },
    today:        { name: 'Today',      icon: '✅', defaultSpan: 6, build: todayBody },
    habits:       { name: 'Habits',     icon: '🗓️', defaultSpan: 6, build: habitsBody },
    calendar:     { name: 'Upcoming',   icon: '📅', defaultSpan: 6, build: calendarBody },
    achievements: { name: 'Achievements', icon: '🏅', defaultSpan: 6, build: achievementsBody }
  };

  // Merge in the external self-registered widgets (Weather, News).
  function allDefs() {
    var defs = {};
    for (var k in LOCAL_DEFS) defs[k] = LOCAL_DEFS[k];
    var ext = Life.WidgetDefs || {};
    for (var e in ext) {
      defs[e] = { name: ext[e].name, icon: ext[e].icon, defaultSpan: ext[e].defaultSpan || 6, ext: ext[e] };
    }
    return defs;
  }

  var DEFAULT_ORDER = ['level', 'quote', 'fact', 'stats', 'today', 'inspiration'];

  var PRESETS = {
    'Minimal':         ['level', 'stats'],
    'Productivity':    ['level', 'today', 'habits', 'calendar', 'stats', 'quote'],
    'Gaming':          ['level', 'streak', 'rewards', 'achievements', 'stats'],
    'Aesthetic':       ['quote', 'inspiration', 'fact', 'level', 'stats'],
    'Information Hub': ['weather', 'news', 'fact', 'quote', 'calendar', 'stats'],
    'Developer':       ['stats', 'today', 'habits', 'calendar', 'level', 'quote'],
    'Complete':        '__ALL__'
  };

  function effectiveOrder(set) {
    var defs = allDefs();
    var saved = (set.widgets && set.widgets.order) ? set.widgets.order.filter(function (id) { return defs[id]; }) : [];
    if (!saved.length) saved = DEFAULT_ORDER.filter(function (id) { return defs[id]; });
    return saved;
  }

  // Persist a mutation to settings.widgets, then re-render the dashboard.
  function saveWidgets(mut, silent) {
    var set = Life.getSettings();
    set.widgets = set.widgets || { order: [], hidden: {}, sizes: {} };
    if (!set.widgets.hidden) set.widgets.hidden = {};
    if (!set.widgets.sizes) set.widgets.sizes = {};
    mut(set.widgets);
    S.set('settings', set);
    if (!silent) Life.reloadPage();
  }

  function setSpan(id, n) { saveWidgets(function (w) { w.sizes[id] = n; }); }
  function hideWidget(id) {
    saveWidgets(function (w) { w.hidden[id] = true; }, true);
    Life.toast('Widget hidden — bring it back from the Widget Library.', 'info');
    Life.reloadPage();
  }
  function showWidget(id) {
    saveWidgets(function (w) {
      delete w.hidden[id];
      if (w.order.indexOf(id) === -1) w.order.push(id);
    });
  }

  function applyPreset(name) {
    var defs = allDefs();
    var list = PRESETS[name];
    var order = list === '__ALL__'
      ? Object.keys(defs)
      : list.filter(function (id) { return defs[id]; });
    saveWidgets(function (w) {
      w.order = order;
      w.hidden = {};
      w.sizes = {};
    }, true);
    Life.toast('Layout: ' + name, 'ok');
    Life.reloadPage();
  }

  function saveLayout() {
    var set = Life.getSettings();
    var w = set.widgets || { order: [], hidden: {}, sizes: {} };
    set.dashPresets = set.dashPresets || [];
    set.dashPresets.push({
      name: 'My layout ' + (set.dashPresets.length + 1),
      order: w.order.slice(), hidden: Object.assign({}, w.hidden), sizes: Object.assign({}, w.sizes),
      at: new Date().toISOString()
    });
    S.set('settings', set);
    Life.toast('Layout saved. It will appear in the preset row.', 'ok');
  }

  // ============================================================
  //  Build a single widget card (chrome + body)
  // ============================================================
  function widgetClass(span) { return span === 6 ? ' span-6' : span === 12 ? ' span-12' : ''; }

  function buildWidget(grid, id, set, defs) {
    var def = defs[id]; if (!def) return;
    var span = (set.widgets.sizes && set.widgets.sizes[id]) || def.defaultSpan || 6;
    var card = el('div', 'card widget' + widgetClass(span));
    card.dataset.wid = id;

    // head: title (drag handle) + tools
    var head = el('div', 'widget-head');
    var title = el('div', 'widget-title drag-handle');
    title.draggable = true;
    title.innerHTML = '<span class="widget-ico">' + def.icon + '</span><span class="widget-name">' + esc(def.name) + '</span>';
    head.appendChild(title);

    var tools = el('div', 'widget-tools');
    var sizeB = el('button', 'icon-btn size-toggle'); sizeB.type = 'button'; sizeB.title = 'Resize'; sizeB.textContent = '⤢';
    var hideB = el('button', 'icon-btn hide-toggle'); hideB.type = 'button'; hideB.title = 'Hide widget'; hideB.textContent = '✕';
    tools.appendChild(sizeB); tools.appendChild(hideB);
    head.appendChild(tools);

    var pop = el('div', 'size-pop');
    [4, 6, 12].forEach(function (n) {
      var o = el('button', 'size-opt' + (span === n ? ' active' : '')); o.type = 'button';
      o.textContent = n === 4 ? 'Small' : n === 6 ? 'Medium' : 'Full';
      o.dataset.n = n;
      o.addEventListener('click', function (ev) { ev.stopPropagation(); setSpan(id, n); });
      pop.appendChild(o);
    });
    sizeB.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var open = pop.classList.contains('open');
      document.querySelectorAll('.size-pop.open').forEach(function (p) { p.classList.remove('open'); });
      if (!open) {
        var r = tools.getBoundingClientRect();
        pop.style.top = (r.bottom + 4) + 'px';
        pop.style.left = r.right + 'px';
        pop.classList.add('open');
      }
    });

    card.appendChild(head);

    var body = el('div', 'widget-body');
    card.appendChild(body);
    card.appendChild(pop);

    // populate body — external widgets render into it themselves
    if (def.ext) { def.ext.render(body); }
    else { def.build(body); }

    hideB.addEventListener('click', function (ev) { ev.stopPropagation(); hideWidget(id); });

    // drag to reorder
    title.addEventListener('dragstart', function (e) {
      dragging = card;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', id); } catch (_) {}
    });
    title.addEventListener('dragend', function () {
      card.classList.remove('dragging');
      if (dragging) commitOrder();
      dragging = null;
    });
    card.addEventListener('dragover', function (e) {
      if (!dragging || dragging === card) return;
      e.preventDefault();
      var rect = card.getBoundingClientRect();
      var before = (e.clientX - rect.left) < rect.width / 2;
      card.parentNode.insertBefore(dragging, before ? card : card.nextSibling);
      card.classList.add('drag-over');
      setTimeout(function () { card.classList.remove('drag-over'); }, 100);
    });

    grid.appendChild(card);
  }

  var dragging = null;
  function commitOrder() {
    var grid = document.querySelector('#dash-grid');
    if (!grid) return;
    var ids = Array.prototype.slice.call(grid.querySelectorAll('.widget')).map(function (w) { return w.dataset.wid; });
    saveWidgets(function (w) { w.order = ids; }, true);
  }

  // ============================================================
  //  Toolbar (presets + library + save) and library modal
  // ============================================================
  function buildToolbar(content) {
    var bar = el('div', 'dash-toolbar');

    var presets = el('div', 'preset-row');
    Object.keys(PRESETS).forEach(function (name) {
      var b = el('button', 'chip-btn'); b.type = 'button'; b.textContent = name;
      b.addEventListener('click', function () { applyPreset(name); });
      presets.appendChild(b);
    });
    // user-saved presets
    var saved = Life.getSettings().dashPresets || [];
    saved.forEach(function (sp, i) {
      var b = el('button', 'chip-btn chip-accent'); b.type = 'button'; b.textContent = '★ ' + sp.name;
      b.addEventListener('click', function () {
        saveWidgets(function (w) { w.order = sp.order.slice(); w.hidden = Object.assign({}, sp.hidden); w.sizes = Object.assign({}, sp.sizes); }, true);
        Life.toast('Layout restored: ' + sp.name, 'ok'); Life.reloadPage();
      });
      presets.appendChild(b);
    });
    bar.appendChild(presets);

    var actions = el('div', 'dash-toolbar-actions');
    var libB = el('button', 'btn btn-ghost btn-sm'); libB.type = 'button'; libB.textContent = 'Widget library';
    var saveB = el('button', 'btn btn-ghost btn-sm'); saveB.type = 'button'; saveB.textContent = 'Save layout';
    libB.addEventListener('click', function () { openLibrary(); });
    saveB.addEventListener('click', saveLayout);
    actions.appendChild(libB); actions.appendChild(saveB);
    bar.appendChild(actions);

    content.appendChild(bar);
  }

  function openLibrary() {
    var defs = allDefs();
    var set = Life.getSettings();
    var order = set.widgets ? set.widgets.order : [];
    var hidden = (set.widgets && set.widgets.hidden) || {};

    var list = el('div', 'wlib');
    Object.keys(defs).forEach(function (id) {
      var def = defs[id];
      var on = order.indexOf(id) !== -1 && !hidden[id];
      var row = el('div', 'wlib-row' + (on ? ' on' : ''));
      row.innerHTML =
        '<div class="wlib-ico">' + def.icon + '</div>' +
        '<div class="wlib-meta"><div class="wlib-name">' + esc(def.name) + '</div>' +
        '<div class="wlib-desc">' + esc(def.desc || 'Widget') + '</div></div>';
      var tog = el('button', 'btn ' + (on ? 'btn-primary' : 'btn-ghost') + ' btn-sm wlib-toggle');
      tog.type = 'button'; tog.textContent = on ? 'On' : 'Add';
      tog.addEventListener('click', function () {
        if (on) { saveWidgets(function (w) { w.hidden[id] = true; }, true); Life.toast(def.name + ' hidden.', 'info'); }
        else { showWidget(id); Life.toast(def.name + ' added.', 'ok'); }
        Life.reloadPage();
      });
      row.appendChild(tog);
      list.appendChild(row);
    });

    Life.modal({
      title: 'Widget library',
      sub: 'Add, remove and rearrange dashboard widgets. Drag titles on the dashboard to reorder; use ⤢ to resize.',
      body: list,
      wide: true,
      actions: [{ label: 'Close', cls: 'btn-ghost', onClick: function () {} }]
    });
  }

  LifeOS.Widgets = {
    applyPreset: applyPreset,
    saveLayout: saveLayout,
    defs: allDefs
  };

  // ============================================================
  //  Register the dashboard page
  // ============================================================
  Life.Page.register('dashboard', {
    subtitle: 'Your day, at a glance.',
    render: function (content) {
      welcomeCard(content);
      buildToolbar(content);

      var set = Life.getSettings();
      var defs = allDefs();
      var grid = el('div', 'widget-grid');
      grid.id = 'dash-grid';
      content.appendChild(grid);

      effectiveOrder(set).forEach(function (id) {
        if (set.widgets && set.widgets.hidden && set.widgets.hidden[id]) return;
        buildWidget(grid, id, set, defs);
      });

      // close open size popovers when clicking elsewhere on the dashboard
      content.addEventListener('click', function () {
        document.querySelectorAll('.size-pop.open').forEach(function (p) { p.classList.remove('open'); });
      });

      var p = Life.getProfile();
      if (!p || !p.name) {
        var hint = el('div', 'muted small');
        hint.style.padding = '0 0.2rem 1rem';
        hint.textContent = 'Fill in your profile to personalize these numbers.';
        content.appendChild(hint);
      }
    }
  });
})();
