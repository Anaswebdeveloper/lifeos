/* ============================================================
   LifeOS — Tasks & Notes
   To-dos with due dates (quick reminders), daily goals with
   progress counts, a 7-day habit tracker, a pomodoro timer,
   and a pin-able notes page. Everything is local; completions
   feed the XP/badge systems through LifeOS.Gamify.
   ============================================================ */
(function () {
  'use strict';

  var S = window.LifeOSStore;
  var Life = window.LifeOS;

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
      if (right instanceof Element) r.appendChild(right);
      else r.innerHTML = right;
      h.appendChild(r);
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

  // ---------- persistence ----------
  function getTasks() { return S.get('tasks', []); }
  function saveTasks(t) { S.set('tasks', t); }
  function getGoals() {
    var tk = todayKey();
    var goals = S.get('goals', []);
    var changed = false;
    goals.forEach(function (g) {
      if (!g.dateKey || g.dateKey !== tk) { g.progress = 0; g.dateKey = tk; changed = true; }
    });
    if (changed) S.set('goals', goals);
    return goals;
  }
  function saveGoals(g) { S.set('goals', g); }
  function getHabits() { return S.get('habits', []); }
  function saveHabits(h) { S.set('habits', h); }
  function getNotes() { return S.get('notes', []); }
  function saveNotes(n) { S.set('notes', n); }

  // ---------- to-dos & reminders ----------
  var taskFilter = 'all';

  function tasksCard(root) {
    var card = el('div', 'card');
    var head = cardHead('To-dos & reminders', '<span id="task-count-chip"></span>');
    card.appendChild(head);

    var addRow = el('div', 'input-row');
    var ti = document.createElement('input');
    ti.placeholder = 'Add a task or reminder…';
    ti.maxLength = 140;
    var di = document.createElement('input');
    di.type = 'date';
    di.title = 'Due date (optional)';
    di.style.flex = 'none';
    di.style.width = '128px';
    var add = btn('Add', 'btn btn-subtle btn-sm');
    addRow.appendChild(ti); addRow.appendChild(di); addRow.appendChild(add);
    card.appendChild(addRow);

    var fRow = el('div', 'task-filter');
    card.appendChild(fRow);
    var listEl = el('div', 'task-list');
    card.appendChild(listEl);
    root.appendChild(card);

    function openCount() {
      return getTasks().filter(function (t) { return !t.done; }).length;
    }
    function refreshChip() {
      var target = document.getElementById('task-count-chip');
      if (!target) return;
      var n = openCount();
      target.parentNode.innerHTML = '';
      target.parentNode.appendChild(chip(n ? n + ' open' : 'All clear', n ? 'chip-warn' : 'chip-ok'));
    }
    function buildFilters() {
      var defs = [['all', 'All'], ['open', 'Open'], ['done', 'Done']];
      defs.forEach(function (d) {
        var b = btn(d[1], 'btn btn-ghost btn-sm');
        if (d[0] === taskFilter) b.classList.add('is-on');
        b.addEventListener('click', function () {
          taskFilter = d[0];
          Life.$$('*', fRow).forEach(function (x) { if (x.classList.contains('btn')) x.classList.remove('is-on'); });
          b.classList.add('is-on');
          renderList();
        });
        fRow.appendChild(b);
      });
    }
    function renderList() {
      var tk = todayKey();
      var tasks = getTasks().filter(function (t) {
        if (taskFilter === 'open') return !t.done;
        if (taskFilter === 'done') return t.done;
        return true;
      });
      tasks.sort(function (a, b) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (!a.due && !b.due) return 0;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
      });
      listEl.innerHTML = '';
      if (!tasks.length) {
        var msg = taskFilter === 'open' ? ['🎉', 'All caught up', 'Every task is done. Enjoy the quiet.']
                : taskFilter === 'done' ? ['📝', 'Nothing finished yet', 'Check a task off and it will land here.']
                : ['📝', 'Nothing here yet', 'Add your first task above — set a due date to make it a reminder.'];
        listEl.appendChild(emptyBox(msg[0], msg[1], msg[2]));
        refreshChip();
        return;
      }
      tasks.forEach(function (t) {
        var item = el('div', 'task-item' + (t.done ? ' done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !!t.done;
        cb.title = t.done ? 'Mark as open' : 'Mark as done';
        var title = el('span', 'task-title');
        title.textContent = t.title;
        item.appendChild(cb);
        item.appendChild(title);
        if (t.due) {
          var due = el('span', 'task-due');
          if (!t.done && t.due < tk) {
            due.classList.add('overdue');
            due.textContent = 'Overdue · ' + Life.fmtShort(t.due);
          } else if (t.due === tk) {
            due.textContent = 'Due today';
          } else {
            due.textContent = Life.fmtShort(t.due);
          }
          item.appendChild(due);
        }
        var del = btn('✕', 'btn btn-ghost btn-sm');
        del.title = 'Delete task';
        del.addEventListener('click', function () {
          saveTasks(getTasks().filter(function (x) { return x.id !== t.id; }));
          Life.toast('Task deleted.', 'info');
          renderList();
        });
        item.appendChild(del);
        cb.addEventListener('change', function () {
          setTaskDone(t.id, cb.checked);
          renderList();
        });
        listEl.appendChild(item);
      });
      refreshChip();
    }

    function addTask() {
      var title = ti.value.trim();
      if (!title) { ti.focus(); return; }
      var tasks = getTasks();
      tasks.push({ id: S.uid('task'), title: title, done: false, due: di.value || null });
      saveTasks(tasks);
      ti.value = '';
      di.value = '';
      ti.focus();
      renderList();
    }
    add.addEventListener('click', addTask);
    ti.addEventListener('keydown', function (e) { if (e.key === 'Enter') addTask(); });

    buildFilters();
    renderList();
  }

  function setTaskDone(id, done) {
    var tasks = getTasks();
    tasks.forEach(function (t) { if (t.id === id) t.done = done; });
    saveTasks(tasks);
    if (done) {
      var c = Life.Bump('tasksCompleted');
      if (c === 1) Life.Award('task-1');
      else if (c === 25) Life.Award('task-25');
      else if (c === 100) Life.Award('task-100');
      xp('task');
    }
  }

  // ---------- daily goals ----------
  function goalsCard(root) {
    var card = el('div', 'card');
    var goals = getGoals();
    var doneCount = goals.filter(function (g) { return g.progress >= g.target; }).length;
    card.appendChild(cardHead('Daily goals',
      chip(goals.length ? doneCount + ' of ' + goals.length + ' done' : 'None yet', doneCount && doneCount === goals.length ? 'chip-ok' : '')));

    var addRow = el('div', 'input-row');
    var gi = document.createElement('input');
    gi.placeholder = 'Add a goal (e.g. “Drink 8 glasses of water”)';
    gi.maxLength = 120;
    var gn = document.createElement('input');
    gn.type = 'number';
    gn.min = '1'; gn.max = '999'; gn.value = '1'; gn.title = 'Target count';
    gn.style.flex = 'none';
    gn.style.width = '56px';
    var gadd = btn('Add', 'btn btn-subtle btn-sm');
    addRow.appendChild(gi); addRow.appendChild(gn); addRow.appendChild(gadd);
    card.appendChild(addRow);

    var listEl = el('div');
    card.appendChild(listEl);
    root.appendChild(card);

    function renderGoals() {
      goals = getGoals();
      listEl.innerHTML = '';
      if (!goals.length) {
        listEl.appendChild(emptyBox('🎯', 'No goals for today', 'Add one above — small, countable targets work best.'));
        return;
      }
      goals.forEach(function (g) {
        var div = el('div', 'goal-item');
        var top = el('div', 'goal-top');
        var grow = el('span', 'grow');
        grow.textContent = g.text;
        var full = g.progress >= g.target;
        var cnt = el('span', 'goal-count' + (full ? ' complete' : ''));
        cnt.textContent = full ? 'Done ✓' : g.progress + '/' + g.target;
        top.appendChild(grow); top.appendChild(cnt);
        div.appendChild(top);
        var bar = el('div', 'progress');
        var fill = el('span');
        fill.style.width = Math.min(100, Math.round((g.progress / g.target) * 100)) + '%';
        bar.appendChild(fill);
        div.appendChild(bar);
        var acts = el('div', 'row');
        acts.style.marginTop = '0.35rem';
        acts.style.gap = '0.4rem';

        var minus = btn('−', 'btn btn-ghost btn-sm');
        minus.title = 'Decrease progress';
        minus.disabled = g.progress <= 0;
        minus.addEventListener('click', function () {
          g.progress = Math.max(0, g.progress - 1);
          saveGoals(goals);
          renderGoals();
        });
        var plus = btn('+', 'btn btn-subtle btn-sm');
        plus.title = 'Increase progress';
        plus.disabled = full;
        plus.addEventListener('click', function () {
          var was = g.progress;
          g.progress = Math.min(g.target, g.progress + 1);
          saveGoals(goals);
          if (g.progress >= g.target && was < g.target) {
            Life.Award('goal-done');
            xp('goal');
          }
          renderGoals();
        });
        var del = btn('✕', 'btn btn-ghost btn-sm');
        del.title = 'Remove goal';
        del.addEventListener('click', function () {
          saveGoals(goals.filter(function (x) { return x.id !== g.id; }));
          Life.toast('Goal removed.', 'info');
          renderGoals();
        });
        acts.appendChild(minus); acts.appendChild(plus); acts.appendChild(del);
        div.appendChild(acts);
        listEl.appendChild(div);
      });
    }

    function addGoal() {
      var text = gi.value.trim();
      if (!text) { gi.focus(); return; }
      var target = parseInt(gn.value, 10);
      if (isNaN(target) || target < 1) target = 1;
      if (target > 999) target = 999;
      goals = getGoals();
      goals.push({
        id: S.uid('goal'), text: text, target: target,
        progress: 0, dateKey: todayKey()
      });
      saveGoals(goals);
      gi.value = '';
      gn.value = '1';
      gi.focus();
      renderGoals();
    }
    gadd.addEventListener('click', addGoal);
    gi.addEventListener('keydown', function (e) { if (e.key === 'Enter') addGoal(); });
    gn.addEventListener('keydown', function (e) { if (e.key === 'Enter') addGoal(); });

    renderGoals();
  }

  // ---------- habits ----------
  function weekKeys() {
    var d = new Date();
    var shift = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - shift);
    var out = [];
    for (var i = 0; i < 7; i++) {
      out.push(S.todayKey(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }
  function habitStreak(h) {
    if (!h.days) return 0;
    var d = new Date();
    if (!h.days[S.todayKey(d)]) d.setDate(d.getDate() - 1);
    var n = 0;
    while (h.days[S.todayKey(d)]) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }
  function streakEnding(h, key) {
    var d = new Date(key + 'T12:00:00');
    var n = 0;
    while (h.days[S.todayKey(d)]) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }

  function habitsCard(root) {
    var card = el('div', 'card');
    var habits = getHabits();
    var best = 0;
    habits.forEach(function (h) {
      var s = habitStreak(h);
      if (s > best) best = s;
    });
    card.appendChild(cardHead('Habits',
      habits.length ? chip(best > 1 ? 'Best streak: ' + best + 'd' : 'Tracking ' + habits.length, best > 1 ? 'chip-accent' : '') : ''));

    var addRow = el('div', 'input-row');
    var hi = document.createElement('input');
    hi.placeholder = 'Track a habit (e.g. “Read 20 pages”)';
    hi.maxLength = 80;
    var hadd = btn('Add', 'btn btn-subtle btn-sm');
    addRow.appendChild(hi); addRow.appendChild(hadd);
    card.appendChild(addRow);

    var grid = el('div', 'habit-grid');
    card.appendChild(grid);
    root.appendChild(card);

    function renderHabits() {
      habits = getHabits();
      var week = weekKeys();
      var todayIdx = (new Date().getDay() + 6) % 7;

      var head = el('div', 'habit-weekdays');
      head.appendChild(el('div', 'habit-name'));
      week.forEach(function (k, i) {
        var l = el('span', 'wd' + (i === todayIdx ? ' today' : ''));
        l.textContent = parseInt(k.slice(8), 10);
        l.title = Life.fmtShort(k);
        head.appendChild(l);
      });
      grid.innerHTML = '';
      grid.appendChild(head);

      if (!habits.length) {
        grid.appendChild(emptyBox('🔁', 'No habits yet', 'Add one above, then tap each day you did it.'));
        return;
      }
      habits.forEach(function (h) {
        var row = el('div', 'habit-row');
        var name = el('div', 'habit-name');
        var label = document.createElement('span');
        label.textContent = h.name;
        label.title = h.name;
        name.appendChild(label);
        var s = habitStreak(h);
        if (s > 1) {
          var flame = document.createElement('span');
          flame.className = 'habit-streak';
          flame.textContent = '🔥' + s;
          name.appendChild(flame);
        }
        var del = btn('✕', 'btn btn-ghost btn-sm');
        del.style.marginLeft = '0.4rem';
        del.title = 'Stop tracking ' + h.name;
        del.addEventListener('click', function () {
          saveHabits(getHabits().filter(function (x) { return x.id !== h.id; }));
          Life.toast('Habit removed.', 'info');
          renderHabits();
        });
        name.appendChild(del);
        row.appendChild(name);

        week.forEach(function (k, i) {
          var b = document.createElement('button');
          b.type = 'button';
          var filled = !!(h.days && h.days[k]);
          var future = i > todayIdx;
          b.className = 'habit-day' + (filled ? ' filled' : '') + (future ? ' locked' : '');
          b.disabled = future;
          b.title = Life.fmtShort(k) + (future ? ' (upcoming)' : '');
          if (filled) b.textContent = '✓';
          b.addEventListener('click', function () {
            toggleHabitDay(h.id, k);
            renderHabits();
          });
          row.appendChild(b);
        });
        grid.appendChild(row);
      });
    }

    function addHabit() {
      var name = hi.value.trim();
      if (!name) { hi.focus(); return; }
      var habits = getHabits();
      habits.push({ id: S.uid('habit'), name: name, days: {} });
      saveHabits(habits);
      hi.value = '';
      hi.focus();
      renderHabits();
    }
    hadd.addEventListener('click', addHabit);
    hi.addEventListener('keydown', function (e) { if (e.key === 'Enter') addHabit(); });

    renderHabits();
  }

  function toggleHabitDay(id, key) {
    var habits = getHabits();
    var h = null;
    habits.forEach(function (x) { if (x.id === id) h = x; });
    if (!h) return;
    h.days = h.days || {};
    if (h.days[key]) {
      delete h.days[key];
    } else {
      h.days[key] = true;
      var s = streakEnding(h, key);
      if (s >= 30) Life.Award('habit-30');
      else if (s >= 7) Life.Award('habit-7');
    }
    saveHabits(habits);
  }

  // ---------- pomodoro ----------
  var POMO = { mode: 'focus', left: 25 * 60, running: false, timer: null };
  var POMO_MODES = [
    { id: 'focus', label: 'Focus', secs: 25 * 60 },
    { id: 'short', label: 'Break', secs: 5 * 60 },
    { id: 'long', label: 'Long break', secs: 15 * 60 }
  ];

  function pomodoroCard(root) {
    var card = el('div', 'card');
    var sessions = Life.Counter('pomodorosCompleted');
    card.appendChild(cardHead('Pomodoro', chip(sessions ? sessions + ' sessions' : 'Ready when you are', '')));

    var box = el('div', 'pomodoro');
    var time = el('div', 'pomo-time');
    var label = el('div', 'pomo-label');
    var modes = el('div', 'pomo-modes');
    var bts = el('div', 'pomo-btns');
    var toggle = btn('Start', 'btn btn-primary');
    var reset = btn('Reset', 'btn btn-ghost');
    bts.appendChild(toggle); bts.appendChild(reset);
    var sessionsEl = el('div', 'pomo-cycles');
    sessionsEl.textContent = sessions ? sessions + ' focus session' + (sessions === 1 ? '' : 's') + ' finished' : 'Your first focus session is waiting.';
    box.appendChild(time);
    box.appendChild(label);
    box.appendChild(modes);
    box.appendChild(bts);
    box.appendChild(sessionsEl);
    card.appendChild(box);
    root.appendChild(card);

    function fmtT(s) {
      var m = Math.floor(s / 60), r = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }
    function modeSecs() {
      for (var i = 0; i < POMO_MODES.length; i++)
        if (POMO_MODES[i].id === POMO.mode) return POMO_MODES[i].secs;
      return POMO_MODES[0].secs;
    }
    function updateUI() {
      time.textContent = fmtT(POMO.left);
      var ml = null;
      POMO_MODES.forEach(function (m) { if (m.id === POMO.mode) ml = m.label; });
      label.textContent = POMO.running ? ml + ' — running' : POMO.left === modeSecs() ? ml + ' — ready' : ml + ' — paused';
      toggle.textContent = POMO.running ? 'Pause' : (POMO.left === modeSecs() ? 'Start' : 'Resume');
    }
    function finish() {
      POMO.running = false;
      beep();
      if (POMO.mode === 'focus') {
        var c = Life.Bump('pomodorosCompleted');
        if (c === 1) Life.Award('pomodoro-1');
        else if (c === 20) Life.Award('pomodoro-20');
        xp('pomodoro');
        sessionsEl.textContent = c + ' focus session' + (c === 1 ? '' : 's') + ' finished.';
        Life.confetti(40);
        POMO.left = modeSecs();
      } else {
        Life.toast('Break is over — back to focus?', 'info');
        POMO.mode = 'focus';
        POMO.left = POMO_MODES[0].secs;
        syncModes();
      }
      updateUI();
    }
    function syncTimer() {
      if (POMO.timer) { clearInterval(POMO.timer); POMO.timer = null; }
      if (POMO.running) {
        POMO.timer = setInterval(function () {
          POMO.left--;
          if (POMO.left <= 0) {
            clearInterval(POMO.timer);
            POMO.timer = null;
            finish();
            return;
          }
          updateUI();
        }, 1000);
      }
      updateUI();
    }
    function syncModes() {
      POMO.$modeBtns.forEach(function (m) {
        m.classList.toggle('is-on', m.dataset.mode === POMO.mode);
      });
    }

    POMO_MODES.forEach(function (m) {
      var b = btn(m.label, 'btn btn-ghost btn-sm' + (m.id === POMO.mode ? ' is-on' : ''));
      b.dataset.mode = m.id;
      b.addEventListener('click', function () {
        POMO.mode = m.id;
        POMO.left = m.secs;
        POMO.running = false;
        syncModes();
        syncTimer();
      });
      modes.appendChild(b);
      (POMO.$modeBtns = POMO.$modeBtns || []).push(b);
    });

    toggle.addEventListener('click', function () {
      if (POMO.running) {
        POMO.running = false;
        syncTimer();
        return;
      }
      if (POMO.left <= 0) POMO.left = modeSecs();
      POMO.running = true;
      syncTimer();
    });
    reset.addEventListener('click', function () {
      POMO.running = false;
      POMO.left = modeSecs();
      syncTimer();
    });

    syncTimer();
  }

  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
      o.start();
      o.stop(ctx.currentTime + 0.65);
      setTimeout(function () { ctx.close(); }, 800);
    } catch (e) { /* audio unavailable — the toast still tells the story */ }
  }

  // ---------- notes page ----------
  function notesPage(content) {
    var notes = getNotes();

    var form = el('div', 'card');
    form.appendChild(cardHead('New note', ''));
    var ti = document.createElement('input');
    ti.placeholder = 'Title (optional)';
    ti.maxLength = 100;
    var bi = document.createElement('textarea');
    bi.rows = 3;
    bi.placeholder = 'What is on your mind?';
    ti.style.marginBottom = '0.5rem';
    bi.style.marginBottom = '0.6rem';
    bi.style.display = 'block';
    var save = btn('Save note', 'btn btn-primary btn-sm');
    form.appendChild(ti);
    form.appendChild(bi);
    form.appendChild(save);
    content.appendChild(form);

    var gridWrap = el('div');
    gridWrap.style.marginTop = '1rem';
    content.appendChild(gridWrap);

    function renderGrid() {
      notes = getNotes();
      var sorted = notes.slice().sort(function (a, b) {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
      gridWrap.innerHTML = '';
      if (!sorted.length) {
        var empty = emptyBox('🗒️', 'No notes yet', 'Write your first note above — pin the ones that matter.');
        empty.style.padding = '2rem 0';
        gridWrap.appendChild(empty);
        return;
      }
      var grid = el('div', 'grid grid-2');
      gridWrap.appendChild(grid);
      sorted.forEach(function (n) {
        var c = el('div', 'card note-card' + (n.pinned ? ' pinned' : ''));
        var tt = el('div', 'note-title');
        tt.textContent = n.title || 'Untitled';
        var bb = el('div', 'note-body');
        bb.textContent = n.body;
        var meta = el('div', 'note-meta small muted');
        meta.textContent = 'Updated ' + Life.fmtDate(new Date(n.updatedAt));
        var acts = el('div', 'note-actions row');
        acts.style.gap = '0.35rem';
        var pin = btn(n.pinned ? '📌 Unpin' : '📌 Pin', 'btn btn-ghost btn-sm');
        pin.addEventListener('click', function () {
          var all = getNotes();
          var cur = null;
          all.forEach(function (x) { if (x.id === n.id) cur = x; });
          if (!cur) return;
          cur.pinned = !cur.pinned;
          saveNotes(all);
          Life.toast(cur.pinned ? 'Note pinned.' : 'Note unpinned.', 'info');
          Life.reloadPage();
        });
        var edit = btn('✎ Edit', 'btn btn-ghost btn-sm');
        edit.addEventListener('click', function () {
          editNote(n);
        });
        var del = btn('✕ Delete', 'btn btn-ghost btn-sm');
        del.addEventListener('click', function () {
          Life.modal({
            title: 'Delete note?',
            sub: '“' + (n.title || 'Untitled') + '” will be gone for good.',
            actions: [
              { label: 'Cancel', cls: 'btn-ghost' },
              {
                label: 'Delete', cls: 'btn-subtle', primary: true,
                onClick: function () {
                  saveNotes(getNotes().filter(function (x) { return x.id !== n.id; }));
                  Life.toast('Note deleted.', 'info');
                  Life.reloadPage();
                  return true;
                }
              }
            ]
          });
        });
        acts.appendChild(pin);
        acts.appendChild(edit);
        acts.appendChild(del);
        c.appendChild(tt);
        c.appendChild(bb);
        c.appendChild(meta);
        c.appendChild(acts);
        grid.appendChild(c);
      });
    }

    function editNote(n) {
      Life.modal({
        title: 'Edit note',
        sub: 'Saving keeps the pinned state.',
        wide: true,
        body: '<label class="field-label">Title</label>' +
          '<input id="nt-edit-t" type="text" maxlength="100" value="' + Life.esc(n.title || '') + '" style="margin-bottom:.5rem" />' +
          '<label class="field-label">Note</label>' +
          '<textarea id="nt-edit-b" rows="5" style="margin-bottom:.5rem;display:block">' + Life.esc(n.body || '') + '</textarea>',
        actions: [
          { label: 'Cancel', cls: 'btn-ghost' },
          {
            label: 'Save changes', cls: 'btn-primary', primary: true,
            onClick: function (b, box) {
              var all = getNotes();
              all.forEach(function (x) {
                if (x.id === n.id) {
                  x.title = Life.$('#nt-edit-t', box).value.trim();
                  x.body = Life.$('#nt-edit-b', box).value.trim();
                  x.updatedAt = Date.now();
                }
              });
              saveNotes(all);
              Life.toast('Note updated.', 'ok');
              Life.reloadPage();
              return true;
            }
          }
        ]
      });
    }

    save.addEventListener('click', function () {
      var title = ti.value.trim();
      var body = bi.value.trim();
      if (!title && !body) {
        Life.toast('Write something first.', 'bad');
        bi.focus();
        return;
      }
      var all = getNotes();
      var now = Date.now();
      all.push({
        id: S.uid('note'), title: title, body: body,
        pinned: false, createdAt: now, updatedAt: now
      });
      saveNotes(all);
      var c = Life.Bump('notesCreated');
      if (c === 1) Life.Award('notes-1');
      xp('note');
      ti.value = '';
      bi.value = '';
      renderGrid();
    });

    renderGrid();
  }

  // ---------- register pages ----------
  Life.Page.register('tasks', {
    subtitle: 'To-dos, goals, habits and focus — all in one place.',
    render: function (content) {
      var grid = el('div', 'grid grid-2');
      tasksCard(grid);
      goalsCard(grid);
      habitsCard(grid);
      pomodoroCard(grid);
      content.appendChild(grid);
    }
  });

  Life.Page.register('notes', {
    subtitle: 'Personal notes — pinned, editable, and kept only on this device.',
    render: notesPage
  });
})();
