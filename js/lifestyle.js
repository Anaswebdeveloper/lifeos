/* LifeOS — Lifestyle Features: Timeline, Bucket List, Life Wrapped, Vision Board.
   All data is local (LifeOSStore). The router already emits the page <h1> and
   subtitle, so each render() only builds the body content below the header. */
(function () {
  'use strict';
  var S = window.LifeOSStore;
  var Life = window.LifeOS;
  if (!S || !Life) return;

  function esc(s) { return Life.esc(s); }
  function fmtDate(key) {
    if (!key) return '';
    var d = new Date(key + 'T00:00:00');
    if (isNaN(d.getTime())) return key;
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
  function catOptions(list) {
    return list.map(function (c) { return '<option value="' + c + '">' + c + '</option>'; }).join('');
  }

  // ---------- TIMELINE ----------
  function getTimeline() {
    var existing = S.get('timeline_items', null);
    if (existing) return existing;
    var seeds = [
      { id: S.uid('tl'), title: 'Started my LifeOS journey', date: S.todayKey(new Date(new Date().getFullYear(), 0, 1)), desc: 'Set up a local-first personal dashboard that lives on my machine.', category: 'Milestone', emoji: '🚀' },
      { id: S.uid('tl'), title: 'First big goal cleared', date: S.todayKey(new Date()), desc: 'Built something I’m proud of and finished it.', category: 'Achievement', emoji: '⭐' }
    ];
    saveTimeline(seeds);
    return seeds;
  }
  function saveTimeline(items) { S.set('timeline_items', items); }

  function timelinePage(root) {
    var items = getTimeline().slice().sort(function (a, b) {
      return new Date(b.date) - new Date(a.date);
    });
    var html = '';
    html += '<div class="ls-toolbar">';
    html += '<div class="ls-summary">' + items.length + ' moment' + (items.length === 1 ? '' : 's') + ' on your timeline</div>';
    html += '<button class="btn btn-primary" id="tl-add">Add milestone</button>';
    html += '</div>';

    if (items.length === 0) {
      html += '<div class="empty"><div class="empty-ico">📌</div><h4>Your timeline is empty</h4>' +
        '<p>Mark the moments that shaped you — a move, a win, a first. Add your first milestone to start.</p></div>';
    } else {
      html += '<div class="ls-timeline">';
      items.forEach(function (t) {
        html += '<div class="ls-tl-item">';
        html += '<div class="ls-tl-dot">' + (t.emoji || '📌') + '</div>';
        html += '<div class="card ls-tl-card">';
        html += '<div class="ls-tl-meta"><span class="chip">' + esc(t.category || 'Milestone') + '</span>' +
          '<span class="ls-date">' + esc(fmtDate(t.date)) + '</span></div>';
        html += '<h3>' + esc(t.title || 'Untitled') + '</h3>';
        if (t.desc) html += '<p class="ls-desc">' + esc(t.desc) + '</p>';
        html += '<div class="ls-foot"><button class="btn btn-ghost btn-sm ls-del" data-id="' + t.id + '">Delete</button></div>';
        html += '</div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;

    root.querySelector('#tl-add').addEventListener('click', openTimelineModal);
    Life.$$('.ls-del', root).forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        var id = e.currentTarget.getAttribute('data-id');
        saveTimeline(getTimeline().filter(function (x) { return x.id !== id; }));
        Life.toast('Milestone removed', 'info');
        Life.reloadPage();
      });
    });
  }

  function openTimelineModal() {
    Life.modal({
      title: 'Add a life milestone',
      sub: 'Capture a moment worth remembering — it stays on your machine only.',
      body:
        '<label class="field-label">Title</label>' +
        '<input id="tl-title" type="text" placeholder="e.g. Graduated / started a business" style="margin-bottom:.6rem">' +
        '<div class="ls-form-row">' +
        '<div class="ls-col"><label class="field-label">Date</label>' +
        '<input id="tl-date" type="date" value="' + S.todayKey() + '"></div>' +
        '<div class="ls-col"><label class="field-label">Category</label>' +
        '<select id="tl-cat">' + catOptions(['Milestone', 'Achievement', 'Memory', 'Travel', 'Career']) + '</select></div>' +
        '</div>' +
        '<div class="ls-form-row">' +
        '<div class="ls-emoji-col"><label class="field-label">Icon</label>' +
        '<input id="tl-emoji" type="text" value="🚀" maxlength="4"></div>' +
        '<div class="ls-col"><label class="field-label">What made it special?</label>' +
        '<input id="tl-desc" type="text" placeholder="Optional note"></div>' +
        '</div>',
      actions: [
        { label: 'Cancel', cls: 'btn-ghost' },
        { label: 'Save milestone', cls: 'btn-subtle', primary: true, onClick: function (b, box) {
            var title = Life.$('#tl-title', box).value.trim();
            var date = Life.$('#tl-date', box).value;
            var category = Life.$('#tl-cat', box).value;
            var emoji = Life.$('#tl-emoji', box).value.trim() || '📌';
            var desc = Life.$('#tl-desc', box).value.trim();
            if (!title) {
              var el = Life.$('#tl-title', box);
              el.classList.add('invalid'); el.focus();
              return false;
            }
            var items = getTimeline();
            items.push({ id: S.uid('tl'), title: title, date: date || S.todayKey(), category: category, emoji: emoji, desc: desc });
            saveTimeline(items);
            Life.toast('Milestone added', 'ok');
            Life.reloadPage();
            return true;
          } }
      ]
    });
  }

  // ---------- BUCKET LIST ----------
  function getBucket() {
    var existing = S.get('bucket_list', null);
    if (existing) return existing;
    var seeds = [
      { id: S.uid('bk'), title: 'See the northern lights', category: 'Travel', target: '', done: false, notes: 'Northern Europe, late winter.' },
      { id: S.uid('bk'), title: 'Finish something big', category: 'Career', target: '', done: true, notes: 'Built and shipped a personal project.' }
    ];
    saveBucket(seeds);
    return seeds;
  }
  function saveBucket(list) { S.set('bucket_list', list); }

  function bucketPage(root) {
    var items = getBucket();
    var done = items.filter(function (x) { return x.done; }).length;
    var pct = items.length ? Math.round((done / items.length) * 100) : 0;

    var html = '<div class="ls-toolbar">';
    html += '<div class="ls-summary"><span class="ls-prog"><span class="ls-prog-bar" style="width:' + pct + '%"></span></span>' +
      ' ' + done + ' of ' + items.length + ' dreamed up</div>';
    html += '<button class="btn btn-primary" id="bk-add">Add goal</button>';
    html += '</div>';

    if (items.length === 0) {
      html += '<div class="empty"><div class="empty-ico">🎯</div><h4>No goals yet</h4>' +
        '<p>A bucket list is a promise to your future self. Add the things you’d regret not doing.</p></div>';
    } else {
      html += '<div class="ls-grid">';
      items.forEach(function (b) {
        html += '<div class="card ls-bucket-card' + (b.done ? ' is-done' : '') + '" data-id="' + b.id + '">';
        html += '<div class="ls-bucket-top">';
        html += '<label class="ls-check"><input type="checkbox" class="bk-toggle" data-id="' + b.id + '"' + (b.done ? ' checked' : '') + '/>' +
          '<span>' + (b.done ? 'Done' : 'Dreaming') + '</span></label>';
        html += '<span class="chip">' + esc(b.category || 'Dream') + '</span>';
        html += '</div>';
        html += '<h3>' + esc(b.title || 'Untitled goal') + '</h3>';
        if (b.notes) html += '<p class="ls-desc">' + esc(b.notes) + '</p>';
        html += '<div class="ls-foot">';
        html += '<span class="ls-date">' + (b.target ? 'Target: ' + fmtDate(b.target) : 'No deadline') + '</span>';
        html += '<button class="btn btn-ghost btn-sm bk-del" data-id="' + b.id + '">Delete</button>';
        html += '</div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;

    root.querySelector('#bk-add').addEventListener('click', openBucketModal);

    Life.$$('.bk-toggle', root).forEach(function (chk) {
      chk.addEventListener('change', function (e) {
        var id = e.currentTarget.getAttribute('data-id');
        var checked = e.currentTarget.checked;
        var list = getBucket();
        var item = list.find(function (x) { return x.id === id; });
        if (item) {
          item.done = checked;
          saveBucket(list);
          if (checked && Life.Gamify && Life.Gamify.earn) Life.Gamify.earn('goal');
          Life.reloadPage();
        }
      });
    });

    Life.$$('.bk-del', root).forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        var id = e.currentTarget.getAttribute('data-id');
        saveBucket(getBucket().filter(function (x) { return x.id !== id; }));
        Life.toast('Bucket item removed', 'info');
        Life.reloadPage();
      });
    });
  }

  function openBucketModal() {
    Life.modal({
      title: 'Add a bucket list goal',
      sub: 'Something you genuinely want to experience or achieve.',
      body:
        '<label class="field-label">Goal</label>' +
        '<input id="bk-title" type="text" placeholder="e.g. Scuba dive the Great Barrier Reef" style="margin-bottom:.6rem">' +
        '<div class="ls-form-row">' +
        '<div class="ls-col"><label class="field-label">Category</label>' +
        '<select id="bk-cat">' + catOptions(['Travel', 'Adventure', 'Career', 'Skill', 'Personal']) + '</select></div>' +
        '<div class="ls-col"><label class="field-label">Target date</label>' +
        '<input id="bk-target" type="date"></div>' +
        '</div>' +
        '<label class="field-label">Notes</label>' +
        '<textarea id="bk-notes" rows="2" placeholder="Details, first steps, or why it matters"></textarea>',
      actions: [
        { label: 'Cancel', cls: 'btn-ghost' },
        { label: 'Add goal', cls: 'btn-subtle', primary: true, onClick: function (b, box) {
            var title = Life.$('#bk-title', box).value.trim();
            var category = Life.$('#bk-cat', box).value;
            var target = Life.$('#bk-target', box).value;
            var notes = Life.$('#bk-notes', box).value.trim();
            if (!title) {
              var el = Life.$('#bk-title', box);
              el.classList.add('invalid'); el.focus();
              return false;
            }
            var list = getBucket();
            list.push({ id: S.uid('bk'), title: title, category: category, target: target, notes: notes, done: false });
            saveBucket(list);
            Life.toast('Goal added', 'ok');
            Life.reloadPage();
            return true;
          } }
      ]
    });
  }

  // ---------- LIFE WRAPPED ----------
  function statTile(value, label) {
    return '<div class="stat-tile"><div class="stat-value">' + esc(String(value)) + '</div>' +
      '<div class="stat-label">' + esc(label) + '</div></div>';
  }

  function wrappedPage(root) {
    var st = (Life.Gamify && Life.Gamify.status) ? Life.Gamify.status() : null;
    var tasks = S.get('tasks', []) || [];
    var completedTasks = tasks.filter(function (t) { return t.done; }).length;
    var notes = S.get('notes', []) || [];
    var journal = S.get('journal', []) || [];
    var bucket = getBucket();
    var bucketDone = bucket.filter(function (b) { return b.done; }).length;

    var xp = st ? st.xp : 0;
    var level = st ? st.level : 1;
    var streak = st && st.streak ? st.streak.current : 0;
    var tier = (st && st.tier) ? st.tier : 'Rookie';

    var html = '<div class="card ls-wrapped-hero">';
    html += '<div class="ls-wrapped-kicker">' + esc(tier) + ' season</div>';
    html += '<h2>Your year, wrapped</h2>';
    html += '<p class="ls-desc">A quiet recap of how you showed up — tasks, words, and dreams. ' +
      'Everything below is computed from your local data.</p>';
    html += '</div>';

    html += '<div class="stats-grid">';
    html += statTile(completedTasks, 'Tasks completed');
    html += statTile(streak, 'Day streak');
    html += statTile(journal.length, 'Journal entries');
    html += statTile(notes.length, 'Notes kept');
    html += statTile(bucketDone + '/' + bucket.length, 'Bucket goals met');
    html += statTile(xp, 'Total XP · Lv ' + level);
    html += '</div>';

    root.innerHTML = html;
  }

  // ---------- VISION BOARD ----------
  function getVision() {
    var existing = S.get('vision_items', null);
    if (existing) return existing;
    var seeds = [
      { id: S.uid('vs'), title: 'Deep work mastery', quote: 'Focus is the ultimate superpower.', category: 'Career' },
      { id: S.uid('vs'), title: 'Mindful living', quote: 'Peace comes from within.', category: 'Wellness' }
    ];
    saveVision(seeds);
    return seeds;
  }
  function saveVision(list) { S.set('vision_items', list); }

  function visionPage(root) {
    var items = getVision();
    var html = '<div class="ls-toolbar">';
    html += '<div class="ls-summary">The picture you’re building toward</div>';
    html += '<button class="btn btn-primary" id="vs-add">Add vision card</button>';
    html += '</div>';

    if (items.length === 0) {
      html += '<div class="empty"><div class="empty-ico">🖼️</div><h4>Your board is empty</h4>' +
        '<p>Paste a goal, a quote, or a feeling that pulls you forward. Your board is a mirror of where you’re heading.</p></div>';
    } else {
      html += '<div class="ls-grid">';
      items.forEach(function (v) {
        html += '<div class="card ls-vision-card">';
        html += '<div class="ls-vision-top"><span class="chip">' + esc(v.category || 'Vision') + '</span>' +
          '<button class="btn btn-ghost btn-sm vs-del" data-id="' + v.id + '">✕</button></div>';
        html += '<h3>' + esc(v.title || 'Untitled') + '</h3>';
        if (v.quote) html += '<blockquote class="ls-vision-quote">“' + esc(v.quote) + '”</blockquote>';
        html += '</div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;

    root.querySelector('#vs-add').addEventListener('click', openVisionModal);
    Life.$$('.vs-del', root).forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        var id = e.currentTarget.getAttribute('data-id');
        saveVision(getVision().filter(function (x) { return x.id !== id; }));
        Life.toast('Vision card removed', 'info');
        Life.reloadPage();
      });
    });
  }

  function openVisionModal() {
    Life.modal({
      title: 'Add a vision card',
      sub: 'A goal, quote, or aspiration you want to keep in view.',
      body:
        '<label class="field-label">Title</label>' +
        '<input id="vs-title" type="text" placeholder="e.g. Mastery in full-stack" style="margin-bottom:.6rem">' +
        '<label class="field-label">Category</label>' +
        '<select id="vs-cat" style="margin-bottom:.6rem">' + catOptions(['Career', 'Wellness', 'Lifestyle', 'Finance']) + '</select>' +
        '<label class="field-label">Inspiring quote or mantra</label>' +
        '<textarea id="vs-quote" rows="2" placeholder="A line that keeps you going"></textarea>',
      actions: [
        { label: 'Cancel', cls: 'btn-ghost' },
        { label: 'Add card', cls: 'btn-subtle', primary: true, onClick: function (b, box) {
            var title = Life.$('#vs-title', box).value.trim();
            var category = Life.$('#vs-cat', box).value;
            var quote = Life.$('#vs-quote', box).value.trim();
            if (!title) {
              var el = Life.$('#vs-title', box);
              el.classList.add('invalid'); el.focus();
              return false;
            }
            var list = getVision();
            list.push({ id: S.uid('vs'), title: title, category: category, quote: quote });
            saveVision(list);
            Life.toast('Vision card added', 'ok');
            Life.reloadPage();
            return true;
          } }
      ]
    });
  }

  // ---------- register pages ----------
  if (Life.Page) {
    Life.Page.register('timeline', {
      subtitle: 'The moments, milestones, and memories that shaped you.',
      render: timelinePage
    });
    Life.Page.register('bucket', {
      subtitle: 'The things you want to have done before life runs out.',
      render: bucketPage
    });
    Life.Page.register('wrapped', {
      subtitle: 'Your year, quietly wrapped — progress across all of LifeOS.',
      render: wrappedPage
    });
    Life.Page.register('vision', {
      subtitle: 'A board of goals and quotes for where you’re heading.',
      render: visionPage
    });
  }
})();
