/* ============================================================
   LifeOS — Calendar & Journal
   Month calendar with local events (auto birthday marker),
   plus a daily journal with mood pickers. All data is local;
   events and journal entries feed the XP/badge systems.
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

  // ---------- events ----------
  var EV_COLORS = ['#4f5bff', '#16a34a', '#d97706', '#dc2626', '#0ea5e9', '#a855f7'];

  function getEvents() { return S.get('events', []); }
  function saveEvents(ev) { S.set('events', ev); }

  function dayKey(d) {
    return S.todayKey(d);
  }

  function eventsOn(key) {
    return getEvents().filter(function (e) { return e.date === key; })
      .sort(function (a, b) {
        if (!a.time && b.time) return 1;
        if (a.time && !b.time) return -1;
        if (a.time && b.time && a.time !== b.time) return a.time < b.time ? -1 : 1;
        return 0;
      });
  }

  function birthdayMonthDay() {
    var p = S.get('profile', null);
    if (!p || !p.dob || p.dob.length !== 10) return null;
    return { mm: p.dob.slice(5, 7), dd: p.dob.slice(8, 10), name: p.name || '' };
  }

  // ---------- calendar page ----------
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  var DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  var calView = (function () {
    var n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() };
  })();
  var selKey = todayKey();

  function fmtTimeLabel(t) {
    if (!t) return 'All day';
    var p = t.split(':');
    var h = +p[0];
    var ap = h >= 12 ? 'PM' : 'AM';
    var hh = h % 12 || 12;
    return hh + ':' + p[1] + ' ' + ap;
  }

  function eventRow(e) {
    var row = el('div', 'event-item');
    var dot = el('span', 'event-color');
    dot.style.background = e.color || EV_COLORS[0];
    var body = el('div', 'grow');
    var t = el('div');
    t.style.fontWeight = '600';
    t.style.overflow = 'hidden';
    t.style.textOverflow = 'ellipsis';
    t.style.whiteSpace = 'nowrap';
    t.textContent = e.title;
    var tm = el('div', 'event-time');
    tm.textContent = fmtTimeLabel(e.time);
    body.appendChild(t);
    body.appendChild(tm);
    row.appendChild(dot);
    row.appendChild(body);
    var del = btn('×', 'btn btn-ghost icon-btn');
    del.title = 'Delete event';
    del.addEventListener('click', function () {
      Life.modal({
        title: 'Delete event?',
        body: '“' + Life.esc(e.title) + '” will be removed.',
        actions: [
          { label: 'Delete', cls: 'btn btn-danger', primary: true, onClick: function () {
            var all = getEvents().filter(function (x) { return x.id !== e.id; });
            saveEvents(all);
            Life.toast('Event deleted', 'ok');
            refreshCalendar();
          } },
          { label: 'Cancel', cls: 'btn btn-ghost' }
        ]
      });
    });
    row.appendChild(del);
    return row;
  }

  function renderGrid(box) {
    box.innerHTML = '';
    var dow = el('div', 'cal-grid');
    DOWS.forEach(function (d) {
      var s = el('div', 'cal-dow');
      s.textContent = d;
      dow.appendChild(s);
    });
    box.appendChild(dow);

    var grid = el('div', 'cal-grid');
    var first = new Date(calView.y, calView.m, 1);
    var start = new Date(calView.y, calView.m, 1 - first.getDay());
    var tk = todayKey();
    var bday = birthdayMonthDay();
    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var key = dayKey(d);
      var inMonth = d.getMonth() === calView.m;
      var cell = el('div', 'cal-cell' + (inMonth ? '' : ' other') + (key === tk ? ' today' : '') + (key === selKey ? ' sel' : ''));
      var num = el('div', 'cal-date');
      num.textContent = d.getDate();
      cell.appendChild(num);

      var evs = eventsOn(key);
      if (evs.length) {
        var dots = el('div', 'cal-dots');
        evs.slice(0, 4).forEach(function (e) {
          var dot = el('span', 'cal-dot');
          dot.style.background = e.color || EV_COLORS[0];
          dot.title = e.title;
          dots.appendChild(dot);
        });
        cell.appendChild(dots);
      }
      if (bday && ('0' + (d.getMonth() + 1)).slice(-2) === bday.mm && ('0' + d.getDate()).slice(-2) === bday.dd) {
        var bd = el('div', 'cal-bday');
        bd.textContent = '🎂 Birthday';
        cell.appendChild(bd);
      }

      (function (k) {
        cell.addEventListener('click', function () {
          selKey = k;
          refreshCalendar();
        });
      })(key);
      grid.appendChild(cell);
    }
    box.appendChild(grid);
  }

  function eventForm() {
    var form = el('div', 'cal-form');
    var title = el('input', null);
    title.type = 'text';
    title.placeholder = 'What’s happening?';
    title.maxLength = 80;
    var row = el('div', 'row');
    var time = el('input', null);
    time.type = 'time';
    time.style.flex = 'none';
    row.appendChild(time);
    var swatches = el('div', 'swatch-row');
    var chosen = EV_COLORS[0];
    EV_COLORS.forEach(function (c, idx) {
      var s = el('span', 'swatch');
      s.style.background = c;
      if (idx === 0) s.classList.add('sel');
      s.addEventListener('click', function () {
        swatches.querySelectorAll('.sel').forEach(function (x) { x.classList.remove('sel'); });
        s.classList.add('sel');
        chosen = c;
      });
      swatches.appendChild(s);
    });
    row.appendChild(swatches);
    var add = btn('Add', 'btn btn-primary');
    add.addEventListener('click', function () {
      var v = title.value.trim();
      if (!v) { Life.toast('Give the event a title first', 'bad'); return; }
      var all = getEvents();
      all.push({ id: S.uid('ev'), title: v, date: selKey, time: time.value || '', color: chosen, createdAt: Date.now() });
      saveEvents(all);
      Life.Bump('eventsAdded');
      if (all.length === 1) Life.Award('event-1');
      xp('event');
      Life.toast('Event added', 'ok');
      title.value = '';
      time.value = '';
      refreshCalendar();
    });
    form.appendChild(title);
    form.appendChild(row);
    form.appendChild(add);
    return form;
  }

  function dayPanel() {
    var panel = el('div');
    var head = cardHead('Day', chip(Life.fmtShort(selKey), 'chip-accent'));
    panel.appendChild(head);

    var bday = birthdayMonthDay();
    var mm = ('0' + (+selKey.slice(5, 7))).slice(-2);
    var dd = ('0' + (+selKey.slice(8, 10))).slice(-2);
    if (bday && mm === bday.mm && dd === bday.dd) {
      panel.appendChild(chip('🎂 ' + (bday.name ? bday.name + '’s birthday' : 'Birthday today here'), 'chip-warn'));
    }

    var evs = eventsOn(selKey);
    if (evs.length) {
      var list = el('div', 'ev-list');
      evs.forEach(function (e) { list.appendChild(eventRow(e)); });
      panel.appendChild(list);
    } else {
      var p = el('p', 'cal-empty');
      p.textContent = 'Nothing planned. Add something below.';
      panel.appendChild(p);
    }
    panel.appendChild(eventForm());

    // coming up: next 7 days
    var upcoming = [];
    var base = new Date();
    for (var i = 1; i <= 7 && upcoming.length < 5; i++) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      var key = dayKey(d);
      eventsOn(key).forEach(function (e) {
        if (!upcoming.some(function (u) { return u.id === e.id; })) {
          upcoming.push(Object.assign({ key: key }, e));
        }
      });
    }
    if (upcoming.length) {
      var uh = el('div', 'cal-subhead');
      uh.textContent = 'Coming up';
      panel.appendChild(uh);
      var ulist = el('div', 'ev-list');
      upcoming.forEach(function (e) {
        var row = el('div', 'event-item');
        var dot = el('span', 'event-color');
        dot.style.background = e.color || EV_COLORS[0];
        var body = el('div', 'grow');
        var t = el('div');
        t.style.fontWeight = '600';
        t.style.overflow = 'hidden';
        t.style.textOverflow = 'ellipsis';
        t.style.whiteSpace = 'nowrap';
        t.textContent = e.title;
        var tm = el('div', 'event-time');
        tm.textContent = Life.fmtShort(e.key) + ' · ' + fmtTimeLabel(e.time);
        body.appendChild(t);
        body.appendChild(tm);
        row.appendChild(dot);
        row.appendChild(body);
        ulist.appendChild(row);
      });
      panel.appendChild(ulist);
    }
    return panel;
  }

  var calGridBox = null;
  var calPanelBox = null;
  var calTitleEl = null;

  function refreshCalendar() {
    if (calTitleEl) calTitleEl.textContent = MONTHS[calView.m] + ' ' + calView.y;
    if (calGridBox) renderGrid(calGridBox);
    if (calPanelBox) {
      calPanelBox.innerHTML = '';
      calPanelBox.appendChild(dayPanel());
    }
  }

  function calendarPage(root) {
    root.innerHTML = '';
    var wrap = el('div', 'cal-page');

    var left = el('div', 'card');
    var nav = el('div', 'row');
    var prev = btn('‹', 'btn btn-ghost');
    var today = btn('Today', 'btn btn-ghost');
    var next = btn('›', 'btn btn-ghost');
    calTitleEl = el('div', 'cal-title');
    nav.appendChild(prev);
    nav.appendChild(today);
    nav.appendChild(next);
    nav.appendChild(calTitleEl);
    left.appendChild(cardHead('Calendar', nav));

    calGridBox = el('div', 'cal-body');
    left.appendChild(calGridBox);

    var right = el('div', 'card');
    calPanelBox = el('div');
    right.appendChild(calPanelBox);

    wrap.appendChild(left);
    wrap.appendChild(right);
    root.appendChild(wrap);

    function step(dir) {
      calView.m += dir;
      if (calView.m < 0) { calView.m = 11; calView.y--; }
      if (calView.m > 11) { calView.m = 0; calView.y++; }
      refreshCalendar();
    }
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    today.addEventListener('click', function () {
      var n = new Date();
      calView = { y: n.getFullYear(), m: n.getMonth() };
      selKey = todayKey();
      refreshCalendar();
    });
    refreshCalendar();
  }

  // ---------- journal ----------
  var MOODS = ['😄', '🙂', '😌', '😐', '😔', '😤', '😴', '🤩'];

  function getJournal() { return S.get('journal', []); }
  function saveJournal(j) { S.set('journal', j); }

  var editingId = null;

  function journalPage(root) {
    root.innerHTML = '';
    editingId = null;
    var wrap = el('div', 'grid grid-2');

    // composer
    var comp = el('div', 'card');
    comp.appendChild(cardHead('New entry', null));
    var date = el('input', null);
    date.type = 'date';
    date.value = todayKey();
    date.style.maxWidth = '180px';
    var dateRow = el('div', 'row');
    dateRow.appendChild(date);
    dateRow.appendChild(chip('Pick how you feel', 'chip-accent'));
    comp.appendChild(dateRow);

    var moods = el('div', 'mood-row');
    var selMood = MOODS[0];
    MOODS.forEach(function (m, idx) {
      var b = el('button', 'mood-btn' + (idx === 0 ? ' sel' : ''));
      b.type = 'button';
      b.textContent = m;
      b.setAttribute('aria-label', 'mood ' + m);
      b.addEventListener('click', function () {
        moods.querySelectorAll('.sel').forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        selMood = m;
      });
      moods.appendChild(b);
    });
    comp.appendChild(moods);

    var text = el('textarea', null);
    text.rows = 8;
    text.placeholder = 'What happened today? What are you grateful for?';
    comp.appendChild(text);

    var save = btn('Save entry', 'btn btn-primary');
    save.addEventListener('click', function () {
      var v = text.value.trim();
      var key = date.value || todayKey();
      var list = getJournal();
      var idx = -1;
      for (var i = 0; i < list.length; i++) if (list[i].dateKey === key) idx = i;
      if (editingId) {
        var found = list.some(function (x) { return x.id === editingId; });
        if (found) {
          list = list.map(function (x) {
            if (x.id === editingId) { x.dateKey = key; x.mood = selMood; x.text = v; x.updatedAt = Date.now(); }
            return x;
          });
          saveJournal(list);
          Life.toast('Entry updated', 'ok');
          editingId = null;
        }
      } else if (v) {
        if (idx === -1) {
          list.push({ id: S.uid('jr'), dateKey: key, mood: selMood, text: v, createdAt: Date.now() });
          saveJournal(list);
          Life.Bump('journalEntries');
          var n = list.length;
          if (n === 1) Life.Award('journal-1');
          if (n >= 30) Life.Award('journal-30');
          xp('journal');
          Life.toast('Entry saved — nice work showing up for yourself', 'ok');
        } else {
          Life.modal({
            title: 'Already wrote today?',
            body: 'You have an entry for ' + Life.fmtShort(key) + ' — overwrite it, or keep both by editing the old one.',
            actions: [
              { label: 'Overwrite', cls: 'btn btn-primary', primary: true, onClick: function () {
                list[idx].mood = selMood;
                list[idx].text = v;
                list[idx].updatedAt = Date.now();
                saveJournal(list);
                Life.toast('Entry updated', 'ok');
                text.value = '';
                refreshList();
              } },
              { label: 'Cancel', cls: 'btn btn-ghost' }
            ]
          });
          return;
        }
      } else {
        Life.toast('Write something first', 'bad');
        return;
      }
      text.value = '';
      refreshList();
    });
    comp.appendChild(save);

    // entries list
    var listCard = el('div', 'card');
    var lh = cardHead('Entries', chip('', 'chip-accent'));
    listCard.appendChild(lh);
    var listBox = el('div', 'entry-list');
    listCard.appendChild(listBox);

    wrap.appendChild(comp);
    wrap.appendChild(listCard);
    root.appendChild(wrap);

    function refreshList() {
      listBox.innerHTML = '';
      var entries = getJournal().slice().sort(function (a, b) { return a.dateKey < b.dateKey ? 1 : -1; });
      var chipEl = lh.querySelector('.chip');
      if (chipEl) chipEl.textContent = entries.length ? String(entries.length) + (entries.length === 1 ? ' entry' : ' entries') : '';
      if (!entries.length) {
        var eb = el('div', 'empty');
        eb.innerHTML = '<div class="empty-ico">📔</div><h4>No entries yet</h4><p>Your daily journal is waiting — one honest line counts.</p>';
        listBox.appendChild(eb);
        return;
      }
      entries.forEach(function (en) {
        var item = el('div', 'entry-item');
        var mood = el('div', 'entry-mood');
        mood.textContent = en.mood || '🙂';
        var body = el('div', 'grow');
        var top = el('div', 'row');
        var d = el('span', 'entry-date');
        d.textContent = Life.fmtShort(en.dateKey) + (en.dateKey === todayKey() ? ' · Today' : '');
        top.appendChild(d);
        var acts = el('div', 'entry-actions');
        var edit = btn('Edit', 'btn btn-ghost');
        edit.addEventListener('click', function () {
          editingId = en.id;
          date.value = en.dateKey;
          text.value = en.text;
          moods.querySelectorAll('.sel').forEach(function (x) { x.classList.remove('sel'); });
          var mi = MOODS.indexOf(en.mood);
          var mb = moods.children[mi === -1 ? 0 : mi];
          if (mb) mb.classList.add('sel');
          selMood = en.mood || MOODS[0];
          comp.scrollIntoView({ behavior: 'smooth', block: 'start' });
          Life.toast('Editing entry — save to update it', 'info');
        });
        var del = btn('Delete', 'btn btn-ghost');
        del.addEventListener('click', function () {
          Life.modal({
            title: 'Delete entry?',
            body: 'The entry from ' + Life.fmtShort(en.dateKey) + ' will be removed.',
            actions: [
              { label: 'Delete', cls: 'btn btn-danger', primary: true, onClick: function () {
                saveJournal(getJournal().filter(function (x) { return x.id !== en.id; }));
                if (editingId === en.id) editingId = null;
                Life.toast('Entry deleted', 'ok');
                refreshList();
              } },
              { label: 'Cancel', cls: 'btn btn-ghost' }
            ]
          });
        });
        acts.appendChild(edit);
        acts.appendChild(del);
        top.appendChild(acts);
        var tx = el('div', 'entry-text');
        tx.textContent = en.text;
        body.appendChild(top);
        body.appendChild(tx);
        item.appendChild(mood);
        item.appendChild(body);
        listBox.appendChild(item);
      });
    }
    refreshList();
  }

  Life.Page.register('calendar', {
    subtitle: 'Plan your days — events, birthdays, and what’s coming up.',
    render: calendarPage
  });
  Life.Page.register('journal', {
    subtitle: 'A daily journal with mood — private, local, and yours.',
    render: journalPage
  });
})();
