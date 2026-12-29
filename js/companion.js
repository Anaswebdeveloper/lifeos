/* ============================================================
   LifeOS — wave-2 Virtual Companion (js/companion.js)
   A pet you hatch, feed and play with.
   It evolves with your level; care actions decay over time.
   ============================================================ */
(function () {
  'use strict';
  var S = window.LifeOSStore;
  var Life = window.LifeOS;

  // stage thresholds (0 = egg)
  var STAGE_LEVELS = [0, 2, 8, 20, 50];   // stage n unlocks at this level
  var STAGE_NAMES = ['Egg', 'Hatchling', 'Juvenile', 'Adult', 'Mythic'];
  var STAGE_ICONS = ['🥚', '🐣', '🐥', '🦊', '🐉'];

  function lvl() {
    if (Life.Gamify && Life.Gamify.level) return Life.Gamify.level();
    return (S.get('levels', { current: 1 }).current) || 1;
  }

  function get() {
    var c = S.get('companion', { name: null, born: null, stage: 0, care: { mood: 80, fullness: 80, lastCare: null } });
    if (!c.care) c.care = { mood: 80, fullness: 80, lastCare: null };
    return c;
  }
  function save(c) { S.set('companion', c); }

  // effective stage: derived from level (never below what was reached)
  function effectiveStage(c) {
    var lv = lvl();
    var st = 0;
    for (var i = STAGE_LEVELS.length - 1; i >= 0; i--) {
      if (lv >= STAGE_LEVELS[i]) { st = i; break; }
    }
    return Math.max(st, 1); // a named/hatched companion is at least a Hatchling
  }

  // decay: -10 mood / -15 fullness per 24h since lastCare, floor 0
  function decayed(c) {
    var now = Date.now();
    var last = c.care.lastCare ? new Date(c.care.lastCare).getTime() : null;
    if (last) {
      var hours = (now - last) / 36e5;
      var decay = Math.floor(hours / 24);
      if (decay > 0) {
        c.care.mood = Math.max(0, c.care.mood - decay * 10);
        c.care.fullness = Math.max(0, c.care.fullness - decay * 15);
        c.care.lastCare = new Date(now).toISOString();
        save(c);
      }
    }
    return c;
  }

  function hatch(name) {
    var c = get();
    c.name = name || c.name;
    c.born = new Date().toISOString();
    c.stage = 1;
    c.care.mood = 100;
    c.care.fullness = 100;
    c.care.lastCare = new Date().toISOString();
    save(c);
    if (Life.Award) Life.Award('companion-hatch', true);
    if (Life.toast) Life.toast((c.name || 'Your companion') + ' hatched! 🐣', 'ok');
    return c;
  }

  function care(act) {
    var c = decayed(get());
    if (!c.name) { if (Life.toast) Life.toast('Hatch your companion first.', 'warn'); return; }
    var nowIso = new Date().toISOString();
    if (act === 'feed') {
      c.care.fullness = Math.min(100, c.care.fullness + 25);
      c.care.mood = Math.min(100, c.care.mood + 5);
    } else if (act === 'play') {
      c.care.mood = Math.min(100, c.care.mood + 20);
      c.care.fullness = Math.max(0, c.care.fullness - 10);
    } else { // rest
      c.care.mood = Math.min(100, c.care.mood + 10);
      c.care.fullness = Math.min(100, c.care.fullness + 10);
    }
    c.care.lastCare = nowIso;
    save(c);
    if (Life.Bump) Life.Bump('companionCare');
    if (Life.Badge2 && Life.Badge2.sweep) Life.Badge2.sweep();
    if (Life.reloadPage) Life.reloadPage();
  }

  // grant a little XP for caring
  function grantXp(amount) {
    var g = S.get('gamify');
    var before = Life.Gamify ? Life.Gamify.level() : 1;
    g.xpTotal = (g.xpTotal || 0) + amount;
    S.set('gamify', g);
    var after = Life.Gamify ? Life.Gamify.level() : 1;
    document.dispatchEvent(new CustomEvent('lifeos:xp', { detail: { earned: amount, xp: g.xpTotal, level: after } }));
    if (after > before) {
      document.dispatchEvent(new CustomEvent('lifeos:levelup', { detail: { from: before, to: after } }));
    }
  }

  function moodFace(c) {
    var m = c.care.mood;
    if (m >= 80) return '😊';
    if (m >= 50) return '🙂';
    if (m >= 25) return '😐';
    return '😴';
  }

  function companionPage(content) {
    var c = decayed(get());
    var stg = c.name ? effectiveStage(c) : 0;
    var nextAt = stg < STAGE_LEVELS.length - 1 ? STAGE_LEVELS[stg + 1] : null;

    if (!c.name) {
      // hatch form
      var card = el('section', 'card');
      card.appendChild(cardHead('🥚 Hatch a companion'));
      var p = el('p');
      p.textContent = 'Name your companion and hatch it. It will evolve with your level — reach higher tiers to see it grow from a Hatchling to a Mythic form.';
      p.style.opacity = '0.75';
      card.appendChild(p);
      var row = el('div', 'row');
      var inp = el('input');
      inp.className = 'input';
      inp.placeholder = 'Name your companion…';
      inp.maxLength = 20;
      var b = btn('Hatch!', 'btn btn-primary');
      b.addEventListener('click', function () {
        var nm = (inp.value || '').trim();
        if (!nm) { if (Life.toast) Life.toast('Give it a name first.', 'warn'); return; }
        hatch(nm);
        if (Life.reloadPage) Life.reloadPage();
      });
      row.appendChild(inp);
      row.appendChild(b);
      card.appendChild(row);
      content.appendChild(card);
      return;
    }

    // pet card
    var pet = el('section', 'card companion-card');
    var ico = el('div', 'companion-ico');
    ico.textContent = STAGE_ICONS[stg];
    var nm = el('div', 'companion-name');
    nm.textContent = c.name;
    var stageL = el('div', 'companion-stage');
    stageL.textContent = STAGE_NAMES[stg] + ' · Stage ' + stg;
    var face = el('div', 'companion-face');
    face.textContent = moodFace(c) + ' ' + c.care.mood + '% mood · ' + c.care.fullness + '% fullness';

    pet.appendChild(ico);
    pet.appendChild(nm);
    pet.appendChild(stageL);
    pet.appendChild(face);
    content.appendChild(pet);

    // care actions
    var careCard = el('section', 'card');
    careCard.appendChild(cardHead('Care for ' + c.name, chip('Last care: ' + (c.care.lastCare ? c.care.lastCare.slice(0, 10) : '—'), '')));
    var acts = el('div', 'row');
    [['feed', '🍎 Feed'], ['play', '🎾 Play'], ['rest', '🌙 Rest']].forEach(function (a) {
      var b = btn(a[1], 'btn');
      b.addEventListener('click', function () { care(a[0]); });
      acts.appendChild(b);
    });
    careCard.appendChild(acts);
    var hint = el('p');
    hint.style.fontSize = '0.82rem';
    hint.style.opacity = '0.65';
    hint.textContent = 'Feeding restores fullness, playing boosts mood. Mood and fullness decay over time. Caring counts toward the Caretaker badge family.';
    careCard.appendChild(hint);
    content.appendChild(careCard);

    // evolution info
    var evo = el('section', 'card');
    evo.appendChild(cardHead('Evolution', chip('Level ' + lvl(), 'chip-accent')));
    var bar = el('div', 'quest-bar');
    var fill = el('div', 'quest-bar-fill');
    var pct = nextAt ? Math.min(100, Math.round((lvl() / nextAt) * 100)) : 100;
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    evo.appendChild(bar);
    var info = el('p');
    info.style.fontSize = '0.82rem';
    info.style.opacity = '0.7';
    info.textContent = nextAt
      ? 'Evolves to ' + STAGE_NAMES[stg + 1] + ' at level ' + nextAt + ' (' + STAGE_ICONS[stg + 1] + '). Keep earning XP to grow.'
      : 'Your companion has reached its final form — ' + STAGE_NAMES[stg] + ' ' + STAGE_ICONS[stg] + '. Legendary!';
    evo.appendChild(info);
    content.appendChild(evo);
  }

  // ── helpers ─────────────────────────────────────────────────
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

  Life.Page.register('companion', {
    subtitle: 'Your companion evolves with your level.',
    render: companionPage
  });

  Life.Companion = { hatch: hatch, care: care, get: get, decayed: decayed, effectiveStage: effectiveStage };
})();
