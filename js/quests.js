/* ============================================================
   LifeOS — wave-2 Daily Quest Board (js/quests.js)
   Random daily quests generated at midnight (local).
   Each quest tracks a target count + an XP reward.
   Progress uses per-day baselines over Life.Counter values.
   ============================================================ */
(function () {
  'use strict';
  var S = window.LifeOSStore;
  var Life = window.LifeOS;

  // ── quest pool ──────────────────────────────────────────────
  // source: counter name read via Life.Counter; 'fav' is special-cased;
  // '__all' tracks how many other quests were claimed today.
  var POOL = [
    { id: 'q-tasks3',   label: 'Complete 3 tasks today',      icon: '✅', target: 3,  xp: 30, source: 'tasksCompleted' },
    { id: 'q-tasks5',   label: 'Complete 5 tasks today',      icon: '🏁', target: 5,  xp: 50, source: 'tasksCompleted' },
    { id: 'q-pomo2',    label: 'Finish 2 focus sessions',     icon: '🍅', target: 2,  xp: 25, source: 'pomodorosCompleted' },
    { id: 'q-pomo4',    label: 'Finish 4 focus sessions',     icon: '⏱️', target: 4,  xp: 45, source: 'pomodorosCompleted' },
    { id: 'q-journal1', label: 'Write a journal entry',       icon: '📓', target: 1,  xp: 20, source: 'journalEntries' },
    { id: 'q-journal3', label: 'Write 3 journal entries',     icon: '✍️', target: 3,  xp: 40, source: 'journalEntries' },
    { id: 'q-note2',    label: 'Create 2 notes',              icon: '📝', target: 2,  xp: 20, source: 'notesCreated' },
    { id: 'q-note4',    label: 'Create 4 notes',              icon: '🗒️', target: 4,  xp: 35, source: 'notesCreated' },
    { id: 'q-event2',   label: 'Add 2 calendar events',       icon: '📅', target: 2,  xp: 20, source: 'eventsAdded' },
    { id: 'q-news3',    label: 'Bookmark 3 news items',       icon: '📰', target: 3,  xp: 25, source: 'newsBookmarked' },
    { id: 'q-fav2',     label: 'Save 2 quotes or facts',      icon: '💡', target: 2,  xp: 20, source: 'fav' }
  ];

  // ── current value of a quest's counter ──────────────────────
  function counterValue(source) {
    if (source === 'fav') {
      var f = S.get('favorites', { quotes: [], facts: [] });
      return (f.quotes || []).length + (f.facts || []).length;
    }
    if (source === '__all') {
      var st = S.get('quests', { dateKey: null, quests: [] });
      return st.quests.filter(function (q) { return q.claimed; }).length;
    }
    return (Life.Counter ? Life.Counter(source) : 0) || 0;
  }

  // ── daily rotation ──────────────────────────────────────────
  function ensureToday() {
    var st = S.get('quests', { dateKey: null, quests: [] });
    var tk = S.todayKey();
    if (st.dateKey !== tk) {
      var pool = POOL.slice();
      var picked = [];
      while (picked.length < 3 && pool.length) {
        var i = Math.floor(Math.random() * pool.length);
        picked.push(pool.splice(i, 1)[0]);
      }
      st.dateKey = tk;
      st.quests = picked.map(function (q) {
        return { id: q.id, label: q.label, icon: q.icon, target: q.target, xp: q.xp,
                 source: q.source, progress: 0, claimed: false };
      });
      // baseline: counter value at the moment of rotation, so progress = value - baseline
      st.baselines = {};
      st.quests.forEach(function (q) { st.baselines[q.id] = counterValue(q.source === '__all' ? '__all' : q.source); });
      // bonus quest: complete all 3
      st.quests.push({ id: 'q-all', label: 'Complete all 3 quests', icon: '🌟', target: 3, xp: 80,
                       source: '__all', progress: 0, claimed: false });
      st.baselines['q-all'] = 0;
      S.set('quests', st);
    }
    if (!st.baselines) st.baselines = {};
    return st;
  }

  // ── progress sync ───────────────────────────────────────────
  function syncProgress() {
    var st = ensureToday();
    st.quests.forEach(function (q) {
      if (q.claimed) { q.progress = q.target; return; }
      var cur = counterValue(q.source);
      var base = st.baselines[q.id];
      if (base == null) base = (q.source === '__all' ? st.quests.filter(function (x) { return x.claimed; }).length : 0);
      q.progress = Math.min(q.target, Math.max(0, cur - base));
    });
    S.set('quests', st);
  }

  // ── XP grant (gamify's checkLevels is internal, so dispatch manually) ──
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

  // ── claim a quest ───────────────────────────────────────────
  function claim(qid) {
    var st = ensureToday();
    syncProgress();
    st = S.get('quests', st);
    var q = st.quests.filter(function (x) { return x.id === qid; })[0];
    if (!q || q.claimed) return;
    if (q.progress < q.target) {
      if (Life.toast) Life.toast('Not yet — ' + q.progress + '/' + q.target, 'warn');
      return;
    }
    q.claimed = true;
    q.progress = q.target;
    S.set('quests', st);
    grantXp(q.xp);
    if (Life.Bump) Life.Bump('questsCompleted');
    if (Life.Badge2 && Life.Badge2.sweep) Life.Badge2.sweep();
    if (Life.Cosmetics && Life.Cosmetics.grantIfDue) Life.Cosmetics.grantIfDue();
    if (Life.toast) Life.toast('Quest complete: ' + q.label + '  +' + q.xp + ' XP', 'ok');
    if (Life.reloadPage) Life.reloadPage();
  }

  // ── page render ────────────────────────────────────────────
  function questsPage(content) {
    var st = ensureToday();
    syncProgress();
    st = S.get('quests', st);

    var head = el('div', 'row');
    head.style.justifyContent = 'space-between';
    head.style.marginBottom = '.7rem';
    var done = st.quests.filter(function (q) { return q.claimed; }).length;
    head.appendChild(chip('Today', 'chip-accent'));
    head.appendChild(chip(done + ' / ' + st.quests.length + ' claimed', done === st.quests.length ? 'chip-ok' : ''));
    content.appendChild(head);

    st.quests.forEach(function (q) {
      var pct = Math.min(100, Math.round((q.progress / q.target) * 100));
      var ready = q.progress >= q.target && !q.claimed;
      var card = el('div', 'card quest-card' + (q.claimed ? ' is-claimed' : ready ? ' is-ready' : ''));
      card.appendChild(cardHead(q.icon + ' ' + q.label,
        chip(q.claimed ? 'Claimed' : ready ? 'Ready!' : q.progress + '/' + q.target, q.claimed ? 'chip-ok' : '')));

      var barWrap = el('div', 'quest-bar');
      var barFill = el('div', 'quest-bar-fill');
      barFill.style.width = pct + '%';
      barWrap.appendChild(barFill);
      card.appendChild(barWrap);

      var row = el('div', 'row');
      row.style.justifyContent = 'space-between';
      var meta = el('span');
      meta.style.fontSize = '0.82rem';
      meta.style.opacity = '0.7';
      meta.textContent = '+' + q.xp + ' XP';
      row.appendChild(meta);
      if (q.claimed) {
        row.appendChild(chip('✓ Done', 'chip-ok'));
      } else if (ready) {
        var b = btn('Claim', 'btn btn-primary btn-sm');
        b.addEventListener('click', function () { claim(q.id); });
        row.appendChild(b);
      } else {
        row.appendChild(chip('In progress', ''));
      }
      card.appendChild(row);
      content.appendChild(card);
    });

    var foot = el('p');
    foot.style.marginTop = '.8rem';
    foot.style.fontSize = '0.82rem';
    foot.style.opacity = '0.6';
    foot.textContent = 'Quests refresh at midnight. Claimed quests grant XP and feed the bonus quest.';
    content.appendChild(foot);
  }

  // ── helpers (match features.js UI primitives) ──────────────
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

  Life.Page.register('quests', {
    subtitle: 'Daily quests — complete them for bonus XP.',
    render: questsPage
  });

  Life.Quests = { ensureToday: ensureToday, syncProgress: syncProgress, claim: claim, POOL: POOL };
})();
