/* LifeOS — Features
   Fun Zone, Achievements and Favorites pages.
   Modules load in order; storage.js exposes S (LifeOSStore), data.js D,
   app.js Life (LifeOS), gamify.js Life.Gamify. */
(function () {
  'use strict';
  var S = window.LifeOSStore;
  var Life = window.LifeOS;
  var D = window.LifeOSData;

  function todayKey() { return S.todayKey(); }
  function el(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }
  function btn(label, cls, id) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls || 'btn btn-ghost';
    b.textContent = label;
    if (id) b.id = id;
    return b;
  }
  function cardHead(title, right) {
    var h = el('div', 'card-head');
    var t = el('h3');
    t.textContent = title;
    h.appendChild(t);
    if (right) {
      var r = el('div');
      if (typeof right === 'string') { var sp = el('span'); sp.textContent = right; r.appendChild(sp); }
      else if (right instanceof Element) r.appendChild(right);
      if (r.childNodes.length) h.appendChild(r);
    }
    return h;
  }
  function chip(text, extra) {
    var c = el('span', 'chip' + (extra ? ' ' + extra : ''));
    c.textContent = text;
    return c;
  }
  function emptyBox(ico, heading, sub) {
    var e = el('div', 'empty');
    e.innerHTML = '<div class="empty-ico">' + ico + '</div><h4>' + heading + '</h4><p>' + sub + '</p>';
    return e;
  }
  function xp(act) {
    if (Life.Gamify && Life.Gamify.earn) Life.Gamify.earn(act);
  }
  function ri(n) { return Math.floor(Math.random() * n); }
  function pick(arr) { return arr[ri(arr.length)]; }
  function shuffle(a) {
    var r = a.slice(), i, j, t;
    for (i = r.length - 1; i > 0; i--) {
      j = ri(i + 1);
      t = r[i]; r[i] = r[j]; r[j] = t;
    }
    return r;
  }

  /* Stable one-pick-per-day (mirrors widgets.js daily() shape). */
  function daily() {
    var d = S.get('daily', {});
    if (d.dateKey !== S.todayKey()) {
      d = { dateKey: S.todayKey() };
      S.set('daily', d);
    }
    return d;
  }

  /* ================= FUN ZONE ================= */

  function funCard(title, sub, body, headRight) {
    var c = el('section', 'fun-card card');
    c.appendChild(cardHead(title, headRight || sub));
    if (body) c.appendChild(body);
    return c;
  }
  function bigOut(id, text) {
    var o = el('div', 'big-out');
    o.id = id;
    if (text != null) o.textContent = text;
    return o;
  }
  function textOut(id, text) {
    var o = el('div', 'big-out text-out');
    o.id = id;
    if (text != null) o.textContent = text;
    return o;
  }

  function randomNumberCard() {
    var out = bigOut('rn-out');
    var b = btn('Pick a number', 'btn btn-primary');
    b.addEventListener('click', function () {
      var lo = 1, hi = 100;
      var a = document.getElementById('rn-lo'), c = document.getElementById('rn-hi');
      if (a && c) {
        var x = parseInt(a.value, 10), y = parseInt(c.value, 10);
        if (x > 0) lo = x;
        if (y > x) hi = y;
      }
      out.textContent = lo + ri(hi - lo + 1);
    });
    var range = el('div', 'row');
    range.style.marginBottom = '.8rem';
    var a1 = el('input'); a1.type = 'number'; a1.min = '1'; a1.value = '1'; a1.id = 'rn-lo'; a1.placeholder = 'From';
    var a2 = el('input'); a2.type = 'number'; a2.min = '2'; a2.value = '100'; a2.id = 'rn-hi'; a2.placeholder = 'To';
    range.appendChild(a1); range.appendChild(a2);
    var body = el('div');
    body.appendChild(range);
    body.appendChild(out);
    body.appendChild(b);
    return funCard('Random number', 'Pick a range, then roll.', body);
  }

  function decisionCard() {
    var out = textOut('dm-out', 'The wheel is loaded — make a choice below.');
    var b = btn('Decide for me', 'btn btn-primary');
    b.addEventListener('click', function () {
      out.textContent = pick(D.decisions);
    });
    var body = el('div');
    body.appendChild(out);
    body.appendChild(b);
    return funCard('Decision maker', 'Stuck? Let it choose.', body);
  }

  function wyrCard() {
    var pair = el('div', 'quiz-opts');
    var pairOut = textOut('wyr-out', 'Pick one — no wrong answers.');
    var nextBtn = btn('New choice', 'btn btn-ghost');
    nextBtn.addEventListener('click', function () {
      loadPair(nextBtn);
      pairOut.textContent = 'Pick one — no wrong answers.';
    });
    function loadPair(refBtn) {
      pair.innerHTML = '';
      var parts = pick(D.wouldRather).split(', or ');
      parts.forEach(function (txt, i) {
        var o = el('button', 'quiz-opt');
        o.type = 'button';
        o.textContent = txt;
        o.addEventListener('click', function () {
          o.classList.add(i === 0 ? 'correct' : 'wrong');
          Array.prototype.forEach.call(pair.children, function (c) { c.disabled = true; });
          pairOut.textContent = 'You chose: ' + txt;
          if (refBtn) refBtn.disabled = false;
        });
        pair.appendChild(o);
      });
    }
    loadPair(nextBtn);
    nextBtn.disabled = true;
    var body = el('div');
    body.appendChild(pairOut);
    body.appendChild(pair);
    var row = el('div', 'row');
    row.appendChild(nextBtn);
    body.appendChild(row);
    return funCard('Would you rather', 'Two paths, one pick.', body);
  }

  function factCard() {
    var cats = Object.keys(D.facts);
    var out = textOut('frf-out');
    var catChip = chip('All', 'chip-accent');
    var discoverBtn = btn('Discover', 'btn btn-primary');
    var saveBtn = btn('Save', 'btn btn-ghost');

    function show(cat) {
      var c = cat || cats[ri(cats.length)];
      var text = pick(D.facts[c]);
      out.textContent = text;
      catChip.textContent = c;
      discoverBtn.textContent = 'Another ' + c.toLowerCase();
    }
    discoverBtn.addEventListener('click', function () {
      show(catChip.textContent !== 'All' ? catChip.textContent : null);
      xp('fact');
    });
    saveBtn.addEventListener('click', function () {
      var text = out.textContent;
      if (!text) return;
      var fav = S.get('favorites', { quotes: [], facts: [] });
      if (fav.facts.some(function (x) { return x.text === text; })) {
        Life.toast('Already in favorites.', 'bad');
        return;
      }
      fav.facts.unshift({ text: text, cat: catChip.textContent !== 'All' ? catChip.textContent : 'General', savedAt: new Date().toISOString() });
      S.set('favorites', fav);
      Life.Award('fav-1');
      Life.toast('Fact saved to favorites.', 'ok');
      if (Life.achievementsRefresh) Life.achievementsRefresh();
    });
    var catRow = el('div', 'row');
    catRow.appendChild(catChip);
    var actions = el('div', 'row');
    actions.appendChild(discoverBtn);
    actions.appendChild(saveBtn);
    var body = el('div');
    body.appendChild(catRow);
    body.appendChild(out);
    body.appendChild(actions);
    show(cats[ri(cats.length)]);
    out.textContent = pick(D.facts[catChip.textContent]);
    discoverBtn.textContent = 'Another ' + catChip.textContent.toLowerCase();
    return funCard('Random facts', 'One tap, one fact.', body);
  }

  function triviaCard() {
    var out = textOut('tv-out');
    var status = el('div', 'quiz-status');
    status.style.fontSize = 'var(--fs-sm)';
    status.style.color = 'var(--text-3, #888)';
    status.style.marginTop = '.4rem';

    function pickQ(d) {
      var used = S.get('triviaQs', []);
      var open = D.trivia.map(function (_, i) { return i; }).filter(function (i) { return used.indexOf(i) === -1; });
      var pool = open.length ? open : D.trivia.map(function (_, i) { return i; });
      var i = pool[ri(pool.length)];
      if (open.length) { used.push(i); S.set('triviaQs', used.slice(-12)); }
      d.triviaQ = i;
      return D.trivia[i];
    }
    function render() {
      var d = daily();
      if (d.triviaDone === todayKey()) {
        out.textContent = 'Quiz complete today — see you tomorrow.';
        status.textContent = 'XP for the daily quiz is earned once a day.';
        optBox.innerHTML = '';
        return;
      }
      var q = pickQ(d);
      S.set('daily', d);
      out.textContent = q.q;
      status.textContent = 'Question of the day';
      optBox.innerHTML = '';
      q.o.forEach(function (opt, i) {
        var b = el('button', 'quiz-opt');
        b.type = 'button';
        b.textContent = opt;
        b.addEventListener('click', function () {
          var ok = i === q.a;
          b.classList.add(ok ? 'correct' : 'wrong');
          if (!ok) {
            var right = optBox.children[q.a];
            if (right) right.classList.add('correct');
          }
          Array.prototype.forEach.call(optBox.children, function (c) { c.disabled = true; });
          status.textContent = ok ? 'Correct!' : 'Not quite — “' + q.o[q.a] + '.”';
          if (ok) {
            xp('quiz');
            Life.Award('quiz-1');
            d.triviaDone = todayKey();
            S.set('daily', d);
            Life.reloadPage();
          }
        });
        optBox.appendChild(b);
      });
    }
    var optBox = el('div', 'quiz-opts');
    var body = el('div');
    body.appendChild(out);
    body.appendChild(optBox);
    body.appendChild(status);
    render();
    return funCard('Daily trivia', 'One question a day, answered right = XP.', body);
  }

  function personalityCard() {
    var out = textOut('pq-out', 'Answer four questions to find your type.');
    var progress = el('span', 'chip');
    progress.textContent = '0/4';
    var idx = 0, answers = [];
    var optBox = el('div', 'quiz-opts');

    function render() {
      optBox.innerHTML = '';
      if (idx < D.personalityQ.length) {
        progress.textContent = (idx + 1) + '/' + D.personalityQ.length;
        out.textContent = D.personalityQ[idx].q;
        D.personalityQ[idx].o.forEach(function (o, i) {
          var b = el('button', 'quiz-opt');
          b.type = 'button';
          b.textContent = o;
          b.addEventListener('click', function () {
            answers.push(i);
            idx++;
            render();
          });
          optBox.appendChild(b);
        });
      } else {
        var tally = [0, 0, 0, 0];
        answers.forEach(function (a) { tally[a]++; });
        var best = 0;
        tally.forEach(function (n, i) { if (n > tally[best]) best = i; });
        var r = D.personalityR[best];
        out.textContent = r.n + ' — ' + r.d;
        progress.textContent = 'Done';
      }
    }
    var restart = btn('Start over', 'btn btn-ghost');
    restart.addEventListener('click', function () {
      idx = 0; answers = [];
      progress.textContent = '0/4';
      render();
    });
    var headRow = el('div');
    headRow.appendChild(progress);
    var body = el('div');
    body.appendChild(out);
    body.appendChild(optBox);
    body.appendChild(restart);
    return funCard('Personality quiz', 'Four questions, one type.', body, headRow);
  }

  function wheelCard() {
    var opts = shuffle(['Coffee walk', 'Call a friend', 'Read 20 pages', 'Meditate', 'Dance break', 'Stretch', 'Write 3 lines', 'Make a plan']).slice(0, 8);
    var n = opts.length, seg = 360 / n;
    var colors = [];
    for (var i = 0; i < n; i++) colors.push('hsl(' + Math.round(i * 360 / n + 18) + ' 62% 55%)');
    var wheel = el('div', 'wheel');
    wheel.id = 'wheel-spin';
    wheel.style.background = 'conic-gradient(' + colors.join(',') + ')';
    var labels = el('div', 'wheel-labels');
    labels.style.position = 'absolute';
    labels.style.inset = '0';
    labels.style.pointerEvents = 'none';
    labels.style.zIndex = '3';
    opts.forEach(function (txt, i) {
      var s = el('span');
      s.style.position = 'absolute';
      s.style.left = '50%';
      s.style.top = '50%';
      s.style.transform = 'translate(-50%, -50%) rotate(' + (i * seg + seg / 2) + 'deg) translate(58px)';
      s.style.fontSize = '9.5px';
      s.style.fontWeight = '700';
      s.style.color = '#fff';
      s.style.textShadow = '0 1px 2px rgba(0,0,0,.55)';
      s.style.whiteSpace = 'nowrap';
      s.textContent = txt;
      labels.appendChild(s);
    });
    var wrap = el('div', 'wheel-wrap');
    wrap.style.position = 'relative';
    wrap.appendChild(wheel);
    wrap.appendChild(labels);
    var result = el('div', 'wheel-result');
    var spin = btn('Spin', 'btn btn-primary');
    var rot = 0;
    var spinning = false;
    spin.addEventListener('click', function () {
      if (spinning) return;
      spinning = true;
      spin.disabled = true;
      var idx = ri(n);
      var target = 360 * 5 + (360 - (idx * seg + seg / 2));
      rot = (rot % 360) + target;
      requestAnimationFrame(function () {
        wheel.style.transform = 'rotate(' + rot + 'deg)';
      });
      setTimeout(function () {
        spinning = false;
        spin.disabled = false;
        result.textContent = opts[idx];
        Life.Award('wheel-1');
      }, 4200);
    });
    var pointer = el('div', 'wheel-pointer');
    pointer.style.position = 'absolute';
    pointer.style.top = '-6px';
    pointer.style.left = '50%';
    pointer.style.transform = 'translateX(-50%)';
    wrap.appendChild(pointer);
    var body = el('div');
    body.appendChild(wrap);
    body.appendChild(result);
    body.appendChild(spin);
    return funCard('Spin the wheel', 'Spin it — fate decides.', body);
  }

  function fortuneCard() {
    var out = textOut('fc-out', 'Crack open a cookie for today’s fortune.');
    var b = btn('New cookie', 'btn btn-primary');
    b.addEventListener('click', function () {
      out.textContent = pick(D.fortunes);
    });
    var body = el('div');
    body.appendChild(out);
    body.appendChild(b);
    return funCard('Fortune cookie', 'A little wisdom, anytime.', body);
  }

  function activityCard() {
    var out = textOut('ra-out', 'Need something to do? Get a suggestion.');
    var b = btn('Suggest', 'btn btn-primary');
    b.addEventListener('click', function () {
      out.textContent = pick(D.activities);
    });
    var body = el('div');
    body.appendChild(out);
    body.appendChild(b);
    return funCard('Random activity', 'Beat the “what should I do” loop.', body);
  }

  function birthdayCard() {
    var p = Life.getProfile ? Life.getProfile() : S.get('profile', null);
    var out = bigOut('bd-out');
    var sub = el('div');
    sub.style.fontSize = 'var(--fs-sm)';
    sub.style.color = 'var(--text-3, #888)';
    if (p && p.dob) {
      var days = Life.daysToBirthday(p.dob);
      if (days == null) { out.textContent = '—'; sub.textContent = 'No date of birth on file.'; }
      else if (days === 0) { out.textContent = 'Today!'; sub.textContent = 'Happy birthday — enjoy the day.'; }
      else if (days === 1) { out.textContent = 'Tomorrow'; sub.textContent = 'One day to go.'; }
      else { out.textContent = String(days); sub.textContent = 'days until your birthday'; }
    } else {
      out.textContent = '—';
      sub.textContent = 'Add your date of birth in My Profile to see this.';
    }
    var body = el('div');
    body.appendChild(out);
    body.appendChild(sub);
    return funCard('Birthday countdown', 'How close is the big day?', body);
  }

  function funPage(content) {
    var grid = el('div', 'fun-grid');
    grid.appendChild(randomNumberCard());
    grid.appendChild(decisionCard());
    grid.appendChild(wyrCard());
    grid.appendChild(factCard());
    grid.appendChild(triviaCard());
    grid.appendChild(personalityCard());
    grid.appendChild(wheelCard());
    grid.appendChild(fortuneCard());
    grid.appendChild(activityCard());
    grid.appendChild(birthdayCard());
    content.appendChild(grid);
  }

  /* ================= ACHIEVEMENTS ================= */

  function achievementsPage(content) {
    if (Life.Gamify) Life.Gamify.registerBadges();
    if (Life.Badge2) Life.Badge2.register();
    if (Life.achievementsRefresh !== Life.reloadPage) Life.achievementsRefresh = Life.reloadPage;

    var defs = Life.BadgeDefs || {};
    var ids = Object.keys(defs);
    var ach = S.get('achievements', { unlocked: {}, counters: {} });
    var unlocked = ach.unlocked || {};
    var unCount = 0;
    ids.forEach(function (id) { if (unlocked[id]) unCount++; });

    // filter chips
    var filter = 'all';
    var wrap = el('section', 'card');
    var head = cardHead('Badges', chip(unCount + ' / ' + ids.length + ' unlocked', 'chip-accent'));
    wrap.appendChild(head);
    var filtRow = el('div', 'row');
    filtRow.style.marginBottom = '.6rem';
    ['all', 'unlocked', 'locked', 'secret'].forEach(function (f) {
      var c = chip(f === 'all' ? 'All' : f === 'unlocked' ? 'Unlocked' : f === 'locked' ? 'Locked' : 'Secret', f === filter ? 'chip-accent' : '');
      c.style.cursor = 'pointer';
      c.addEventListener('click', function () { filter = f; wrap.innerHTML = ''; wrap.appendChild(filtRow); achievementsRender(wrap); });
      filtRow.appendChild(c);
    });
    wrap.appendChild(filtRow);
    achievementsRender(wrap);
    content.appendChild(wrap);

    function achievementsRender(w) {
      var grid = el('div', 'badge-grid');
      var secret = Life.Badge2 ? Life.Badge2 : null;
      ids.forEach(function (id) {
        var d = defs[id];
        var isSecret = secret && secret.isSecret(id);
        if (filter === 'secret' && !isSecret) return;
        if (filter === 'secret' && !unlocked[id]) return; // locked secrets stay hidden
        if (filter === 'unlocked' && !unlocked[id]) return;
        if (filter === 'locked' && unlocked[id]) return;
        var b = el('div', 'badge-card' + (unlocked[id] ? '' : ' locked') + (isSecret ? ' badge-secret' : ''));
        var ico = el('div', 'badge-ico');
        ico.textContent = (isSecret && !unlocked[id]) ? '❔' : d.ico;
        var nm = el('div', 'badge-name');
        nm.textContent = (isSecret && !unlocked[id]) ? '???' : d.name;
        var ds = el('div', 'badge-desc');
        ds.textContent = (isSecret && !unlocked[id]) ? 'A hidden achievement. Keep playing to discover it.' : d.desc;
        b.appendChild(ico);
        b.appendChild(nm);
        b.appendChild(ds);
        if (unlocked[id]) {
          var dt = el('div', 'badge-desc');
          dt.style.color = 'var(--ok, #16a34a)';
          dt.textContent = 'Unlocked ' + new Date(unlocked[id]).toLocaleDateString();
          b.appendChild(dt);
        }
        grid.appendChild(b);
      });
      w.appendChild(grid);
    }

    var counters = ach.counters || {};
    if (Object.keys(counters).length) {
      var cCard = el('section', 'card');
      cCard.appendChild(cardHead('Activity counters'));
      var cList = el('div');
      cList.style.display = 'grid';
      cList.style.gridTemplateColumns = 'repeat(auto-fit, minmax(160px, 1fr))';
      cList.style.gap = '0.6rem';
      Object.keys(counters).forEach(function (k) {
        var t = el('div', 'row');
        t.style.justifyContent = 'space-between';
        var lbl = el('span');
        lbl.textContent = k;
        lbl.style.fontSize = 'var(--fs-sm)';
        lbl.style.color = 'var(--text-3, #888)';
        var val = el('span');
        val.textContent = String(counters[k]);
        val.style.fontWeight = '700';
        t.appendChild(lbl);
        t.appendChild(val);
        cList.appendChild(t);
      });
      cCard.appendChild(cList);
      content.appendChild(cCard);
    }

    if (Life.Gamify) {
      var st = Life.Gamify.status();
      var gCard = el('section', 'card');
      gCard.appendChild(cardHead('Level progress', chip(st.tier || 'Beginner', 'chip-accent')));
      var lvlRow = el('div', 'row');
      lvlRow.style.justifyContent = 'space-between';
      var lvlTxt = el('div');
      lvlTxt.style.display = 'flex';
      lvlTxt.style.flexDirection = 'column';
      lvlTxt.style.gap = '0.3rem';
      var l1 = el('span'); l1.style.fontSize = 'var(--fs-lg)'; l1.style.fontWeight = '700';
      l1.textContent = 'Level ' + st.level + ' — ' + st.tier;
      var l2 = el('span'); l2.style.fontSize = 'var(--fs-sm)'; l2.style.color = 'var(--text-3, #888)';
      l2.textContent = st.xpIntoLevel + ' / ' + st.xpForNext + ' XP to next level  (' + st.xp + ' total XP)';
      lvlTxt.appendChild(l1);
      lvlTxt.appendChild(l2);
      lvlRow.appendChild(lvlTxt);
      var p = el('div', 'progress');
      p.style.flex = '1';
      var ps = el('span');
      ps.style.width = Math.max(2, Math.min(100, st.progress * 100)) + '%';
      p.appendChild(ps);
      lvlRow.appendChild(p);
      gCard.appendChild(lvlRow);
      var titles = st.titles || [];
      if (titles.length) {
        var tRow = el('div', 'row');
        tRow.style.marginTop = '.6rem';
        tRow.style.flexWrap = 'wrap';
        titles.forEach(function (t) { tRow.appendChild(chip(t)); });
        gCard.appendChild(tRow);
      }
      content.appendChild(gCard);

      var hist = Life.Gamify.levelHistory();
      if (hist.length > 1) {
        var hCard = el('section', 'card');
        hCard.appendChild(cardHead('Level history'));
        var hList = el('div');
        hList.style.display = 'grid';
        hList.style.gridTemplateColumns = 'repeat(auto-fill, minmax(200px, 1fr))';
        hList.style.gap = '0.5rem';
        hist.slice().reverse().slice(0, 24).forEach(function (h) {
          var row = el('div', 'row');
          row.style.justifyContent = 'space-between';
          var a = el('span'); a.textContent = 'Level ' + h.level; a.style.fontWeight = '600';
          var b2 = el('span');
          b2.textContent = new Date(h.at).toLocaleDateString();
          b2.style.fontSize = 'var(--fs-xs)';
          b2.style.color = 'var(--text-3, #888)';
          row.appendChild(a);
          row.appendChild(b2);
          hList.appendChild(row);
        });
        hCard.appendChild(hList);
        content.appendChild(hCard);
      }
    }
  }

  /* ================= FAVORITES ================= */

  function favoritesPage(content) {
    var fav = S.get('favorites', { quotes: [], facts: [] });
    var q = fav.quotes || [];
    var f = fav.facts || [];

    var qCard = el('section', 'card');
    qCard.appendChild(cardHead('Saved quotes', chip(String(q.length), 'chip-accent')));
    if (!q.length) qCard.appendChild(emptyBox('💬', 'No saved quotes yet', 'Tap “Save” on any quote to keep it here.'));
    else q.forEach(function (item) {
      var row = el('div', 'fav-item row');
      row.style.alignItems = 'flex-start';
      var txt = el('div');
      txt.style.flex = '1';
      var qt = el('div', 'fav-quote');
      qt.textContent = '“' + item.t + '”';
      var src = el('div', 'fav-src');
      src.textContent = item.a ? '— ' + item.a : '';
      txt.appendChild(qt);
      txt.appendChild(src);
      var del = btn('Remove', 'btn btn-subtle btn-sm');
      del.addEventListener('click', function () {
        var cur = S.get('favorites', { quotes: [], facts: [] });
        cur.quotes = cur.quotes.filter(function (x) { return !(x.t === item.t && x.a === item.a); });
        S.set('favorites', cur);
        Life.toast('Quote removed.', 'ok');
        Life.reloadPage();
      });
      row.appendChild(txt);
      row.appendChild(del);
      qCard.appendChild(row);
    });
    content.appendChild(qCard);

    var fCard = el('section', 'card');
    fCard.appendChild(cardHead('Saved facts', chip(String(f.length), 'chip-accent')));
    if (!f.length) fCard.appendChild(emptyBox('🔍', 'No saved facts yet', 'Discover facts in the Fun Zone and save the good ones.'));
    else f.forEach(function (item) {
      var row = el('div', 'fav-item row');
      row.style.alignItems = 'flex-start';
      var txt = el('div');
      txt.style.flex = '1';
      var ft = el('div', 'fav-quote');
      ft.textContent = item.text;
      var meta = el('div', 'fav-src');
      var c = chip(item.cat || 'General');
      c.style.fontSize = 'var(--fs-xs)';
      meta.appendChild(c);
      var when = el('span');
      when.textContent = ' · ' + new Date(item.savedAt).toLocaleDateString();
      when.style.fontSize = 'var(--fs-xs)';
      when.style.color = 'var(--text-3, #888)';
      meta.appendChild(when);
      txt.appendChild(ft);
      txt.appendChild(meta);
      var del = btn('Remove', 'btn btn-subtle btn-sm');
      del.addEventListener('click', function () {
        var cur = S.get('favorites', { quotes: [], facts: [] });
        cur.facts = cur.facts.filter(function (x) { return x.text !== item.text; });
        S.set('favorites', cur);
        Life.toast('Fact removed.', 'ok');
        Life.reloadPage();
      });
      row.appendChild(txt);
      row.appendChild(del);
      fCard.appendChild(row);
    });
    content.appendChild(fCard);
  }

  /* ================= REGISTER ================= */

  Life.Page.register('fun', {
    subtitle: 'Games, quizzes, and little delights — all local, all yours.',
    render: funPage
  });
  Life.Page.register('achievements', {
    subtitle: 'Badges, levels, and the record of your progress.',
    render: achievementsPage
  });
  Life.Page.register('favorites', {
    subtitle: 'Quotes and facts you saved, in one place.',
    render: favoritesPage
  });
})();
