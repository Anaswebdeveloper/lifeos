/* ============================================================
   LifeOS — Settings / Customization page
   Appearance, XP, News, Weather, Data & PWA.
   All persistence via S.set('settings', set) + Life.applySettings(set).
   ============================================================ */
(function () {
  var S    = window.LifeOSStore;
  var Life = window.LifeOS;
  var G    = window.LifeOS.Gamify || {};
  var W    = window.LifeOS.Weather || {};
  var N    = window.LifeOS.News     || {};

  var $  = Life.$;
  var esc = Life.esc;

  // ---------- helpers ----------
  function card(title, sub, body) {
    var c = document.createElement('div');
    c.className = 'card';
    var h = document.createElement('div');
    h.className = 'card-head';
    var t = document.createElement('h3'); t.textContent = title; h.appendChild(t);
    if (sub) { var s2 = document.createElement('div'); s2.className = 'card-sub'; s2.textContent = sub; h.appendChild(s2); }
    c.appendChild(h);
    c.appendChild(body);
    return c;
  }

  function field(labelText, input) {
    var f = document.createElement('div');
    f.className = 'field';
    if (labelText) {
      var l = document.createElement('label'); l.textContent = labelText; f.appendChild(l);
    }
    f.appendChild(input);
    return f;
  }

  function seg(controlLabel, options, current, onPick) {
    var f = document.createElement('div');
    f.className = 'field';
    var l = document.createElement('label'); l.textContent = controlLabel; f.appendChild(l);
    var segEl = document.createElement('div'); segEl.className = 'segmented';
    options.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = o.label;
      if (o.value === current) b.classList.add('active');
      b.addEventListener('click', function () {
        segEl.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        onPick(o.value);
      });
      segEl.appendChild(b);
    });
    f.appendChild(segEl);
    return f;
  }

  function save(set) {
    S.set('settings', set);
    Life.applySettings(set);
  }

  // ============================================================
  //  APPEARANCE SECTION
  // ============================================================
  function appearanceCard(set) {
    var body = document.createElement('div');
    body.style.display = 'flex'; body.style.flexDirection = 'column'; body.style.gap = '1rem';

    // Theme
    body.appendChild(seg('Theme', [
      { label: 'Light', value: 'light' },
      { label: 'Dark', value: 'dark' },
      { label: 'System', value: 'system' }
    ], set.theme, function (v) {
      set.theme = v; save(set);
      Life.Award('customize-1', true);
    }));

    // Accent colour swatches
    (function () {
      var swatches = [
        ['#4f5bff','Indigo'], ['#0ea5e9','Sky'], ['#10b981','Green'],
        ['#f59e0b','Amber'],  ['#ef4444','Red'],  ['#8b5cf6','Violet'],
        ['#ec4899','Pink'],   ['#14b8a6','Teal'],  ['#f97316','Orange']
      ];
      var f = document.createElement('div'); f.className = 'field';
      var l = document.createElement('label'); l.textContent = 'Accent colour'; f.appendChild(l);
      var row = document.createElement('div'); row.style.display = 'flex'; row.style.flexWrap = 'wrap'; row.style.gap = '0.5rem'; row.style.alignItems = 'center';
      swatches.forEach(function (s) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.style.cssText = 'width:36px;height:36px;border-radius:50%;border:3px solid ' + (set.accent === s[0] ? '#fff' : 'var(--line)') +
          ';background:' + s[0] + ';cursor:pointer;padding:0;box-shadow:' + (set.accent === s[0] ? '0 0 0 2px var(--accent)' : 'none') + ';transition:transform .1s';
        btn.title = s[1];
        btn.addEventListener('click', function () {
          set.accent = s[0]; save(set);
          row.querySelectorAll('button').forEach(function (b) {
            b.style.borderColor = 'var(--line)';
            b.style.boxShadow = 'none';
          });
          btn.style.borderColor = '#fff';
          btn.style.boxShadow = '0 0 0 2px ' + s[0];
          Life.Award('customize-1', true);
        });
        row.appendChild(btn);
      });
      // Custom colour input
      var custom = document.createElement('input');
      custom.type = 'color'; custom.value = set.accent || '#4f5bff';
      custom.style.cssText = 'width:42px;height:36px;border:none;padding:0;cursor:pointer;border-radius:6px';
      custom.title = 'Pick custom colour';
      custom.addEventListener('input', function () {
        set.accent = custom.value; save(set);
      });
      row.appendChild(custom);
      f.appendChild(row);
      body.appendChild(f);
    })();

    // Font
    body.appendChild(seg('Font', [
      { label: 'Default', value: 'sans' },
      { label: 'Modern', value: 'grotesk' },
      { label: 'Serif', value: 'serif' },
      { label: 'Mono', value: 'mono' }
    ], set.font, function (v) {
      set.font = v; save(set);
    }));

    // Dashboard title
    (function () {
      var inp = document.createElement('input');
      inp.type = 'text'; inp.value = set.title || 'LifeOS'; inp.maxLength = 30;
      inp.addEventListener('change', function () {
        set.title = inp.value.trim() || 'LifeOS'; save(set);
      });
      body.appendChild(field('Dashboard title', inp));
    })();

    // Compact sidebar
    (function () {
      var f = document.createElement('div'); f.className = 'field';
      var row = document.createElement('div'); row.className = 'row';
      var lbl = document.createElement('label');
      lbl.style.cssText = 'display:flex;align-items:center;gap:.5rem;cursor:pointer';
      var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!set.compactSidebar;
      cb.addEventListener('change', function () {
        set.compactSidebar = cb.checked; save(set);
      });
      var txt = document.createElement('span'); txt.textContent = 'Compact sidebar';
      lbl.appendChild(cb); lbl.appendChild(txt); row.appendChild(lbl);
      f.appendChild(row);
      body.appendChild(f);
    })();

    // Glassmorphism toggle
    (function () {
      var f = document.createElement('div'); f.className = 'field';
      var row = document.createElement('div'); row.className = 'row';
      var lbl = document.createElement('label');
      lbl.style.cssText = 'display:flex;align-items:center;gap:.5rem;cursor:pointer';
      var cb = document.createElement('input'); cb.type = 'checkbox';
      cb.checked = !!(set.extras && set.extras.glass === 'on');
      cb.addEventListener('change', function () {
        set.extras = set.extras || {};
        if (cb.checked) set.extras.glass = 'on'; else delete set.extras.glass;
        save(set);
      });
      var txt = document.createElement('span'); txt.textContent = 'Glassmorphism';
      lbl.appendChild(cb); lbl.appendChild(txt); row.appendChild(lbl);
      f.appendChild(row);
      body.appendChild(f);
    })();

    // Motion reduction
    (function () {
      var f = document.createElement('div'); f.className = 'field';
      var row = document.createElement('div'); row.className = 'row';
      var lbl = document.createElement('label');
      lbl.style.cssText = 'display:flex;align-items:center;gap:.5rem;cursor:pointer';
      var cb = document.createElement('input'); cb.type = 'checkbox';
      cb.checked = !!(set.extras && set.extras.motion === 'reduced');
      cb.addEventListener('change', function () {
        set.extras = set.extras || {};
        if (cb.checked) set.extras.motion = 'reduced'; else delete set.extras.motion;
        save(set);
      });
      var txt = document.createElement('span'); txt.textContent = 'Reduce motion';
      lbl.appendChild(cb); lbl.appendChild(txt); row.appendChild(lbl);
      f.appendChild(row);
      body.appendChild(f);
    })();

    // Font size
    body.appendChild(seg('Font size', [
      { label: 'Default', value: '' },
      { label: 'Large', value: 'large' },
      { label: 'Extra large', value: 'xl' }
    ], (set.extras && set.extras.fontSize) || '', function (v) {
      set.extras = set.extras || {};
      if (v) set.extras.fontSize = v; else delete set.extras.fontSize;
      save(set);
    }));

    // Roundedness
    body.appendChild(seg('Roundedness', [
      { label: 'Sharp', value: 'sharp' },
      { label: 'Default', value: '' },
      { label: 'Rounded', value: 'rounded' },
      { label: 'Extra', value: 'xl' }
    ], (set.extras && set.extras.radius) || '', function (v) {
      set.extras = set.extras || {};
      if (v) set.extras.radius = v; else delete set.extras.radius;
      save(set);
    }));

    // Card opacity
    (function () {
      var f = document.createElement('div'); f.className = 'field';
      var l = document.createElement('label'); l.textContent = 'Card opacity'; f.appendChild(l);
      var cur = (set.extras && set.extras.opacity) || 100;
      var row = document.createElement('div'); row.className = 'row';
      row.style.gap = '0.5rem'; row.style.alignItems = 'center';
      var slider = document.createElement('input');
      slider.type = 'range'; slider.min = '40'; slider.max = '100'; slider.step = '5';
      slider.value = String(cur); slider.style.flex = '1';
      var out = document.createElement('span');
      out.className = 'muted small'; out.style.cssText = 'min-width:2.5rem;text-align:right';
      out.textContent = cur + '%';
      slider.addEventListener('input', function () {
        var v = parseInt(slider.value, 10);
        out.textContent = v + '%';
        set.extras = set.extras || {};
        if (v === 100) delete set.extras.opacity; else set.extras.opacity = v;
      });
      slider.addEventListener('change', function () { save(set); });
      row.appendChild(slider); row.appendChild(out);
      f.appendChild(row);
      body.appendChild(f);
    })();

    return card('Appearance', 'Theme, colours, typography, and layout density.', body);
  }

  // ============================================================
  //  XP CONFIGURATION SECTION
  // ============================================================
  var XP_ACTIONS = [
    { id: 'task',      base: 10, label: 'Task completed' },
    { id: 'goal',      base: 20, label: 'Daily goal reached' },
    { id: 'streak',    base: 15, label: 'Streak extended' },
    { id: 'journal',   base: 10, label: 'Journal entry' },
    { id: 'challenge', base: 25, label: 'Daily challenge' },
    { id: 'fact',      base: 5,  label: 'Fact discovered' },
    { id: 'quiz',      base: 15, label: 'Daily quiz' },
    { id: 'pomodoro',  base: 10, label: 'Focus session' },
    { id: 'note',      base: 5,  label: 'Note created' },
    { id: 'event',     base: 5,  label: 'Event added' }
  ];

  function xpCard(set) {
    var body = document.createElement('div');
    body.style.display = 'flex'; body.style.flexDirection = 'column'; body.style.gap = '0.5rem';

    var header = document.createElement('p');
    header.className = 'muted small';
    header.textContent = 'Customize how much XP each activity earns. Leave a field blank to use the default.';
    body.appendChild(header);

    XP_ACTIONS.forEach(function (act) {
      var row = document.createElement('div');
      row.className = 'row';
      row.style.alignItems = 'center'; row.style.gap = '0.5rem';

      var lbl = document.createElement('span');
      lbl.textContent = act.label;
      lbl.style.cssText = 'flex:1;font-size:var(--fs-sm)';

      var inp = document.createElement('input');
      inp.type = 'number'; inp.min = '0'; inp.max = '999';
      inp.style.width = '5rem';
      inp.value = '';
      inp.placeholder = act.base + ' (default)';

      var cur = set.xpRewards ? set.xpRewards[act.id] : null;
      if (cur != null && cur !== act.base) inp.value = cur;
      else if (cur != null) inp.value = cur;

      var hint = document.createElement('span');
      hint.className = 'muted small'; hint.textContent = 'default: ' + act.base;
      hint.style.width = '4.5rem';

      inp.addEventListener('change', function () {
        var v = parseInt(inp.value, 10);
        set.xpRewards = set.xpRewards || {};
        if (isNaN(v) || v < 0) {
          delete set.xpRewards[act.id];
        } else {
          set.xpRewards[act.id] = Math.min(999, v);
        }
        save(set);
      });

      row.appendChild(lbl);
      row.appendChild(inp);
      row.appendChild(hint);
      body.appendChild(row);
    });

    // Reset button
    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-ghost btn-sm';
    resetBtn.textContent = 'Reset all to defaults';
    resetBtn.style.marginTop = '0.5rem';
    resetBtn.addEventListener('click', function () {
      set.xpRewards = {};
      save(set);
      Life.toast('XP rewards reset to defaults.', 'ok');
    });
    body.appendChild(resetBtn);

    return card('XP Rewards', 'Set custom XP values per activity.', body);
  }

  // ============================================================
  //  NEWS & INTERESTS SECTION
  // ============================================================
  var INTEREST_KEYWORDS = [
    'technology', 'programming', 'ai', 'minecraft', 'science',
    'space', 'engineering', 'business', 'entertainment', 'sports',
    'movies', 'music', 'history', 'world news', 'gaming'
  ];

  function newsCard() {
    var body = document.createElement('div');
    body.style.display = 'flex'; body.style.flexDirection = 'column'; body.style.gap = '1rem';

    // Interests
    var f1 = document.createElement('div'); f1.className = 'field';
    var l1 = document.createElement('label'); l1.textContent = 'Interests';
    f1.appendChild(l1);
    var hint1 = document.createElement('p');
    hint1.className = 'muted small';
    hint1.textContent = 'Pick topics to auto-filter your news feed. Comma-separated.';
    f1.appendChild(hint1);

    var tags = document.createElement('div');
    tags.style.display = 'flex'; tags.style.flexWrap = 'wrap'; tags.style.gap = '0.4rem';

    var current = S.get('interests', []);
    INTEREST_KEYWORDS.forEach(function (kw) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip' + (current.indexOf(kw) !== -1 ? ' chip-accent' : '');
      chip.textContent = kw;
      chip.addEventListener('click', function () {
        var idx = current.indexOf(kw);
        if (idx === -1) { current.push(kw); } else { current.splice(idx, 1); }
        S.set('interests', current);
        chip.className = 'chip' + (current.indexOf(kw) !== -1 ? ' chip-accent' : '');
      });
      tags.appendChild(chip);
    });
    f1.appendChild(tags);
    body.appendChild(f1);

    // RSS Sources
    var l2 = document.createElement('label'); l2.textContent = 'RSS Sources';
    var hint2 = document.createElement('p');
    hint2.className = 'muted small';
    hint2.textContent = 'Add your own feeds. Built-in feeds are already loaded.';
    body.appendChild(l2);
    body.appendChild(hint2);

    var srcList = document.createElement('div');
    srcList.style.display = 'flex'; srcList.style.flexDirection = 'column'; srcList.style.gap = '0.4rem';

    var news = N.getNews ? N.getNews() : { sources: [] };
    news.sources.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'row';
      row.style.alignItems = 'center'; row.style.gap = '0.5rem';
      var txt = document.createElement('span');
      txt.style.cssText = 'flex:1;font-size:var(--fs-sm)';
      txt.textContent = s.label || s.url;
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'btn btn-ghost btn-sm';
      del.textContent = 'Remove';
      del.addEventListener('click', function () {
        news.sources = news.sources.filter(function (x) { return x.id !== s.id; });
        S.set('news', news);
        srcList.innerHTML = '';
        rebuildSources(srcList);
        Life.toast('Source removed.', 'ok');
      });
      row.appendChild(txt); row.appendChild(del);
      srcList.appendChild(row);
    });
    body.appendChild(srcList);

    // Add source row
    var addRow = document.createElement('div'); addRow.className = 'row';
    addRow.style.gap = '0.5rem'; addRow.style.alignItems = 'center';
    var urlInp = document.createElement('input');
    urlInp.type = 'url'; urlInp.placeholder = 'https://example.com/feed.xml';
    urlInp.style.flex = '1';
    var addBtn = document.createElement('button');
    addBtn.type = 'button'; addBtn.className = 'btn btn-primary btn-sm';
    addBtn.textContent = 'Add source';
    addBtn.addEventListener('click', function () {
      var u = urlInp.value.trim();
      if (!/^https?:\/\//i.test(u)) {
        Life.toast('Enter a full URL starting with http:// or https://', 'bad');
        return;
      }
      news.sources.push({
        id: S.uid('src'),
        label: u.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0],
        url: u
      });
      S.set('news', news);
      urlInp.value = '';
      srcList.innerHTML = '';
      rebuildSources(srcList);
      Life.toast('Source added — refresh to pull its feed.', 'ok');
    });
    addRow.appendChild(urlInp);
    addRow.appendChild(addBtn);
    body.appendChild(addRow);

    return card('News & Interests', 'Manage your feed sources and topic preferences.', body);

    function rebuildSources(container) {
      var n2 = N.getNews ? N.getNews() : { sources: [] };
      container.innerHTML = '';
      n2.sources.forEach(function (s) {
        var row = document.createElement('div');
        row.className = 'row';
        row.style.alignItems = 'center'; row.style.gap = '0.5rem';
        var txt = document.createElement('span');
        txt.style.cssText = 'flex:1;font-size:var(--fs-sm)';
        txt.textContent = s.label || s.url;
        var del = document.createElement('button');
        del.type = 'button'; del.className = 'btn btn-ghost btn-sm';
        del.textContent = 'Remove';
        del.addEventListener('click', function () {
          n2.sources = n2.sources.filter(function (x) { return x.id !== s.id; });
          S.set('news', n2);
          container.innerHTML = '';
          rebuildSources(container);
          Life.toast('Source removed.', 'ok');
        });
        row.appendChild(txt); row.appendChild(del);
        container.appendChild(row);
      });
    }
  }

  // ============================================================
  //  WEATHER SECTION
  // ============================================================
  function weatherCard() {
    var body = document.createElement('div');
    body.style.display = 'flex'; body.style.flexDirection = 'column'; body.style.gap = '1rem';

    var prefs = W.getPrefs ? W.getPrefs() : { unit: 'C', loc: null };

    // Unit
    body.appendChild(seg('Temperature unit', [
      { label: '°C', value: 'C' },
      { label: '°F', value: 'F' }
    ], prefs.unit, function (v) {
      W.setUnit(v);
      Life.toast('Temperature unit set to ' + v + '°', 'ok');
    }));

    // Current location display
    if (prefs.loc) {
      var locDiv = document.createElement('div');
      locDiv.className = 'chip chip-accent';
      locDiv.textContent = '📍 ' + prefs.loc.name;
      body.appendChild(locDiv);
    } else {
      var noLoc = document.createElement('p');
      noLoc.className = 'muted small';
      noLoc.textContent = 'No location set yet. Search a city below or use your location.';
      body.appendChild(noLoc);
    }

    // Search city
    var searchRow = document.createElement('div');
    searchRow.className = 'row'; searchRow.style.gap = '0.5rem';
    var cityInp = document.createElement('input');
    cityInp.type = 'text'; cityInp.placeholder = 'City name…'; cityInp.style.flex = '1';
    var searchBtn = document.createElement('button');
    searchBtn.type = 'button'; searchBtn.className = 'btn btn-primary btn-sm';
    searchBtn.textContent = 'Search';
    var resultsDiv = document.createElement('div');
    resultsDiv.style.cssText = 'flex:1;display:flex;flex-wrap:wrap;gap:0.4rem';

    searchBtn.addEventListener('click', function () {
      var q = cityInp.value.trim();
      if (!q) return;
      searchBtn.disabled = true;
      W.searchCity(q).then(function (list) {
        searchBtn.disabled = false;
        resultsDiv.innerHTML = '';
        if (!list.length) {
          var p = document.createElement('span');
          p.className = 'muted small'; p.textContent = 'No results found.';
          resultsDiv.appendChild(p);
          return;
        }
        list.slice(0, 5).forEach(function (c) {
          var btn = document.createElement('button');
          btn.type = 'button'; btn.className = 'chip';
          btn.textContent = c.name + (c.admin1 ? ', ' + c.admin1 : '') + (c.country ? ' · ' + c.country : '');
          btn.addEventListener('click', function () {
            W.selectCity(c);
            cityInp.value = '';
            resultsDiv.innerHTML = '';
            Life.toast('Weather set to ' + c.name, 'ok');
          });
          resultsDiv.appendChild(btn);
        });
      });
    });
    searchRow.appendChild(cityInp);
    searchRow.appendChild(searchBtn);
    searchRow.appendChild(resultsDiv);
    body.appendChild(searchRow);

    // Location actions
    var locBtns = document.createElement('div');
    locBtns.className = 'row'; locBtns.style.gap = '0.5rem';
    var useLoc = document.createElement('button');
    useLoc.type = 'button'; useLoc.className = 'btn btn-ghost btn-sm';
    useLoc.textContent = 'Use my location';
    useLoc.addEventListener('click', function () { W.useMyLocation(); });
    var clearLoc = document.createElement('button');
    clearLoc.type = 'button'; clearLoc.className = 'btn btn-ghost btn-sm';
    clearLoc.textContent = 'Clear location';
    clearLoc.addEventListener('click', function () {
      W.clearLocation();
      Life.toast('Location cleared.', 'ok');
    });
    locBtns.appendChild(useLoc);
    locBtns.appendChild(clearLoc);
    body.appendChild(locBtns);

    return card('Weather', 'Set your preferred location and temperature unit.', body);
  }

  // ============================================================
  //  DASHBOARD LAYOUT SECTION
  // ============================================================
  function layoutCard(set) {
    var body = document.createElement('div');
    body.style.display = 'flex'; body.style.flexDirection = 'column'; body.style.gap = '1rem';

    var hint = document.createElement('p');
    hint.className = 'muted small';
    hint.textContent = 'Apply a preset or save your current dashboard layout.';
    body.appendChild(hint);

    // Preset buttons
    var presetBtns = document.createElement('div');
    presetBtns.style.display = 'flex'; presetBtns.style.flexWrap = 'wrap'; presetBtns.style.gap = '0.4rem';

    var LAYOUT_PRESETS = ['Minimal','Productivity','Gaming','Aesthetic','Information Hub','Developer','Complete'];
    LAYOUT_PRESETS.forEach(function (p) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip';
      btn.textContent = p;
      btn.addEventListener('click', function () {
        var Wd = window.LifeOS.Widgets || {};
        Wd.applyPreset && Wd.applyPreset(p);
        Life.toast('Preset applied: ' + p, 'ok');
      });
      presetBtns.appendChild(btn);
    });

    // User-saved layouts
    var userPresets = (set.dashPresets || []).slice();
    userPresets.forEach(function (p, idx) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'chip chip-accent';
      btn.textContent = '★ ' + p.name;
      btn.title = 'Layout saved ' + new Date(p.at).toLocaleDateString();
      btn.addEventListener('click', function () {
        var w = p;
        var cur = Life.getSettings();
        cur.widgets = cur.widgets || { order: [], hidden: {}, sizes: {} };
        cur.widgets.order = w.order;
        cur.widgets.hidden = w.hidden || {};
        cur.widgets.sizes = w.sizes || {};
        S.set('settings', cur);
        Life.reloadPage();
        Life.toast('Loaded layout: ' + w.name, 'ok');
      });
      presetBtns.appendChild(btn);
    });

    body.appendChild(presetBtns);

    // Save current layout
    var saveLayoutBtn = document.createElement('button');
    saveLayoutBtn.type = 'button'; saveLayoutBtn.className = 'btn btn-primary btn-sm';
    saveLayoutBtn.textContent = 'Save current layout';
    saveLayoutBtn.addEventListener('click', function () {
      var Wd = window.LifeOS.Widgets || {};
      Wd.saveLayout && Wd.saveLayout();
    });
    body.appendChild(saveLayoutBtn);

    return card('Dashboard Layout', 'Switch between preset layouts or save your own.', body);
  }

  // ============================================================
  //  DATA SECTION
  // ============================================================
  function dataCard() {
    var body = document.createElement('div');
    body.style.display = 'flex'; body.style.flexDirection = 'column'; body.style.gap = '0.75rem';

    // Export
    var exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'btn btn-primary';
    exportBtn.textContent = 'Download backup (JSON)';
    exportBtn.addEventListener('click', function () {
      S.exportBundle().then(function (bundle) {
        var blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'lifeos-backup-' + S.todayKey(new Date()) + '.json';
        a.click();
        URL.revokeObjectURL(url);
        Life.toast('Backup downloaded.', 'ok');
      });
    });
    body.appendChild(exportBtn);

    // Import
    var importRow = document.createElement('div');
    importRow.className = 'row'; importRow.style.gap = '0.5rem'; importRow.style.alignItems = 'center';
    var importBtn = document.createElement('button');
    importBtn.type = 'button'; importBtn.className = 'btn btn-ghost';
    importBtn.textContent = 'Restore from backup';
    var fileInp = document.createElement('input');
    fileInp.type = 'file'; fileInp.accept = '.json'; fileInp.style.display = 'none';
    importBtn.addEventListener('click', function () { fileInp.click(); });
    fileInp.addEventListener('change', function () {
      var file = fileInp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var obj = JSON.parse(reader.result);
          S.importBundle(obj).then(function (ok) {
            Life.toast(ok ? 'Backup restored successfully.' : 'Restore failed — check the file.', ok ? 'ok' : 'bad');
            if (ok) setTimeout(function () { location.reload(); }, 800);
          });
        } catch (e) {
          Life.toast('Invalid file: ' + e.message, 'bad');
        }
      };
      reader.readAsText(file);
      fileInp.value = '';
    });
    importRow.appendChild(importBtn);
    importRow.appendChild(fileInp);
    body.appendChild(importRow);

    // Clear cache
    var clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear cached data (news, weather)';
    clearBtn.addEventListener('click', function () {
      S.clearCacheAll().then(function () {
        Life.toast('Caches cleared. Data is safe.', 'ok');
      });
    });
    body.appendChild(clearBtn);

    // Divider
    var div = document.createElement('hr');
    div.style.cssText = 'border:none;border-top:1px solid var(--line);margin:0.5rem 0';
    body.appendChild(div);

    // Reset
    var resetWarn = document.createElement('p');
    resetWarn.className = 'muted small';
    resetWarn.textContent = 'Permanently erase all LifeOS data on this device. This cannot be undone.';
    body.appendChild(resetWarn);

    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn-danger';
    resetBtn.textContent = 'Reset all data';
    resetBtn.addEventListener('click', function () {
      Life.modal({
        title: 'Reset all LifeOS data?',
        sub: 'This will delete everything: profile, tasks, notes, calendar, achievements, and more.',
        body: '<p style="font-size:var(--fs-sm);color:var(--text-2)">If you have a backup, you can restore it afterwards. This action cannot be undone.</p>',
        actions: [
          { label: 'Cancel', cls: 'btn-ghost', onClick: function () {} },
          { label: 'Yes, reset', cls: 'btn-danger', primary: true, onClick: function () {
            // localStorage
            Object.keys(localStorage).forEach(function (k) {
              if (k.indexOf('lifeos:') === 0) localStorage.removeItem(k);
            });
            // IndexedDB
            if ('indexedDB' in window) {
              indexedDB.deleteDatabase('lifeos-files');
            }
            Life.toast('Resetting…', 'ok');
            setTimeout(function () { location.reload(); }, 600);
          }}
        ]
      });
    });
    body.appendChild(resetBtn);

    // PWA install
    var installBtn = document.createElement('button');
    installBtn.type = 'button';
    installBtn.className = 'btn btn-ghost';
    installBtn.textContent = 'Install app';
    installBtn.addEventListener('click', function () {
      Life.promptInstall();
    });
    body.appendChild(installBtn);

    var pwaHint = document.createElement('p');
    pwaHint.className = 'muted small';
    pwaHint.textContent = 'LifeOS works offline. All data stays on this device — no accounts, no servers.';
    body.appendChild(pwaHint);

    return card('Data & Backup', 'Export, restore, and manage your data.', body);
  }

  // ============================================================
  //  REGISTER THE PAGE
  // ============================================================
  Life.Page.register('settings', {
    subtitle: 'Personalize every part of LifeOS — it all stays on your device.',
    render: function (content) {
      var set = Life.getSettings();

      content.appendChild(appearanceCard(set));
      content.appendChild(xpCard(set));
      content.appendChild(newsCard());
      content.appendChild(weatherCard());
      content.appendChild(layoutCard(set));
      content.appendChild(dataCard());
    }
  });
})();
