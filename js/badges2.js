/* ============================================================
   LifeOS — wave-2 achievement expansion (js/badges2.js)
   Programmatic badge families + secret badges, auto-unlock engine.
   Registers a `LifeOS.Badge2` namespace; merges defs into
   LifeOS.BadgeDefs on demand (same pattern as gamify.js).
   ============================================================ */
(function () {
  'use strict';
  var S = window.LifeOSStore;
  var Life = window.LifeOS;

  var DEFS = {};

  function def(id, name, desc, ico, secret, cond) {
    DEFS[id] = { id: id, name: name, desc: desc, ico: ico, secret: !!secret, cond: cond };
  }
  function eachFamily(prefix, counter, thresholds, names, icon) {
    thresholds.forEach(function (n, i) {
      def(prefix + '-' + n, names[i] || (names[0] + ' ' + n),
        counter === 'tasksCompleted' ? 'Completed ' + n + ' tasks' :
        counter === 'journalEntries' ? 'Wrote ' + n + ' journal entries' :
        counter === 'pomodorosCompleted' ? 'Finished ' + n + ' focus sessions' :
        counter === 'eventsAdded' ? 'Added ' + n + ' calendar events' :
        'Reached ' + n, icon[i] || icon,
        false,
        function () { return Life.Counter(counter) >= n; });
    });
  }

  // ---------- counter-based families (programmatic, hundreds of slots) ----------
  eachFamily('task', 'tasksCompleted', [2, 5, 10, 15, 20, 50, 75, 150, 250, 500, 750, 1000],
    ['Getting Serious', 'Batch Thinker', 'Momentum', 'Halfway There', 'Double Duty',
     'Task Tycoon', 'Industrious', 'Workhorse', 'Marathoner', 'Thousand Club',
     'Task Legend', 'Immortal Machine'], ['📋', '🧩', '🚀', '⛰️', '🎖️', '💼', '🏗️', '🐎', '🏃', '👑', '🌌', '🕋']);
  eachFamily('journal', 'journalEntries', [2, 5, 10, 15, 20, 50, 100],
    ['Regular Reader', 'Page Turner', 'Chronicler', 'Biographer', 'Word Weaver',
     'Living Archive', 'Ten Hundred Words of Self'], ['✏️', '📖', '📜', '🪶', '🌊', '📚', '🏛️']);
  eachFamily('pomodoro', 'pomodorosCompleted', [2, 5, 10, 15, 30, 50, 75, 100],
    ['In the Zone', 'Flow State', 'Focus Farmer', 'Unstoppable', 'Deep Worker',
     'Mindful Master', 'Stillness', 'One Hundred Quiet Minds'], ['🌊', '⚡', '🌾', '🛡️', '🧘', '🧘‍♂️', '❄️', '🏯']);
  eachFamily('event', 'eventsAdded', [2, 5, 10, 20, 50],
    ['Double Booked', 'Full Week', 'Master Schedule', 'Time Architect', 'Century Calendar'],
    ['📆', '🗓️', '🧮', '🏰', '🗂️']);
  eachFamily('note', 'notesCreated', [2, 5, 10, 20, 50],
    ['Second Thought', 'Idea Collector', 'Memory Bank', 'Archive Keeper', 'Vault of Thoughts'],
    ['💭', '🗃️', '🏦', '📁', '🔐']);
  eachFamily('news', 'newsBookmarked', [2, 5, 10, 25],
    ['Bookmarking', 'Headline Hunter', 'Reader', 'Press Follower'], ['📰', '🔖', '📖', '🗞️']);
  [2, 5, 10, 25].forEach(function (n) {
    def('fav-' + n, ['Curation', 'Tastemaker', 'Collector', 'Grand Curator'][Math.floor(n / 5)] || 'Collector',
      'Saved ' + n + ' favorites', ['💎', '🎨', '🗝️', '🏆'][Math.floor(n / 5)] || '💎', false,
      function () {
        var f = S.get('favorites', { quotes: [], facts: [] });
        return (f.quotes.length + f.facts.length) >= n;
      });
  });

  // more granular task thresholds to push the collection past 100 badges
  eachFamily('task', 'tasksCompleted', [3, 7, 12, 40, 125, 200, 400, 800],
    ['Steady Pace', 'One-Week Work', 'Lucky Twelve', 'Forty Strong', 'Quarter Club',
     'Two Hundred', 'Heavy Hitter', 'Eight Hundred'], ['🥾', '📅', '🍀', '💪', '🏅', '🧗', '🏋️', '🚀']);

  // ---------- xp-based family ----------
  [500, 1000, 2500, 5000, 10000, 20000, 50000].forEach(function (xp) {
    def('xp-' + xp, xp >= 10000 ? 'XP Titan' : 'XP ' + xp,
      'Earned ' + xp + ' total XP', '✨', false,
      function () { return Life.Gamify ? Life.Gamify.xpTotal() >= xp : (S.get('gamify') || { xpTotal: 0 }).xpTotal >= xp; });
  });

  // ---------- level-based family ----------
  [10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200].forEach(function (lv) {
    def('level-' + lv, 'Level ' + lv, 'Reached level ' + lv, '🔶', false,
      function () { return Life.Gamify ? Life.Gamify.level() >= lv : S.get('levels', { current: 1 }).current >= lv; });
  });

  // ---------- streak-based family ----------
  [7, 14, 21, 30, 45, 60, 90, 120, 180, 250, 365].forEach(function (n) {
    def('streak-' + n, n + '-Day Streak', 'Kept activity alive for ' + n + ' days', n >= 100 ? '🐉' : '🔥', false,
      function () {
        var g = S.get('gamify', null);
        return g && g.streak && (g.streak.current >= n || g.streak.longest >= n);
      });
  });

  // ---------- quest / wave-2 families ----------
  eachFamily('quest', 'questsCompleted', [1, 5, 10, 25, 50, 100],
    ['Quest Giver', 'Seeker', 'Pathfinder', 'Trailblazer', 'Veteran Quester', 'Legendary Hero'],
    ['🧭', '⚔️', '🗺️', '🚩', '🛡️', '⚜️']);
  eachFamily('skill', 'skillNodesUnlocked', [1, 5, 10, 20, 40],
    ['First Branch', 'Gardener', 'Arborist', 'Forester', 'Sylvan Architect'],
    ['🌿', '🌵', '🌲', '🌳', '🏞️']);
  eachFamily('companion', 'companionCare', [1, 10, 50],
    ['First Care', 'Devoted Keeper', 'Guardian'], ['🥣', '💗', '🏅']);
  eachFamily('reward', 'rewardsClaimed', [1, 10, 25],
    ['Gift Grabber', 'Treasure Trove', 'Hoarder'], ['🎁', '🧰', '🐖']);

  // ---------- secret badges (hidden until unlocked) ----------
  def('secret-nightowl', 'Night Owl', 'Completed a task after midnight', '🦉', true,
    function () {
      var t = S.get('tasks', []);
      return t.some(function (x) {
        var done = x.completedAt ? new Date(x.completedAt) : null;
        return done && (done.getHours() === 0);
      });
    });
  def('secret-rainbow', 'Rainbow Thinker', 'Created notes in five different colors or tags', '🌈', true,
    function () {
      var notes = S.get('notes', []);
      var tags = {};
      notes.forEach(function (n) { if (n.tag) tags[n.tag] = true; });
      return Object.keys(tags).length >= 5;
    });
  def('secret-golden', 'Golden Hour', 'Claimed a daily reward on your 30th in a row', '🌅', true,
    function () {
      var g = S.get('gamify', null);
      return g && g.streak && g.streak.current >= 30;
    });
  def('secret-longshot', 'Long Shot', 'Answered 100 trivia questions', '🎯', true,
    function () { return (S.get('triviaQs', []) || []).length >= 100; });
  def('secret-dreamer', 'Dream Weaver', 'Listed 20 items on your bucket list', '💫', true,
    function () { return (S.get('bucket_list', []) || []).length >= 20; });
  def('secret-zen', 'Zen Master', 'Finished 100 focus sessions in total', '🧘', true,
    function () { return Life.Counter('pomodorosCompleted') >= 100; });
  def('secret-bookworm', 'Bookworm', 'Saved 50 news bookmarks', '📕', true,
    function () {
      var nb = S.get('newsBookmarks', { bookmarks: [] });
      return (nb.bookmarks || []).length >= 50;
    });
  def('secret-architect', 'Architect of Self', 'Spent all five skill branches at least once', '🏛️', true,
    function () {
      var st = S.get('skilltree', { unlocked: {} }).unlocked;
      var branches = {};
      Object.keys(st).forEach(function (id) {
        var b = id.split('-')[0];
        branches[b] = true;
      });
      return ['productivity', 'knowledge', 'creativity', 'consistency', 'exploration']
        .every(function (b) { return branches[b]; });
    });

  // ---------- merge into the global BadgeDefs ----------
  function register() {
    Object.keys(DEFS).forEach(function (id) {
      if (!Life.BadgeDefs[id]) {
        var d = DEFS[id];
        Life.BadgeDefs[id] = { name: d.name, desc: d.desc, ico: d.ico };
      }
    });
  }

  // ---------- auto-unlock engine ----------
  var CHECKS = Object.keys(DEFS).map(function (id) {
    var d = DEFS[id];
    return { id: id, cond: d.cond, secret: d.secret };
  });

  function sweep() {
    var unlocked = S.get('achievements', { unlocked: {} }).unlocked;
    CHECKS.forEach(function (c) {
      if (unlocked[c.id]) return;
      var ok = false;
      try { ok = c.cond(); } catch (e) { ok = false; }
      if (ok) Life.Award(c.id); // Award handles silent + refresh
    });
  }

  // run the sweep on load and periodically while the page is open
  register();
  sweep();
  var tick = 0;
  setInterval(function () {
    tick++;
    if (tick % 6 === 0) sweep(); // ~ every 30s
  }, 5000);

  Life.Badge2 = {
    DEFS: DEFS,
    register: register,
    sweep: sweep,
    isSecret: function (id) { return !!(DEFS[id] && DEFS[id].secret); }
  };
})();
