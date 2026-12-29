/* ============================================================
   LifeOS — wave-2 Reward Inventory (js/cosmetics.js)
   Cosmetics: accent themes, avatar frames, display titles.
   Unlocked by level; applied live to the app shell.
   ============================================================ */
(function () {
  'use strict';
  var S = window.LifeOSStore;
  var Life = window.LifeOS;

  var THEMES = [
    { id: 'theme-slate',  name: 'Slate',    accent: '#4f5bff', unlockLevel: 1 },
    { id: 'theme-ember',  name: 'Ember',    accent: '#ff6a3d', unlockLevel: 5 },
    { id: 'theme-forest', name: 'Forest',   accent: '#17977e', unlockLevel: 10 },
    { id: 'theme-ocean',  name: 'Ocean',    accent: '#1f7fd6', unlockLevel: 15 },
    { id: 'theme-rose',   name: 'Rose',     accent: '#d64550', unlockLevel: 20 },
    { id: 'theme-gold',   name: 'Gold',     accent: '#c2a003', unlockLevel: 30 },
    { id: 'theme-violet', name: 'Violet',   accent: '#9d5bff', unlockLevel: 40 }
  ];
  var FRAMES = [
    { id: 'frame-none',  name: 'No Frame',      unlockLevel: 1 },
    { id: 'frame-silver',name: 'Silver Ring',   unlockLevel: 8 },
    { id: 'frame-gold',  name: 'Golden Halo',   unlockLevel: 15 },
    { id: 'frame-neon',  name: 'Neon Glow',     unlockLevel: 25 },
    { id: 'frame-prism', name: 'Prism Shard',   unlockLevel: 40 }
  ];
  var TITLES = [
    { id: 'title-seek',  name: 'Seeker',   unlockLevel: 5 },
    { id: 'title-forge', name: 'Forged in Consistency', unlockLevel: 12 },
    { id: 'title-sage',  name: 'Quiet Sage', unlockLevel: 20 },
    { id: 'title-myth',  name: 'Walking Myth', unlockLevel: 35 },
    { id: 'title-legend',name: 'Legend',   unlockLevel: 50 }
  ];

  function lvl() {
    if (Life.Gamify && Life.Gamify.level) return Life.Gamify.level();
    return S.get('levels', { current: 1 }).current || 1;
  }

  function get() {
    var c = S.get('cosmetics', { owned: [], active: { theme: null, frame: null, title: null } });
    if (!c.owned) c.owned = [];
    if (!c.active) c.active = { theme: null, frame: null, title: null };
    return c;
  }
  function save(c) { S.set('cosmetics', c); }

  function grantIfDue() {
    var c = get();
    var lv = lvl();
    var changed = false;
    function all(list) {
      list.forEach(function (it) {
        if (lv >= it.unlockLevel && c.owned.indexOf(it.id) === -1) {
          c.owned.push(it.id);
          changed = true;
          if (Life.toast) Life.toast('Reward unlocked: ' + it.name + ' (' + it.id.indexOf('title') === 0 ? 'title' : it.id.indexOf('theme') === 0 ? 'theme' : 'frame' + ')', 'ok');
        }
      });
    }
    all(THEMES); all(FRAMES); all(TITLES);
    if (changed) {
      save(c);
      Life.Bump && Life.Bump('rewardsClaimed');
      apply(c);
      return true;
    }
    return false;
  }

  function apply(c) {
    var root = document.documentElement;
    var theme = THEMES.filter(function (t) { return t.id === c.active.theme; })[0];
    var base = theme || THEMES[0];
    root.style.setProperty('--accent', base.accent);
    root.style.setProperty('--accent-soft', hexSoft(base.accent));
    root.dataset.wave2theme = c.active.theme || '';
    root.dataset.wave2frame = c.active.frame || '';
    var ttl = TITLES.filter(function (t) { return t.id === c.active.title; })[0];
    root.dataset.wave2title = ttl ? ttl.name : '';
  }
  function hexSoft(hex) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',.12)';
  }

  function activate(kind, id) {
    var c = get();
    if (c.owned.indexOf(id) === -1) {
      if (Life.toast) Life.toast('Unlock it first — reach level ' + levelOf(kind, id) + '.', 'bad');
      return;
    }
    c.active[kind] = (c.active[kind] === id) ? null : id; // toggle off by re-selecting
    save(c);
    apply(c);
    if (Life.reloadPage) Life.reloadPage();
  }

  function levelOf(kind, id) {
    var list = kind === 'theme' ? THEMES : kind === 'frame' ? FRAMES : TITLES;
    var it = list.filter(function (x) { return x.id === id; })[0];
    return it ? it.unlockLevel : 1;
  }

  function itemCard(kind, it, c) {
    var owned = c.owned.indexOf(it.id) !== -1;
    var active = c.active[kind] === it.id;
    var card = el('div', 'cos-item' + (owned ? '' : ' locked') + (active ? ' is-active' : ''));
    var prev = el('div', 'cos-preview');
    if (kind === 'theme') {
      var sw = el('span', 'cos-swatch');
      sw.style.background = it.accent;
      prev.appendChild(sw);
    } else if (kind === 'frame') {
      var av = el('span', 'cos-av');
      av.dataset.frame = it.id;
      av.textContent = '👤';
      prev.appendChild(av);
    } else {
      var tt = el('span', 'cos-title');
      tt.textContent = it.name;
      prev.appendChild(tt);
    }
    var nm = el('div', 'cos-name');
    nm.textContent = it.name;
    var meta = el('div', 'cos-meta');
    meta.textContent = owned ? (active ? 'In use' : 'Owned') : 'Unlocks at level ' + it.unlockLevel;
    card.appendChild(prev);
    card.appendChild(nm);
    card.appendChild(meta);
    if (owned && !active) {
      var b = btn('Use', 'btn btn-sm');
      b.addEventListener('click', function () { activate(kind, it.id); });
      card.appendChild(b);
    } else if (owned && active) {
      var b2 = btn('Remove', 'btn btn-sm btn-ghost');
      b2.addEventListener('click', function () { activate(kind, it.id); });
      card.appendChild(b2);
    }
    return card;
  }

  function rewardsPage(content) {
    var c = get();
    var lv = lvl();
    var head = el('div', 'row');
    head.style.justifyContent = 'space-between';
    head.style.marginBottom = '.7rem';
    head.appendChild(chip('Level ' + lv, 'chip-accent'));
    var ownedCount = c.owned.length;
    var totalCount = THEMES.length + FRAMES.length + TITLES.length;
    var ownedHere = 0;
    (THEMES.concat(FRAMES, TITLES)).forEach(function (it) { if (c.owned.indexOf(it.id) !== -1) ownedHere++; });
    head.appendChild(chip(ownedHere + ' / ' + totalCount + ' owned', ''));
    head.appendChild(el('div'));
    content.appendChild(head);

    function section(title, list, kind, ico) {
      var card = el('section', 'card');
      card.appendChild(cardHead(ico + ' ' + title, chip('Unlocks with level', '')));
      var grid = el('div', 'cos-grid');
      list.forEach(function (it) { grid.appendChild(itemCard(kind, it, c)); });
      card.appendChild(grid);
      content.appendChild(card);
    }
    section('Accent themes', THEMES, 'theme', '🎨');
    section('Avatar frames', FRAMES, 'frame', '🖼️');
    section('Display titles', TITLES, 'title', '🏷️');
  }

  // helpers matching features.js UI primitives
  function el(tag, cls) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    return d;
  }
  function btn(label, cls) {
    var b = el('button');
    b.type = 'button';
    b.className = cls || 'btn btn-ghost';
    b.textContent = label;
    return b;
  }
  function cardHead(title, right) {
    var h = el('div', 'card-head');
    var t = el('h3');
    t.textContent = title;
    h.appendChild(t);
    if (right) { var r = el('div'); if (right instanceof Element) r.appendChild(right); h.appendChild(r); }
    return h;
  }
  function chip(text, cls) {
    var c = el('span', 'chip' + (cls ? ' ' + cls : ''));
    c.textContent = text;
    return c;
  }

  // boot: grant what is due + apply any active cosmetics
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      var c = get();
      if (!c.owned.length) { c.owned = ['theme-slate', 'frame-none']; c.active.theme = 'theme-slate'; c.active.frame = 'frame-none'; save(c); }
      grantIfDue();
      apply(c);
    });
  } else {
    var c2 = get();
    if (!c2.owned.length) { c2.owned = ['theme-slate', 'frame-none']; c2.active.theme = 'theme-slate'; c2.active.frame = 'frame-none'; save(c2); }
    grantIfDue();
    apply(c2);
  }
  window.addEventListener('lifeos:levelup', function () { grantIfDue(); });

  Life.Page.register('rewards', {
    subtitle: 'Cosmetic rewards earned by level — themes, frames and titles.',
    render: rewardsPage
  });

  Life.Cosmetics = {
    THEMES: THEMES, FRAMES: FRAMES, TITLES: TITLES,
    get: get, grantIfDue: grantIfDue, activate: activate, apply: apply
  };
})();
