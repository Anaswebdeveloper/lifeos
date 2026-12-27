/* ============================================================
   LifeOS — gamification engine
   XP & leveling, activity streaks, daily rewards center.
   Everything is local: XP is earned by real activity, awards are
   de-duplicated per day / per lifetime so they cannot be farmed,
   and streaks are safe on the user's local calendar date.

   Exposes  window.LifeOS.Gamify
   ============================================================ */
(function () {
  'use strict';

  var S = window.LifeOSStore;
  var LifeOS = window.LifeOS; // skeleton created by storage.js

  // ---------- constants ----------
  var MAX_LEVEL = 200;

  // Base XP per activity. Settings.xpRewards (added later in Settings) can
  // override any of these; the engine falls back to these defaults.
  var XP_DEFAULTS = {
    task: 10, goal: 20, streak: 15, journal: 10, challenge: 25,
    fact: 5, quiz: 15, pomodoro: 10, note: 5, event: 5, dailyBonus: 10
  };

  // freq: 'once'  = one time, ever
  //       'daily' = at most once per local day
  //       'dailyN'= at most N times per local day
  var ACT = {
    task:      { xp: 10, freq: 'daily',  label: 'Task completed' },
    goal:      { xp: 20, freq: 'daily',  label: 'Daily goal reached' },
    streak:    { xp: 15, freq: 'daily',  label: 'Streak extended' },
    journal:   { xp: 10, freq: 'daily3', label: 'Journal entry' },
    challenge: { xp: 25, freq: 'daily',  label: 'Daily challenge' },
    fact:      { xp: 5,  freq: 'daily',  label: 'Fact discovered' },
    quiz:      { xp: 15, freq: 'daily',  label: 'Daily quiz' },
    pomodoro:  { xp: 10, freq: 'daily5', label: 'Focus session' },
    note:      { xp: 5,  freq: 'daily5', label: 'Note created' },
    event:     { xp: 5,  freq: 'daily5', label: 'Event added' }
  };

  // Any of these, on a given local day, keeps the daily streak alive.
  var STREAK_ACTS = ['task', 'goal', 'challenge', 'journal', 'quiz', 'fact', 'pomodoro'];

  var TIER_NAMES = {
    100: 'Grandmaster', 50: 'Legend', 30: 'Master', 20: 'Expert',
    10: 'Achiever', 5: 'Explorer', 1: 'Beginner'
  };

  var STREAK_MILESTONES = [
    { n: 3, badge: 'streak-3', shields: 1 },
    { n: 7, badge: 'streak-7', shields: 1 },
    { n: 14, badge: 'streak-14', shields: 2 },
    { n: 30, badge: 'streak-30', shields: 2 },
    { n: 60, badge: 'streak-60', shields: 3 },
    { n: 100, badge: 'streak-100', shields: 3 },
    { n: 365, badge: 'streak-365', shields: 5 }
  ];

  var TITLES = ['Zen Focus', 'Night Owl', 'Early Riser', 'Deep Diver',
    'Momentum Maker', 'Curious Mind', 'Consistent', 'Relentless',
    'Strategist', 'Visionary'];

  var REWARD_POOL = [
    { type: 'xp', min: 20, max: 60 },
    { type: 'shield', count: 1 },
    { type: 'title' },
    { type: 'xp', min: 10, max: 25 },
    { type: 'shield', count: 1 }
  ];

  var GAMIFY_BADGES = {
    'level-5':    { name: 'Explorer',      desc: 'Reach level 5',    ico: '🧭' },
    'level-10':   { name: 'Achiever',      desc: 'Reach level 10',   ico: '🏅' },
    'level-20':   { name: 'Expert',        desc: 'Reach level 20',   ico: '🎖️' },
    'level-30':   { name: 'Master',        desc: 'Reach level 30',   ico: '🥇' },
    'level-50':   { name: 'Legend',        desc: 'Reach level 50',   ico: '👑' },
    'level-100':  { name: 'Grandmaster',   desc: 'Reach level 100',  ico: '🔱' },
    'streak-3':   { name: 'Getting Started', desc: '3-day activity streak',  ico: '🔥' },
    'streak-7':   { name: 'On a Roll',        desc: '7-day activity streak',  ico: '⚡' },
    'streak-14':  { name: 'Fortnight',        desc: '14-day activity streak', ico: '🌪️' },
    'streak-30':  { name: 'Monthly',          desc: '30-day activity streak', ico: '🗓️' },
    'streak-60':  { name: 'Hardcore',         desc: '60-day activity streak', ico: '💎' },
    'streak-100': { name: 'Centennial',       desc: '100-day activity streak',ico: '🏆' },
    'streak-365': { name: 'Unstoppable',      desc: '365-day activity streak',ico: '🌋' },
    'reward-7':   { name: 'Weekly Commitment', desc: 'Collect a weekly reward',  ico: '🎁' },
    'reward-30':  { name: 'Monthly Commitment',desc: 'Collect a monthly reward', ico: '📦' }
  };

  // ---------- XP curve ----------
  // Cost to advance from level n to n+1. Grows quadratically so the higher
  // tiers get meaningfully harder ("progressively harder").
  function cost(n) { return 50 + 15 * n + 3 * n * n; }

  var LEVEL_XP = [0, 0]; // LEVEL_XP[L] = total XP required to *reach* level L
  (function () {
    for (var L = 2; L <= MAX_LEVEL; L++) LEVEL_XP[L] = LEVEL_XP[L - 1] + cost(L - 1);
  })();

  function levelFromXp(xp) {
    xp = xp || 0;
    var lo = 1, hi = MAX_LEVEL;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (LEVEL_XP[mid] <= xp) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  function tierName(L) {
    if (L >= 100) return 'Grandmaster';
    if (L >= 50) return 'Legend';
    if (L >= 30) return 'Master';
    if (L >= 20) return 'Expert';
    if (L >= 10) return 'Achiever';
    if (L >= 5) return 'Explorer';
    return 'Beginner';
  }

  // ---------- data access ----------
  function getGamify() {
    var g = S.get('gamify', null);
    if (!g || typeof g !== 'object') g = S.defaultGamify();
    if (g.xpTotal == null) g.xpTotal = 0;
    if (!g.claimed) g.claimed = {};
    if (!g.streak) g.streak = { current: 0, longest: 0, lastActiveDay: null };
    if (!g.protection) g.protection = { bank: 0, used: 0 };
    if (!g.activityDays) g.activityDays = {};
    return g;
  }
  function saveGamify(g) { S.set('gamify', g); }

  function getLevels() {
    var l = S.get('levels', null);
    if (!l || typeof l !== 'object') l = { current: 1, history: [], badges: [] };
    if (!Array.isArray(l.history)) l.history = [];
    if (!l.history.length) l.history = [{ level: 1, at: new Date().toISOString() }];
    if (!Array.isArray(l.badges)) l.badges = [];
    if (!Array.isArray(l.titles)) l.titles = [];
    return l;
  }
  function saveLevels(l) { S.set('levels', l); }

  function getRewards() {
    var r = S.get('rewards', null);
    if (!r || typeof r !== 'object') r = { lastClaim: null, history: [] };
    if (!Array.isArray(r.history)) r.history = [];
    if (r.lastWeek == null) r.lastWeek = null;
    if (r.lastMonth == null) r.lastMonth = null;
    return r;
  }
  function saveRewards(r) { S.set('rewards', r); }

  // ---------- date helpers ----------
  function dayKeyOffset(n) { var d = new Date(); d.setDate(d.getDate() - n); return S.todayKey(d); }
  function dayToDate(key) { var p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }

  function isoWeek(date) {
    date = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dayNum = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - dayNum + 3);
    var firstThursday = date.getTime();
    date.setUTCMonth(0, 1);
    if (date.getUTCDay() !== 4) date.setUTCMonth(0, 1 + ((4 - date.getUTCDay() + 7) % 7));
    return 1 + Math.ceil((firstThursday - date.getTime()) / 604800000);
  }
  function monthKey(d) { d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }

  function fmtShort(key) {
    if (!key) return '';
    var p = String(key).split('-');
    if (p.length === 3) return p[2] + '/' + p[1] + '/' + p[0];
    return key;
  }

  function msToMidnight() {
    var now = new Date();
    var next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return next - now;
  }
  function formatMs(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    var parts = [];
    if (h) parts.push(h + 'h');
    if (h || m) parts.push(m + 'm');
    parts.push(s + 's');
    return parts.join(' ');
  }

  // ---------- claim bookkeeping (anti-farming) ----------
  function xpAmount(act) {
    var s = LifeOS.getSettings ? LifeOS.getSettings() : {};
    var ov = s && s.xpRewards;
    var base = ACT[act] ? ACT[act].xp : 0;
    if (ov && ov[act] != null) return Math.max(0, Math.round(ov[act]));
    return base;
  }

  function canEarn(g, act) {
    var def = ACT[act];
    if (!def) return false;
    if (def.freq === 'once') {
      var c = g.claimed[act];
      return !(c && c.lifetime);
    }
    var m = /^daily(\d+)?$/.exec(def.freq);
    var limit = m && m[1] ? parseInt(m[1], 10) : 1;
    var c2 = g.claimed[act];
    var count = (c2 && c2.day === S.todayKey() && !c2.lifetime) ? (c2.count || 0) : 0;
    return count < limit;
  }

  function markClaimed(g, act, freq) {
    var today = S.todayKey();
    if (freq === 'once') { g.claimed[act] = { day: today, count: 1, lifetime: true }; return; }
    var m = /^daily(\d+)?$/.exec(freq);
    var limit = m && m[1] ? parseInt(m[1], 10) : 1;
    var prev = g.claimed[act];
    var count = (prev && prev.day === today && !prev.lifetime) ? (prev.count || 0) : 0;
    g.claimed[act] = { day: today, count: count + 1, limit: limit };
  }

  function trimActivityDays(g) {
    var days = g.activityDays;
    var keys = Object.keys(days);
    if (keys.length > 400) {
      keys.sort();
      for (var i = 0; i < keys.length - 400; i++) delete days[keys[i]];
    }
  }

  // ---------- badges ----------
  function registerBadges() {
    if (!LifeOS.BadgeDefs) LifeOS.BadgeDefs = {};
    Object.keys(GAMIFY_BADGES).forEach(function (id) {
      if (!LifeOS.BadgeDefs[id]) LifeOS.BadgeDefs[id] = GAMIFY_BADGES[id];
    });
  }
  function levelBadge(L) {
    var map = { 5: 'level-5', 10: 'level-10', 20: 'level-20', 30: 'level-30', 50: 'level-50', 100: 'level-100' };
    return map[L] || null;
  }
  function unlockBadge(id, silent) {
    registerBadges();
    if (LifeOS.Award) LifeOS.Award(id, !!silent);
    var levels = getLevels();
    if (levels.badges.indexOf(id) === -1) levels.badges.push(id);
    saveLevels(levels);
  }

  // ---------- titles ----------
  function pickTitle() { return TITLES[Math.floor(Math.random() * TITLES.length)]; }
  function addTitle(t) {
    var l = getLevels();
    if (l.titles.indexOf(t) === -1) l.titles.push(t);
    saveLevels(l);
  }

  // ---------- streak ----------
  function touchStreak(g) {
    var s = g.streak;
    var today = S.todayKey();
    if (s.lastActiveDay === today) return { increased: false, current: s.current || 0, protected: false };

    var yesterday = dayKeyOffset(1);
    var inc, protectedUsed = false;
    if (s.lastActiveDay === yesterday) {
      s.current = (s.current || 0) + 1; inc = true;
    } else if ((g.protection.bank || 0) > 0) {
      // Missed a day, but the user has an earned shield: keep the streak.
      g.protection.bank -= 1;
      g.protection.used = (g.protection.used || 0) + 1;
      s.current = (s.current || 0) + 1; inc = true; protectedUsed = true;
    } else {
      s.current = 1; inc = true;
    }

    if (s.current > (s.longest || 0)) s.longest = s.current;
    s.lastActiveDay = today;
    g.activityDays[today] = true;
    trimActivityDays(g);

    // Streak XP is awarded once when the counter advances on a day.
    if (inc && canEarn(g, 'streak')) {
      g.xpTotal += xpAmount('streak');
      markClaimed(g, 'streak', ACT.streak.freq);
    }

    var milestone = null;
    for (var i = 0; i < STREAK_MILESTONES.length; i++) {
      var M = STREAK_MILESTONES[i];
      if (s.current === M.n) {
        unlockBadge(M.badge, false);
        g.protection.bank = (g.protection.bank || 0) + M.shields;
        milestone = { n: M.n, badge: M.badge, shields: M.shields };
        break;
      }
    }

    saveGamify(g);
    if (protectedUsed && LifeOS.toast) {
      LifeOS.toast('Streak shield used — your ' + s.current + '-day streak stayed alive.', 'info');
    }
    return { increased: inc, current: s.current, protected: protectedUsed, day: today, milestone: milestone };
  }

  // ---------- levels ----------
  function checkLevels(xpTotal) {
    var target = levelFromXp(xpTotal);
    var levels = getLevels();
    var ups = [];
    while (levels.current < target) {
      levels.current += 1;
      levels.history.push({ level: levels.current, at: new Date().toISOString() });
      if (levels.history.length > 500) levels.history = levels.history.slice(-500);
      ups.push({ from: levels.current - 1, to: levels.current, tier: tierName(levels.current) });
      var b = levelBadge(levels.current);
      if (b) unlockBadge(b, true); // level-up fx owns the celebration
    }
    if (ups.length) saveLevels(levels);
    return ups;
  }

  function levelUpFx(lv) {
    if (LifeOS.confetti) LifeOS.confetti(120);
    if (LifeOS.toast) LifeOS.toast('Level up! Reached level ' + lv.to + ' · ' + lv.tier, 'ok');
    document.dispatchEvent(new CustomEvent('lifeos:levelup', { detail: { from: lv.from, to: lv.to } }));
  }

  // ---------- earn XP ----------
  function earn(act, opts) {
    opts = opts || {};
    var g = getGamify();
    var def = ACT[act];
    var earned = 0, skipped = false, streakInfo = null;

    if (!def) return { earned: 0, skipped: true, reason: 'unknown-activity' };

    if (canEarn(g, act)) {
      earned = xpAmount(act);
      g.xpTotal += earned;
      markClaimed(g, act, def.freq);
      if (STREAK_ACTS.indexOf(act) !== -1) streakInfo = touchStreak(g);
    } else {
      skipped = true;
    }

    saveGamify(g);
    var ups = checkLevels(g.xpTotal);
    var result = { earned: earned, skipped: skipped, xp: g.xpTotal, level: levelFromXp(g.xpTotal), streak: streakInfo, levels: ups };

    if (!skipped) document.dispatchEvent(new CustomEvent('lifeos:xp', { detail: result }));

    if (!opts.silent) {
      if (!skipped && LifeOS.toast) LifeOS.toast('+' + earned + ' XP · ' + def.label, 'ok');
      if (streakInfo && streakInfo.increased && !streakInfo.protected && LifeOS.toast) {
        LifeOS.toast('Day ' + streakInfo.current + ' of your activity streak.', 'ok');
      }
      ups.forEach(levelUpFx);
    }
    return result;
  }

  // ---------- daily rewards center ----------
  function canClaimDaily() { return getRewards().lastClaim !== S.todayKey(); }

  function nextClaimInfo() {
    var ms = msToMidnight();
    return { ms: ms, label: 'in ' + formatMs(ms) };
  }

  function claimDaily(opts) {
    opts = opts || {};
    var today = S.todayKey();
    var r = getRewards();
    if (r.lastClaim === today) return { ok: false, reason: 'already-claimed', granted: [] };

    var g = getGamify();
    var granted = [], totalXp = 0, totalShield = 0;

    function addXp(v, label, type) { g.xpTotal += v; totalXp += v; granted.push({ type: type || 'xp', value: v, label: label }); }
    function addShield(v, label) { g.protection.bank = (g.protection.bank || 0) + v; totalShield += v; granted.push({ type: 'shield', value: v, label: label }); }

    // 1. base daily XP bonus
    addXp(Math.max(0, xpAmount('dailyBonus')), 'Daily bonus', 'xp');

    // 2. random reward
    var rw = REWARD_POOL[Math.floor(Math.random() * REWARD_POOL.length)];
    if (rw.type === 'xp') addXp(rw.min + Math.floor(Math.random() * (rw.max - rw.min + 1)), 'Reward', 'xp');
    else if (rw.type === 'shield') addShield(rw.count, 'Streak shield');
    else { var t = pickTitle(); addTitle(t); granted.push({ type: 'title', value: t, label: 'Title unlocked' }); }

    // 3. mystery reward
    if (Math.random() < 0.5) addXp(15 + Math.floor(Math.random() * 26), 'Mystery reward', 'xp');
    else addShield(1, 'Mystery shield');

    // 4. weekly reward (once per ISO week)
    var week = String(isoWeek(new Date()));
    if (r.lastWeek !== week) {
      r.lastWeek = week;
      addXp(30, 'Weekly reward', 'weekly');
      addShield(1, 'Weekly shield');
      unlockBadge('reward-7', true);
    }

    // 5. monthly reward (once per calendar month)
    var mk = monthKey(new Date());
    if (r.lastMonth !== mk) {
      r.lastMonth = mk;
      addXp(100, 'Monthly reward', 'monthly');
      addShield(2, 'Monthly shields');
      var mt = pickTitle(); addTitle(mt); granted.push({ type: 'title', value: mt, label: 'Monthly title' });
      unlockBadge('reward-30', true);
    }

    saveGamify(g);
    r.lastClaim = today;
    r.history.push({ date: today, week: week, month: mk, xp: totalXp, shield: totalShield });
    if (r.history.length > 200) r.history = r.history.slice(-200);
    saveRewards(r);

    var ups = checkLevels(g.xpTotal);
    ups.forEach(function (lv) { levelUpFx(lv); });

    if (!opts.silent) {
      if (LifeOS.confetti) LifeOS.confetti(80);
      document.dispatchEvent(new CustomEvent('lifeos:reward', { detail: granted }));
      if (LifeOS.toast) {
        var msg = 'Reward claimed: +' + totalXp + ' XP' + (totalShield ? ' · +' + totalShield + ' shield' : '');
        LifeOS.toast(msg, 'ok');
      }
    }
    return { ok: true, granted: granted, xp: totalXp, shield: totalShield, levels: ups };
  }

  function addShield(n) {
    var g = getGamify();
    g.protection.bank = (g.protection.bank || 0) + (n | 0);
    saveGamify(g);
    return g.protection.bank;
  }

  // ---------- queries ----------
  function status() {
    var g = getGamify();
    var lvl = levelFromXp(g.xpTotal);
    var into, span, progress;
    if (lvl >= MAX_LEVEL) { into = 0; span = 0; progress = 1; }
    else {
      into = g.xpTotal - LEVEL_XP[lvl];
      span = LEVEL_XP[lvl + 1] - LEVEL_XP[lvl];
      progress = span > 0 ? Math.max(0, Math.min(1, into / span)) : 1;
    }
    var nextMilestone = null;
    for (var i = 0; i < STREAK_MILESTONES.length; i++) {
      if (STREAK_MILESTONES[i].n > g.streak.current) { nextMilestone = STREAK_MILESTONES[i].n; break; }
    }
    return {
      xp: g.xpTotal, level: lvl, tier: tierName(lvl),
      xpIntoLevel: into, xpForNext: span, progress: progress, nextLevel: lvl + 1,
      streak: { current: g.streak.current, longest: g.streak.longest, lastActiveDay: g.streak.lastActiveDay },
      protection: { bank: g.protection.bank, used: g.protection.used },
      nextMilestone: nextMilestone,
      canClaim: canClaimDaily(),
      titles: getLevels().titles
    };
  }

  function recentDays(n) {
    n = n || 42;
    var days = getGamify().activityDays || {};
    var out = [];
    for (var i = n - 1; i >= 0; i--) {
      var key = dayKeyOffset(i);
      out.push({ key: key, active: !!days[key], date: dayToDate(key) });
    }
    return out;
  }

  // ---------- renderers (used by the dashboard) ----------
  function countUp(el, from, to, ms) {
    if (from === to) { el.textContent = to; return; }
    var t0 = performance.now();
    (function step(now) {
      var p = Math.min(1, (now - t0) / (ms || 600));
      el.textContent = Math.round(from + (to - from) * p);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  function renderLevelCard(el) {
    var st = status();
    el.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'gamify-level';
    wrap.innerHTML =
      '<div class="level-head">' +
        '<div class="level-main">' +
          '<span class="level-tier"></span>' +
          '<span class="level-num"></span>' +
        '</div>' +
        '<div class="level-xp"></div>' +
      '</div>' +
      '<div class="xp-bar"><span style="width:0%"></span></div>' +
      '<div class="xp-meta"><span class="xp-to-next"></span><span class="level-next"></span></div>';
    el.appendChild(wrap);

    var bar = wrap.querySelector('.xp-bar > span');
    function refresh() {
      var s = status();
      wrap.querySelector('.level-tier').textContent = s.tier;
      wrap.querySelector('.level-num').textContent = 'Level ' + s.level;
      wrap.querySelector('.level-xp').textContent = s.xp.toLocaleString() + ' XP';
      bar.style.width = (s.progress * 100).toFixed(1) + '%';
      wrap.querySelector('.xp-to-next').textContent = s.xpForNext > 0
        ? s.xpForNext.toLocaleString() + ' XP to level ' + s.nextLevel
        : 'Max level reached';
      wrap.querySelector('.level-next').textContent = s.level + ' / ' + MAX_LEVEL;
    }
    refresh();
    requestAnimationFrame(function () { bar.style.width = (st.progress * 100).toFixed(1) + '%'; });

    if (!el.dataset.xpBound) {
      el.dataset.xpBound = '1';
      document.addEventListener('lifeos:xp', refresh);
      document.addEventListener('lifeos:levelup', refresh);
    }
  }

  function renderStreakCard(el) {
    var st = status();
    el.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'gamify-streak';
    var cal = recentDays(42);
    var squares = cal.map(function (d) {
      return '<span class="streak-day' + (d.active ? ' on' : '') + '" title="' + d.key + '"></span>';
    }).join('');
    var milestone = st.nextMilestone
      ? ('Next milestone · ' + st.nextMilestone + ' days')
      : 'All milestones reached';
    wrap.innerHTML =
      '<div class="streak-top">' +
        '<div class="streak-counter"><span class="streak-num">0</span><span class="streak-unit">day streak</span></div>' +
        '<div class="streak-sub">Longest · ' + st.streak.longest + ' days</div>' +
      '</div>' +
      '<div class="streak-shields">🛡️ ' + st.protection.bank + ' shield' + (st.protection.bank === 1 ? '' : 's') + ' ready</div>' +
      '<div class="streak-cal">' + squares + '</div>' +
      '<div class="streak-mile">' + milestone + '</div>';
    el.appendChild(wrap);

    var num = wrap.querySelector('.streak-num');
    countUp(num, 0, st.streak.current, 700);

    if (!el.dataset.streakBound) {
      el.dataset.streakBound = '1';
      document.addEventListener('lifeos:xp', function () {
        var s = status();
        num.textContent = s.streak.current;
        wrap.querySelector('.streak-sub').textContent = 'Longest · ' + s.streak.longest + ' days';
        wrap.querySelector('.streak-shields').textContent = '🛡️ ' + s.protection.bank + ' shield' + (s.protection.bank === 1 ? '' : 's') + ' ready';
      });
    }
  }

  var tickerStarted = false;
  function startTicker() {
    if (tickerStarted) return;
    tickerStarted = true;
    setInterval(function () {
      var els = document.querySelectorAll('[data-reward-countdown]');
      if (!els.length) return;
      var label = nextClaimInfo().label;
      Array.prototype.forEach.call(els, function (e) { e.textContent = label; });
    }, 1000);
  }

  function rewardLine(item) {
    if (item.type === 'xp' || item.type === 'weekly' || item.type === 'monthly') {
      return (item.label ? item.label + ' · ' : '') + '+' + item.value + ' XP';
    }
    if (item.type === 'shield') return (item.label ? item.label + ' · ' : '') + '+' + item.value + ' shield';
    if (item.type === 'title') return 'Title · ' + item.value;
    return item.label || item.type;
  }

  function renderRewardsCard(el) {
    var st = status();
    var r = getRewards();
    el.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'gamify-reward';

    if (st.canClaim) {
      var hint = document.createElement('div');
      hint.className = 'reward-hint';
      hint.textContent = 'Your daily reward is ready. Claim it to earn XP, a bonus, and sometimes a streak shield.';
      wrap.appendChild(hint);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary';
      btn.textContent = "Claim today's reward";
      btn.addEventListener('click', function () {
        var res = claimDaily();
        if (res.ok) revealReward(wrap, res.granted);
        else if (LifeOS.toast) LifeOS.toast('Already claimed today.', 'info');
      });
      wrap.appendChild(btn);
    } else {
      var claimed = document.createElement('div');
      claimed.className = 'reward-wait';
      claimed.innerHTML = 'Claimed · next <span data-reward-countdown>' + nextClaimInfo().label + '</span>';
      wrap.appendChild(claimed);
    }

    // recent history
    if (r.history.length) {
      var h = document.createElement('div');
      h.className = 'reward-history';
      var head = document.createElement('div');
      head.className = 'reward-history-head';
      head.textContent = 'Recent rewards';
      h.appendChild(head);
      var list = document.createElement('ul');
      list.className = 'reward-history-list';
      r.history.slice(-5).reverse().forEach(function (row) {
        var li = document.createElement('li');
        li.textContent = (row.xp ? '+' + row.xp + ' XP' : '') + (row.shield ? ' · +' + row.shield + ' shield' : '');
        var when = document.createElement('span');
        when.className = 'muted small';
        when.textContent = ' · ' + fmtShort(row.date);
        li.appendChild(when);
        list.appendChild(li);
      });
      h.appendChild(list);
      wrap.appendChild(h);
    }

    el.appendChild(wrap);
    startTicker();
  }

  function revealReward(wrap, granted) {
    // Animated reveal: swap the claim button for the revealed rewards.
    var btn = wrap.querySelector('.btn');
    if (btn) btn.remove();
    var hint = wrap.querySelector('.reward-hint');
    if (hint) hint.remove();
    var box = document.createElement('div');
    box.className = 'reward-reveal';
    var head = document.createElement('div');
    head.className = 'reward-reveal-head';
    head.textContent = 'You earned';
    box.appendChild(head);
    var ul = document.createElement('ul');
    ul.className = 'reward-reveal-list';
    granted.forEach(function (g) {
      var li = document.createElement('li');
      li.className = 'reward-item reward-' + g.type;
      li.textContent = rewardLine(g);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    wrap.appendChild(box);
    // reveal items one by one
    Array.prototype.forEach.call(ul.children, function (li, i) {
      li.style.animationDelay = (i * 90) + 'ms';
    });
    var re = document.createElement('button');
    re.type = 'button';
    re.className = 'btn btn-ghost btn-sm';
    re.textContent = 'Claimed · back in';
    var span = document.createElement('span');
    span.setAttribute('data-reward-countdown', '');
    span.textContent = nextClaimInfo().label;
    re.appendChild(document.createTextNode(' '));
    re.appendChild(span);
    wrap.appendChild(re);
  }

  // ---------- public API ----------
  window.LifeOS.Gamify = {
    earn: earn,
    status: status,
    level: function () { return levelFromXp(getGamify().xpTotal); },
    tier: function () { return tierName(levelFromXp(getGamify().xpTotal)); },
    xpTotal: function () { return getGamify().xpTotal; },
    streak: function () { return getGamify().streak; },
    protection: function () { return getGamify().protection; },
    titles: function () { return getLevels().titles; },
    canClaimDaily: canClaimDaily,
    claimDaily: claimDaily,
    nextClaimInfo: nextClaimInfo,
    addShield: addShield,
    rewardsHistory: function () { return getRewards().history; },
    levelHistory: function () { return getLevels().history; },
    levelBadges: function () { return getLevels().badges; },
    recentDays: recentDays,
    registerBadges: registerBadges,
    renderLevelCard: renderLevelCard,
    renderStreakCard: renderStreakCard,
    renderRewardsCard: renderRewardsCard,
    ACT: ACT,
    XP_DEFAULTS: XP_DEFAULTS,
    TIER_NAMES: TIER_NAMES,
    STREAK_MILESTONES: STREAK_MILESTONES,
    GAMIFY_BADGES: GAMIFY_BADGES
  };

  // Merge gamification badges into the shared registry once every script
  // (including app.js) has run, and re-run defensively on first badge use.
  window.addEventListener('load', registerBadges);
})();
