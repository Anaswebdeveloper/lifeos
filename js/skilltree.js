/* ============================================================
   LifeOS — wave-2 Skill Tree (js/skilltree.js)
   Five branches — Productivity, Knowledge, Creativity,
   Consistency, Exploration. Points come from levels; nodes
   are level-gated and each grants a small perk.
   ============================================================ */
(function () {
  'use strict';
  var S = window.LifeOSStore;
  var Life = window.LifeOS;

  var BRANCHES = [
    { id: 'productivity', name: 'Productivity', ico: '⚡', desc: 'Do the work, faster.',
      nodes: [
        { id: 'productivity-1', name: 'Momentum', lvl: 3, perk: '+5 XP on task completion' },
        { id: 'productivity-2', name: 'Flow', lvl: 8, perk: '+10 XP on focus sessions' },
        { id: 'productivity-3', name: 'Sprint', lvl: 15, perk: 'Pomodoro rewards x1.5' },
        { id: 'productivity-4', name: 'Overdrive', lvl: 25, perk: '+15 XP on goals' }
      ] },
    { id: 'knowledge', name: 'Knowledge', ico: '📚', desc: 'Learn something every day.',
      nodes: [
        { id: 'knowledge-1', name: 'Curious', lvl: 2, perk: '+5 XP on journal entries' },
        { id: 'knowledge-2', name: 'Scholar', lvl: 10, perk: 'Trivia rewards +10 XP' },
        { id: 'knowledge-3', name: 'Sage', lvl: 20, perk: '+1 shield per level-up' },
        { id: 'knowledge-4', name: 'Oracle', lvl: 35, perk: 'Mystery rewards are +25% bigger' }
      ] },
    { id: 'creativity', name: 'Creativity', ico: '🎨', desc: 'Make things that are yours.',
      nodes: [
        { id: 'creativity-1', name: 'Spark', lvl: 3, perk: '+5 XP on notes' },
        { id: 'creativity-2', name: 'Craftsman', lvl: 12, perk: 'Cosmetic unlock cost −1 point' },
        { id: 'creativity-3', name: 'Muse', lvl: 22, perk: 'Extra companion care per day' },
        { id: 'creativity-4', name: 'Visionary', lvl: 40, perk: 'Rare cosmetics appear in rewards' }
      ] },
    { id: 'consistency', name: 'Consistency', ico: '🔥', desc: 'Show up, every day.',
      nodes: [
        { id: 'consistency-1', name: 'Steady', lvl: 4, perk: 'Streak milestones −1 day' },
        { id: 'consistency-2', name: 'Relentless', lvl: 12, perk: '+1 shield per 10-day streak' },
        { id: 'consistency-3', name: 'Unbreakable', lvl: 25, perk: 'Streaks survive 2 bad days' },
        { id: 'consistency-4', name: 'Eternal', lvl: 45, perk: 'Daily bonus +20 XP' }
      ] },
    { id: 'exploration', name: 'Exploration', ico: '🧭', desc: 'Go where you have not gone.',
      nodes: [
        { id: 'exploration-1', name: 'Wanderer', lvl: 2, perk: '+5 XP on new pages visited' },
        { id: 'exploration-2', name: 'Cartographer', lvl: 9, perk: 'News and fun rewards +10 XP' },
        { id: 'exploration-3', name: 'Navigator', lvl: 18, perk: 'Quest rewards +10%' },
        { id: 'exploration-4', name: 'Explorer', lvl: 30, perk: 'Secret badges hint their names' }
      ] }
  ];

  var state = S.get('skilltree', { unlocked: {}, points: 0 });
  if (!state.unlocked) state.unlocked = {};
  if (typeof state.points !== 'number') state.points = 0;

  // Points are granted 1:1 with level; keep in sync by diffing.
  function syncPoints() {
    var lvl = Life.Gamify ? Life.Gamify.level() : (S.get('levels', { current: 1 }).current || 1);
    if (lvl > state.points) state.points = lvl; // grant one point per level (never above)
  }

  function canAfford(node) {
    var lvl = Life.Gamify ? Life.Gamify.level() : (S.get('levels', { current: 1 }).current || 1);
    return !state.unlocked[node.id] && lvl >= node.lvl;
  }

  function unlock(node) {
    if (!canAfford(node)) return;
    state.unlocked[node.id] = new Date().toISOString();
    S.set('skilltree', state);
    Life.Bump && Life.Bump('skillNodesUnlocked');
    if (Life.Badge2) Life.Badge2.sweep();
    if (Life.toast) Life.toast('Unlocked ' + node.name + ' — ' + node.perk, 'ok');
    if (Life.reloadPage) Life.reloadPage();
  }

  // ---------- page ----------
  function skilltreePage(content) {
    syncPoints();
    S.set('skilltree', state);

    var top = el('div', 'row st-top');
    top.style.justifyContent = 'space-between';
    top.style.marginBottom = '.8rem';
    var pts = el('span', 'chip chip-accent');
    pts.textContent = 'Level ' + (Life.Gamify ? Life.Gamify.level() : (S.get('levels', { current: 1 }).current || 1)) + ' · 1 point per level';
    top.appendChild(pts);
    content.appendChild(top);

    var grid = el('div', 'st-grid');
    BRANCHES.forEach(function (br) {
      var card = el('div', 'card st-branch');
      var head = cardHead(br.ico + ' ' + br.name, chip(br.desc, ''));
      card.appendChild(head);
      var col = el('div', 'st-nodes');
      br.nodes.forEach(function (n) {
        var un = !!state.unlocked[n.id];
        var avail = canAfford(n);
        var node = el('div', 'st-node' + (un ? ' is-unlocked' : avail ? ' is-available' : ''));
        var ico = el('div', 'st-node-ico');
        ico.textContent = un ? '✅' : br.ico;
        var nm = el('div', 'st-node-name');
        nm.textContent = n.name;
        var meta = el('div', 'st-node-meta');
        meta.textContent = 'Lv ' + n.lvl + ' · ' + n.perk;
        node.appendChild(ico);
        node.appendChild(nm);
        node.appendChild(meta);
        if (avail) {
          var b = btn('Unlock', 'btn btn-sm btn-accent');
          b.addEventListener('click', function () { unlock(n); });
          node.appendChild(b);
        }
        col.appendChild(node);
      });
      card.appendChild(col);
      grid.appendChild(card);
    });
    content.appendChild(grid);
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
    if (right) {
      var r = el('div');
      if (right instanceof Element) r.appendChild(right);
      h.appendChild(r);
    }
    return h;
  }
  function chip(text, cls) {
    var c = el('span', 'chip' + (cls ? ' ' + cls : ''));
    c.textContent = text;
    return c;
  }

  Life.Page.register('skilltree', {
    subtitle: 'Spend level points across five branches to unlock perks.',
    render: skilltreePage
  });

  Life.SkillTree = { BRANCHES: BRANCHES, state: state, syncPoints: syncPoints, unlock: unlock };
})();
