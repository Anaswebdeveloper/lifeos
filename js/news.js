/* ============================================================
   LifeOS — news module (RSS, no API keys)

   Personalised feed built from public RSS sources. No API key
   exists anywhere in this app: feeds are fetched directly when
   the browser allows it, and fall back to a public, keyless CORS
   proxy (allorigins) when they don't. Every successful fetch is
   cached locally (IndexedDB, with a localStorage fallback) so
   the feed keeps working offline — clearly labelled as cached.

   Items only ever come from parsed feed XML. Nothing is
   fabricated; if the network and the cache are both empty the
   UI says exactly that.

   Exposes window.LifeOS.News and registers the "news" page.
   ============================================================ */
(function () {
  'use strict';

  var S = window.LifeOSStore;
  var LifeOS = window.LifeOS;
  var CACHE_KEY = 'news-cache';
  var PROXY = 'https://api.allorigins.win/raw?url=';
  var MAX_ITEMS = 200;

  var SOURCE_CATEGORIES = {
    'technology': 'Technology',
    'ai': 'AI & Programming',
    'programming': 'AI & Programming',
    'science': 'Science',
    'space': 'Space',
    'gaming': 'Gaming',
    'business': 'Business',
    'world-news': 'World News',
    'entertainment': 'Entertainment & Culture',
    'sports': 'Sports',
    'history': 'History',
    'general': 'General'
  };

  // Public, keyless RSS sources. They can break or change URL —
  // failures are handled gracefully and users can edit the list.
  var DEFAULT_SOURCES = [
    { label: 'Wired', url: 'https://www.wired.com/feed/rss', category: 'technology' },
    { label: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', category: 'technology' },
    { label: 'Engadget', url: 'https://feeds.feedburner.com/engadget/general', category: 'technology' },
    { label: 'MIT Tech Review', url: 'https://www.technologyreview.com/feed/', category: 'ai' },
    { label: 'Hacker News', url: 'https://hnrss.org/frontpage', category: 'programming' },
    { label: 'Scientific American', url: 'https://www.scientificamerican.com/rss/all_articles.xml', category: 'science' },
    { label: 'Space.com', url: 'https://www.space.com/rss.xml', category: 'space' },
    { label: 'NASA', url: 'https://www.nasa.gov/feed/', category: 'space' },
    { label: 'Kotaku', url: 'https://www.kotaku.com/rss/index.xml', category: 'gaming' },
    { label: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'world-news' },
    { label: 'MarketWatch', url: 'https://feeds.a.dowjones.com/wscpublic/EN/djwsc/markets', category: 'business' }
  ];

  // Interest (from onboarding) → feed categories.
  var INTEREST_MAP = {
    'technology': ['technology'],
    'programming': ['programming', 'technology'],
    'ai': ['ai'],
    'minecraft': ['gaming'],
    'science': ['science', 'space'],
    'space': ['space'],
    'engineering': ['technology'],
    'business': ['business'],
    'entertainment': ['entertainment'],
    'sports': ['sports'],
    'movies': ['entertainment'],
    'music': ['entertainment'],
    'history': ['history'],
    'world news': ['world-news'],
    'gaming': ['gaming']
  };

  // ---------- storage ----------
  function getNews() {
    var n = S.get('news', null);
    if (!n || typeof n !== 'object') n = { sources: [], hidden: {}, lastRefresh: null };
    if (!Array.isArray(n.sources)) n.sources = [];
    if (!n.hidden || typeof n.hidden !== 'object') n.hidden = {};
    if (n.sources.length === 0 && !n.seeded) {
      DEFAULT_SOURCES.forEach(function (d) {
        n.sources.push({ id: S.uid('src'), label: d.label, url: d.url, category: d.category });
      });
      n.seeded = true;
      S.set('news', n);
    }
    return n;
  }
  function saveNews(n) { S.set('news', n); }

  function getBm() {
    var b = S.get('newsBookmarks', null);
    if (!b || typeof b !== 'object') b = { bookmarks: [], read: [], featured: null };
    if (!Array.isArray(b.bookmarks)) b.bookmarks = [];
    if (!Array.isArray(b.read)) b.read = [];
    return b;
  }
  function saveBm(b) { S.set('newsBookmarks', b); }

  // ---------- feed parsing ----------
  function djb2(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return 'i' + Math.abs(h).toString(36);
  }

  function firstText(el, names) {
    for (var i = 0; i < names.length; i++) {
      var t = el.getElementsByTagName(names[i])[0];
      if (t && t.textContent && t.textContent.trim()) return t.textContent.trim();
    }
    return '';
  }

  function stripHtml(s) {
    var d = document.createElement('div');
    d.innerHTML = s;
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function pickThumb(item, descHtml) {
    var mc = item.getElementsByTagName('media:content')[0] || item.getElementsByTagName('mediathumbnail')[0];
    if (mc && mc.getAttribute('url')) return mc.getAttribute('url');
    var en = item.getElementsByTagName('enclosure')[0];
    if (en && en.getAttribute('url') && /image/i.test(en.getAttribute('type') || '')) return en.getAttribute('url');
    if (descHtml) {
      var d = document.createElement('div');
      d.innerHTML = descHtml;
      var og = d.querySelector('meta[property="og:image"]');
      if (og && og.content) return og.content;
      var img = d.querySelector('img');
      if (img && img.src && /^https?:/i.test(img.src)) return img.src;
    }
    return '';
  }

  function parseFeed(xml, source) {
    var doc = new DOMParser().parseFromString(xml, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length) return [];
    var isAtom = doc.documentElement && doc.documentElement.tagName.toLowerCase() === 'feed';
    var nodes = isAtom ? doc.getElementsByTagName('entry') : doc.getElementsByTagName('item');
    var out = [];
    for (var i = 0; i < nodes.length && out.length < 40; i++) {
      var n = nodes[i];
      var title = isAtom
        ? firstText(n, ['title'])
        : firstText(n, ['title']);
      var link = '';
      if (isAtom) {
        var ls = n.getElementsByTagName('link');
        for (var k = 0; k < ls.length; k++) {
          var rel = ls[k].getAttribute('rel');
          if (!rel || rel === 'alternate') { link = ls[k].getAttribute('href'); break; }
        }
      } else {
        link = firstText(n, ['link']);
      }
      if (!title || !link) continue;
      var descRaw = firstText(n, isAtom ? ['summary', 'description'] : ['description', 'content:encoded']);
      var desc = stripHtml(descRaw);
      if (desc.length > 220) desc = desc.slice(0, 217) + '…';
      var pub = firstText(n, isAtom ? ['published', 'updated'] : ['pubDate', 'dc:date', 'date']);
      var pubD = pub ? new Date(pub) : null;
      if (pub && isNaN(pubD.getTime())) pubD = null;
      out.push({
        id: djb2(link + '|' + title),
        title: title,
        desc: desc,
        link: link,
        source: source.label,
        sourceUrl: source.url,
        category: source.category,
        published: pubD ? pubD.toISOString() : null,
        thumb: pickThumb(n, descRaw),
        fetchedAt: new Date().toISOString()
      });
    }
    return out;
  }

  // ---------- network ----------
  function fetchWithTimeout(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var t = setTimeout(function () {
        if (ctrl) ctrl.abort();
        reject(new Error('timeout'));
      }, ms || 10000);
      fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) {
          clearTimeout(t);
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.text();
        })
        .then(resolve)
        .catch(function (e) { clearTimeout(t); reject(e); });
    });
  }

  function fetchFeedText(srcUrl) {
    // Try the feed directly first; fall back to the keyless proxy.
    return fetchWithTimeout(srcUrl, 10000).catch(function () {
      return fetchWithTimeout(PROXY + encodeURIComponent(srcUrl), 15000);
    });
  }

  // ---------- cache ----------
  function getCache() {
    return S.kvGet(CACHE_KEY).then(function (c) { return c && c.items ? c : null; });
  }
  function putCache(cache) {
    return S.kvPut(CACHE_KEY, cache);
  }

  function mergeItems(existing, fresh) {
    var byId = {};
    (existing || []).forEach(function (it) { byId[it.id] = it; });
    fresh.forEach(function (it) {
      if (!byId[it.id] || new Date(it.fetchedAt) > new Date(byId[it.id].fetchedAt)) byId[it.id] = it;
    });
    var all = Object.keys(byId).map(function (k) { return byId[k]; });
    all.sort(function (a, b) {
      var at = a.published ? new Date(a.published).getTime() : 0;
      var bt = b.published ? new Date(b.published).getTime() : 0;
      return bt - at;
    });
    return all.slice(0, MAX_ITEMS);
  }

  function refresh() {
    var news = getNews();
    var sources = news.sources.length ? news.sources : [];
    if (!sources.length) {
      if (LifeOS.toast) LifeOS.toast('Add a news source in the feed settings first.', 'info');
      return Promise.resolve(null);
    }
    var jobs = sources.map(function (src) {
      return fetchFeedText(src.url)
        .then(function (text) { return parseFeed(text, src); })
        .then(function (items) {
          return { src: src, ok: true, items: items };
        })
        .catch(function () { return { src: src, ok: false, items: [] }; });
    });
    return Promise.all(jobs).then(function (results) {
      var okCount = results.filter(function (r) { return r.ok; }).length;
      var fresh = [];
      results.forEach(function (r) { fresh = fresh.concat(r.items); });
      return getCache().then(function (cache) {
        var items = mergeItems(cache ? cache.items : [], fresh);
        var broke = results.filter(function (r) { return !r.ok; });
        if (okCount === 0 && items.length === 0) {
          if (LifeOS.toast) LifeOS.toast('Could not reach any news source and nothing is cached yet.', 'bad');
          return null;
        }
        if (okCount === 0) {
          if (LifeOS.toast) LifeOS.toast('All feeds unreachable — showing cached news.', 'warn');
        } else {
          news.lastRefresh = new Date().toISOString();
          saveNews(news);
          if (LifeOS.toast) LifeOS.toast(
            okCount === results.length
              ? 'News updated from ' + okCount + ' source' + (okCount === 1 ? '' : 's') + '.'
              : 'News updated — ' + broke.length + ' of ' + results.length + ' sources failed',
            okCount === results.length ? 'ok' : 'warn');
        }
        return putCache({ fetchedAt: news.lastRefresh || items[0] && items[0].fetchedAt, items: items }).then(function () {
          renderIfActive();
          renderWidgetAll();
          return items;
        });
      });
    });
  }

  // ---------- personalization ----------
  function interestCats() {
    var interests = S.get('interests', []);
    var cats = {};
    (Array.isArray(interests) ? interests : []).forEach(function (i) {
      var key = String(i || '').toLowerCase().trim();
      var list = INTEREST_MAP[key] || ['general'];
      list.forEach(function (c) { cats[c] = true; });
    });
    return cats;
  }

  function availableCats(news) {
    var cats = {};
    news.sources.forEach(function (s) { cats[s.category] = true; });
    return cats;
  }

  /** First run: auto-hide categories that no interest matches. */
  function personalize(news) {
    if (Object.keys(news.hidden).length) return; // user has chosen manually
    var interests = S.get('interests', []);
    if (!Array.isArray(interests) || !interests.length) return;
    var want = interestCats();
    var have = availableCats(news);
    var touched = false;
    Object.keys(have).forEach(function (c) {
      if (!want[c] && !want['general']) news.hidden[c] = true;
    });
    if (Object.keys(news.hidden).length) {
      saveNews(news);
      touched = true;
    }
    return touched;
  }

  // ---------- item helpers ----------
  function itemByIds(items, ids) {
    var map = {};
    items.forEach(function (it) { map[it.id] = it; });
    return ids.map(function (id) { return map[id]; }).filter(Boolean);
  }
  function recentlyRead(items) {
    var bm = getBm();
    return bm.read.slice(0, 10).map(function (r) {
      return { item: items.filter(function (it) { return it.id === r.id; })[0], at: r.at };
    }).filter(function (x) { return x.item; });
  }
  function isRead(id) {
    return getBm().read.some(function (r) { return r.id === id; });
  }
  function markRead(item) {
    var bm = getBm();
    if (!bm.read.some(function (r) { return r.id === item.id; })) {
      bm.read.unshift({ id: item.id, at: new Date().toISOString() });
      bm.read = bm.read.slice(0, 100);
      saveBm(bm);
    }
  }
  function toggleBookmark(item) {
    var bm = getBm();
    var i = bm.bookmarks.findIndex(function (b) { return b.id === item.id; });
    var on = i === -1;
    if (on) bm.bookmarks.unshift(item);
    else bm.bookmarks.splice(i, 1);
    bm.bookmarks = bm.bookmarks.slice(0, 100);
    saveBm(bm);
    if (LifeOS.toast) LifeOS.toast(on ? 'Saved to your bookshelf.' : 'Removed from your bookshelf.', 'ok');
    if (on) LifeOS.Bump && LifeOS.Bump('newsBookmarked');
    renderIfActive();
    renderWidgetAll();
    return on;
  }
  function setFeatured(item) {
    var bm = getBm();
    var was = bm.featured && bm.featured.id === item.id;
    bm.featured = was ? null : item;
    saveBm(bm);
    if (LifeOS.toast) LifeOS.toast(was ? 'Featured story cleared.' : 'Now featured on your dashboard.', 'ok');
    renderIfActive();
    renderWidgetAll();
  }

  // ---------- rendering: News page ----------
  var activeRoot = null;
  var activeState = { filter: 'all', search: '' };

  function relTime(iso) {
    if (!iso) return '';
    var diff = Date.now() - new Date(iso).getTime();
    var min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return min + ' min ago';
    var hr = Math.floor(min / 60);
    if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago');
    var d = Math.floor(hr / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  }
  function itemDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function visibleItems(items, news, state) {
    var hidden = news.hidden || {};
    var q = state.search.trim().toLowerCase();
    var out = items.filter(function (it) {
      if (state.filter !== 'all' && it.category !== state.filter) return false;
      if (state.filter === 'all' && hidden[it.category]) return false;
      if (q) {
        var hay = (it.title + ' ' + it.desc + ' ' + it.source).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (state.filter === 'bookmarks') {
      var bm = getBm();
      return out.filter(function (it) { return bm.bookmarks.some(function (b) { return b.id === it.id; }); });
    }
    if (state.filter === 'read') {
      return recentlyRead(items).map(function (x) { return x.item; });
    }
    return out;
  }

  function itemCard(item, news, state) {
    var bm = getBm();
    var read = isRead(item.id);
    var book = bm.bookmarks.some(function (b) { return b.id === item.id; });
    var feat = bm.featured && bm.featured.id === item.id;

    var card = document.createElement('article');
    card.className = 'news-card' + (read ? ' is-read' : '');
    card.tabIndex = 0;

    var cat = SOURCE_CATEGORIES[item.category] || item.category;
    var catEl = document.createElement('span');
    catEl.className = 'chip chip-accent news-cat';
    catEl.textContent = cat;

    var main = document.createElement('div');
    main.className = 'news-main';
    var h = document.createElement('h3');
    h.className = 'news-title';
    h.textContent = item.title;
    main.appendChild(h);
    if (item.desc) {
      var p = document.createElement('p');
      p.className = 'news-desc muted';
      p.textContent = item.desc;
      main.appendChild(p);
    }
    var meta = document.createElement('div');
    meta.className = 'news-meta small';
    meta.textContent = item.source + (item.published ? ' · ' + itemDate(item.published) : '');
    main.appendChild(meta);

    var actions = document.createElement('div');
    actions.className = 'news-actions row';
    var readMore = document.createElement('a');
    readMore.className = 'btn btn-ghost btn-sm';
    readMore.href = item.link;
    readMore.target = '_blank';
    readMore.rel = 'noopener';
    readMore.textContent = 'Read';
    readMore.addEventListener('click', function (e) { e.stopPropagation(); markRead(item); });
    var bmBtn = document.createElement('button');
    bmBtn.type = 'button';
    bmBtn.className = 'btn btn-subtle btn-sm' + (book ? ' is-on' : '');
    bmBtn.textContent = book ? '★ Saved' : '☆ Save';
    bmBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleBookmark(item);
    });
    var featBtn = document.createElement('button');
    featBtn.type = 'button';
    featBtn.className = 'btn btn-subtle btn-sm' + (feat ? ' is-on' : '');
    featBtn.textContent = feat ? '◆ Featured' : 'Feature';
    featBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setFeatured(item);
    });
    actions.appendChild(readMore);
    actions.appendChild(bmBtn);
    actions.appendChild(featBtn);

    card.appendChild(catEl);
    card.appendChild(main);
    if (item.thumb && /^https?:/i.test(item.thumb)) {
      var img = document.createElement('img');
      img.className = 'news-thumb';
      img.alt = '';
      img.loading = 'lazy';
      img.src = item.thumb;
      img.onerror = function () { img.remove(); };
      card.appendChild(img);
    }
    card.appendChild(actions);

    function openIt() {
      markRead(item);
      var w = window.open(item.link, '_blank', 'noopener');
      if (!w) {
        var a = document.createElement('a');
        a.href = item.link; a.target = '_blank'; a.rel = 'noopener';
        a.click();
      }
      renderIfActive();
    }
    card.addEventListener('click', openIt);
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === card) openIt(); });
    return card;
  }

  function renderNewsPage(root, opts) {
    activeRoot = root;
    root.innerHTML = '';
    var news = getNews();
    personalize(news);

    // toolbar
    var bar = document.createElement('div');
    bar.className = 'news-toolbar row row-between';
    var left = document.createElement('div');
    left.className = 'row';
    var search = document.createElement('input');
    search.type = 'text';
    search.className = 'input';
    search.placeholder = 'Search headlines…';
    search.setAttribute('aria-label', 'Search headlines');
    search.value = activeState.search;
    var refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'btn btn-primary btn-sm';
    refreshBtn.textContent = 'Refresh';
    var settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'btn btn-ghost btn-sm';
    settingsBtn.textContent = 'Sources & categories';
    left.appendChild(search);
    left.appendChild(refreshBtn);
    left.appendChild(settingsBtn);
    bar.appendChild(left);
    root.appendChild(bar);

    // filter chips
    var cats = ['all', 'bookmarks', 'read'];
    var chipRow = document.createElement('div');
    chipRow.className = 'chips-row news-chips';
    cats.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (activeState.filter === c ? ' active' : '');
      b.textContent = c === 'all' ? 'All' : c === 'bookmarks' ? 'Saved' : 'Recently read';
      b.dataset.filter = c;
      chipRow.appendChild(b);
    });
    var avail = Object.keys(availableCats(news)).sort();
    avail.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (activeState.filter === c ? ' active' : '');
      b.textContent = SOURCE_CATEGORIES[c] || c;
      b.dataset.filter = c;
      chipRow.appendChild(b);
    });
    root.appendChild(chipRow);
    chipRow.addEventListener('click', function (e) {
      var b = e.target.closest('.chip-btn');
      if (!b) return;
      activeState.filter = b.dataset.filter;
      activeState.search = '';
      renderNewsPage(root);
    });

    // status line
    var status = document.createElement('div');
    status.className = 'news-status small muted';
    root.appendChild(status);

    var list = document.createElement('div');
    list.className = 'news-list';
    root.appendChild(list);

    getCache().then(function (cache) {
      var items = cache ? cache.items : [];
      var vis = visibleItems(items, news, activeState);

      if (activeState.filter === 'all') {
        var feat = getBm().featured;
        if (feat && !activeState.search) {
          status.textContent = '';
          var fCard = itemCard(feat, news, activeState);
          fCard.classList.add('news-featured');
          var fTag = document.createElement('div');
          fTag.className = 'news-featured-tag small';
          fTag.textContent = '★ Featured story';
          fCard.appendChild(fTag);
          list.appendChild(fCard);
        }
      }

      if (!items.length) {
        var empty = document.createElement('div');
        empty.className = 'empty';
        empty.innerHTML = '<div class="empty-ico">📰</div><div>No news cached yet</div>' +
          '<div class="small muted">Press refresh to pull your feed from the sources above.</div>';
        var ref = document.createElement('button');
        ref.type = 'button';
        ref.className = 'btn btn-primary';
        ref.textContent = 'Get my feed';
        ref.addEventListener('click', function () { refreshBtn.click(); });
        empty.appendChild(ref);
        list.appendChild(empty);
        return;
      }
      if (!vis.length) {
        var empty2 = document.createElement('div');
        empty2.className = 'empty';
        empty2.innerHTML = '<div class="empty-ico">🔍</div><div>Nothing matches</div>' +
          '<div class="small muted">Try another search term or category.</div>';
        list.appendChild(empty2);
        return;
      }
      status.textContent = '';
      vis.forEach(function (it) { list.appendChild(itemCard(it, news, activeState)); });

      var cachedAt = cache && cache.fetchedAt;
      var stale = !news.lastRefresh || new Date(cachedAt).getTime() > new Date(news.lastRefresh).getTime();
      var note = document.createElement('div');
      note.className = 'news-stale small ' + (stale ? 'is-stale' : '');
      note.textContent = stale
        ? 'Showing cached news from ' + relTime(cachedAt) + ' — refresh to get the latest.'
        : 'Updated ' + relTime(news.lastRefresh);
      status.appendChild(note);

      refreshBtn.addEventListener('click', function () {
        refreshBtn.disabled = true;
        refreshBtn.textContent = 'Refreshing…';
        refresh().then(function () {
          refreshBtn.disabled = false;
          refreshBtn.textContent = 'Refresh';
          renderNewsPage(root);
        });
      });
    });

    settingsBtn.addEventListener('click', function () {
      openSourcesModal(function () {
        renderNewsPage(root);
        renderWidgetAll();
      });
    });

    search.addEventListener('input', function () {
      activeState.search = search.value;
      renderNewsPage(root);
      var ni = activeRoot.querySelector('.news-toolbar input');
      if (ni) {
        ni.focus();
        var pos = ni.value.length;
        ni.setSelectionRange(pos, pos);
      }
    });
  }

  function openSourcesModal(onDone) {
    var news = getNews();
    var body = document.createElement('div');

    var srcList = document.createElement('div');
    srcList.className = 'news-src-list';
    news.sources.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'news-src-row';
      var info = document.createElement('div');
      info.className = 'grow';
      info.innerHTML = '<div class="news-src-label"></div><div class="news-src-url small muted"></div>';
      info.querySelector('.news-src-label').textContent = s.label;
      info.querySelector('.news-src-url').textContent = s.url;
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'btn btn-ghost btn-sm';
      rm.textContent = 'Remove';
      rm.addEventListener('click', function () {
        news.sources = news.sources.filter(function (x) { return x.id !== s.id; });
        saveNews(news);
        renderSources();
      });
      row.appendChild(info);
      row.appendChild(rm);
      srcList.appendChild(row);
    });
    body.appendChild(srcList);

    var addRow = document.createElement('div');
    addRow.className = 'news-add row';
    var addUrl = document.createElement('input');
    addUrl.type = 'url';
    addUrl.className = 'input grow';
    addUrl.placeholder = 'https://example.com/feed.xml';
    var addCat = document.createElement('select');
    addCat.className = 'input';
    Object.keys(SOURCE_CATEGORIES).forEach(function (c) {
      var o = document.createElement('option');
      o.value = c;
      o.textContent = SOURCE_CATEGORIES[c];
      addCat.appendChild(o);
    });
    var addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-primary btn-sm';
    addBtn.textContent = 'Add source';
    addBtn.addEventListener('click', function () {
      var u = addUrl.value.trim();
      if (!/^https?:\/\//i.test(u)) {
        if (LifeOS.toast) LifeOS.toast('Enter a full URL starting with http:// or https://', 'bad');
        return;
      }
      news.sources.push({ id: S.uid('src'), label: u.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0], url: u, category: addCat.value });
      saveNews(news);
      addUrl.value = '';
      renderSources();
      if (LifeOS.toast) LifeOS.toast('Source added — refresh to pull its feed.', 'ok');
    });
    addRow.appendChild(addUrl);
    addRow.appendChild(addCat);
    addRow.appendChild(addBtn);
    body.appendChild(addRow);

    var catHead = document.createElement('div');
    catHead.className = 'divider';
    catHead.textContent = 'Hide categories';
    body.appendChild(catHead);
    var catRows = document.createElement('div');
    catRows.className = 'news-cat-list';
    body.appendChild(catRows);

    function renderSources() {
      var n2 = getNews();
      srcList.innerHTML = '';
      n2.sources.forEach(function (s) {
        var row = document.createElement('div');
        row.className = 'news-src-row';
        var info = document.createElement('div');
        info.className = 'grow';
        info.innerHTML = '<div class="news-src-label"></div><div class="news-src-url small muted"></div>';
        info.querySelector('.news-src-label').textContent = s.label;
        info.querySelector('.news-src-url').textContent = s.url;
        var rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'btn btn-ghost btn-sm';
        rm.textContent = 'Remove';
        rm.addEventListener('click', function () {
          n2.sources = n2.sources.filter(function (x) { return x.id !== s.id; });
          saveNews(n2);
          renderSources();
        });
        row.appendChild(info);
        row.appendChild(rm);
        srcList.appendChild(row);
      });
      catRows.innerHTML = '';
      var cats = Object.keys(availableCats(n2)).sort();
      cats.forEach(function (c) {
        var row = document.createElement('label');
        row.className = 'news-cat-row';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !!n2.hidden[c];
        cb.addEventListener('change', function () {
          n2.hidden[c] = cb.checked;
          if (!cb.checked && !Object.keys(n2.hidden).some(function (k) { return n2.hidden[k]; })) delete n2.hidden;
          saveNews(n2);
        });
        var lab = document.createElement('span');
        lab.textContent = SOURCE_CATEGORIES[c] || c;
        row.appendChild(cb);
        row.appendChild(lab);
        catRows.appendChild(row);
      });
    }
    renderSources();

    LifeOS.modal({
      title: 'News sources',
      sub: 'Feeds are public RSS and need no API key. Broken sources can be removed or replaced.',
      body: body,
      wide: true,
      actions: [
        { label: 'Done', cls: 'btn-primary', primary: true, onClick: function () { if (onDone) onDone(); } }
      ]
    });
  }

  // ---------- rendering: dashboard widget ----------
  var widgetRoots = [];
  function renderWidgetAll() {
    widgetRoots.forEach(function (root) {
      if (root.isConnected) renderNewsWidget(root);
      else widgetRoots = widgetRoots.filter(function (x) { return x !== root; });
    });
  }
  function renderNewsWidget(root) {
    root.innerHTML = '';
    var box = document.createElement('div');
    box.className = 'news-widget';
    root.appendChild(box);

    getCache().then(function (cache) {
      var items = cache ? cache.items : [];
      var bm = getBm();
      var news = getNews();

      if (bm.featured) {
        var f = document.createElement('div');
        f.className = 'news-widget-feat';
        f.innerHTML = '<div class="nw-tag">★ Featured</div><div class="nw-title"></div><div class="nw-meta small muted"></div>';
        f.querySelector('.nw-title').textContent = bm.featured.title;
        f.querySelector('.nw-meta').textContent = bm.featured.source + (bm.featured.published ? ' · ' + itemDate(bm.featured.published) : '');
        var a = document.createElement('a');
        a.className = 'btn btn-ghost btn-sm';
        a.href = bm.featured.link;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'Read';
        f.appendChild(a);
        box.appendChild(f);
      }

      var vis = items
        .filter(function (it) { return !news.hidden[it.category]; })
        .slice(0, 3);

      if (!bm.featured && !vis.length) {
        box.innerHTML = '<div class="empty"><div class="empty-ico">📰</div><div>No news yet</div>' +
          '<div class="small muted">Refresh your feed to start reading.</div></div>';
      } else if (vis.length) {
        var list = document.createElement('div');
        list.className = 'news-widget-list';
        vis.forEach(function (it) {
          var row = document.createElement('a');
          row.className = 'news-widget-item';
          row.href = it.link;
          row.target = '_blank';
          row.rel = 'noopener';
          row.innerHTML = '<div class="nwi-title"></div><div class="nwi-meta small muted"></div>';
          row.querySelector('.nwi-title').textContent = it.title;
          row.querySelector('.nwi-meta').textContent = it.source;
          list.appendChild(row);
        });
        box.appendChild(list);
      }

      var link = document.createElement('a');
      link.className = 'news-widget-link btn btn-ghost btn-sm';
      link.href = '#/news';
      link.textContent = 'Open news';
      box.appendChild(link);

      var note = document.createElement('div');
      note.className = 'news-stale small ' + ((!news.lastRefresh || (cache && new Date(cache.fetchedAt) > new Date(news.lastRefresh))) ? 'is-stale' : '');
      note.textContent = news.lastRefresh ? ('Updated ' + relTime(news.lastRefresh)) : 'Refresh to load your feed';
      box.appendChild(note);
    });
  }

  // ---------- public ----------
  LifeOS.News = {
    refresh: refresh,
    getCache: getCache,
    availableCats: function () { return Object.keys(availableCats(getNews())).sort(); },
    interestCats: interestCats,
    toggleBookmark: toggleBookmark,
    setFeatured: setFeatured,
    markRead: markRead,
    isRead: isRead,
    recentlyRead: recentlyRead,
    getNews: getNews,
    getBm: getBm
  };

  LifeOS.Page.register('news', {
    subtitle: 'Personalized headlines from your own RSS sources — cached locally, no API key, works offline from cache.',
    render: function (root) {
      activeState.search = '';
      renderNewsPage(root);
      // First-ever visit: pull the feed once in the background.
      var n = getNews();
      if (!n.lastRefresh && n.sources.length) refresh();
    }
  });

  LifeOS.WidgetDefs = LifeOS.WidgetDefs || {};
  LifeOS.WidgetDefs.news = {
    name: 'News',
    desc: 'Your personalized feed, cached offline',
    icon: '📰',
    defaultSpan: 6,
    render: function (container) {
      widgetRoots.push(container);
      renderNewsWidget(container);
    }
  };
})();
