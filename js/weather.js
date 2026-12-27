/* ============================================================
   LifeOS — weather module
   Key-free weather from Open-Meteo (no API key anywhere in the
   app). Data is fetched only on explicit user action (search a
   city, use my location, refresh) — never automatically — and
   every successful response is cached locally so the widget
   keeps working offline, clearly labelled as cached.
   Location access happens only when the user taps the button.

   Exposes window.LifeOS.Weather
   ============================================================ */
(function () {
  'use strict';

  var S = window.LifeOSStore;
  var LifeOS = window.LifeOS;

  var FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
  var GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  var CACHE_KEY = 'weather-cache';

  // WMO weather code → [label, icon, theme-group]
  var WMO = {
    0: ['Clear', '☀️', 'clear'], 1: ['Mostly clear', '🌤️', 'clear'],
    2: ['Partly cloudy', '⛅', 'clouds'], 3: ['Overcast', '☁️', 'clouds'],
    45: ['Fog', '🌫️', 'fog'], 48: ['Freezing fog', '🌫️', 'fog'],
    51: ['Light drizzle', '🌦️', 'rain'], 53: ['Drizzle', '🌦️', 'rain'],
    55: ['Heavy drizzle', '🌧️', 'rain'], 56: ['Freezing drizzle', '🌧️', 'rain'],
    57: ['Freezing drizzle', '🌧️', 'rain'],
    61: ['Light rain', '🌦️', 'rain'], 63: ['Rain', '🌧️', 'rain'],
    65: ['Heavy rain', '🌧️', 'rain'], 66: ['Freezing rain', '🌧️', 'rain'],
    67: ['Freezing rain', '🌧️', 'rain'],
    71: ['Light snow', '🌨️', 'snow'], 73: ['Snow', '🌨️', 'snow'],
    75: ['Heavy snow', '❄️', 'snow'], 77: ['Snow grains', '❄️', 'snow'],
    80: ['Light showers', '🌦️', 'rain'], 81: ['Showers', '🌧️', 'rain'],
    82: ['Heavy showers', '🌧️', 'rain'], 85: ['Snow showers', '🌨️', 'snow'],
    86: ['Snow showers', '❄️', 'snow'],
    95: ['Thunderstorm', '⛈️', 'storm'], 96: ['Storm, hail', '⛈️', 'storm'],
    99: ['Storm, hail', '⛈️', 'storm']
  };
  function wmo(code) { return WMO[code] || ['—', '🌡️', 'clouds']; }

  // ---------- prefs ----------
  function getPrefs() {
    var p = S.get('weather', null);
    if (!p || typeof p !== 'object') p = { unit: 'C', loc: null };
    if (p.unit !== 'F') p.unit = 'C';
    return p;
  }
  function savePrefs(p) { S.set('weather', p); }

  // ---------- unit conversion (data is stored metric) ----------
  function temp(c) {
    var p = getPrefs();
    return p.unit === 'F' ? Math.round(c * 9 / 5 + 32) : Math.round(c);
  }
  function wind(kmh) {
    var p = getPrefs();
    return p.unit === 'F' ? Math.round(kmh * 0.621371) + ' mph' : Math.round(kmh) + ' km/h';
  }
  function deg() { return getPrefs().unit === 'F' ? '°F' : '°C'; }

  // ---------- alerts (local heuristics on live data, clearly labelled) ----------
  function deriveAlerts(data) {
    var out = [], cur = data.current, daily = data.daily || {};
    if (cur.weather_code >= 95) out.push('Thunderstorm — severe weather in progress');
    if (cur.weather_code === 96 || cur.weather_code === 99) out.push('Hail possible with the storm');
    if (cur.wind_speed_10m >= 38) out.push('Strong winds: ' + wind(cur.wind_speed_10m));
    if (cur.temperature_2m >= 35) out.push('Heat: it reads ' + temp(cur.temperature_2m) + deg() + ' right now');
    if (cur.temperature_2m <= -10) out.push('Freezing conditions: ' + temp(cur.temperature_2m) + deg());
    if (daily.temperature_2m_min && daily.temperature_2m_min[0] != null && daily.temperature_2m_min[0] <= -5) {
      out.push('Below freezing expected today (' + temp(daily.temperature_2m_min[0]) + deg() + ')');
    }
    return out;
  }

  // ---------- network ----------
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, ms || 12000);
      promise.then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
        function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }

  function fetchForecast(loc) {
    var q = new URLSearchParams({
      latitude: loc.lat, longitude: loc.lon,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
      hourly: 'temperature_2m,weather_code',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
      forecast_days: 6, timezone: 'auto'
    });
    return withTimeout(fetch(FORECAST_URL + '?' + q.toString()).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }), 12000);
  }

  function searchCities(q) {
    var query = new URLSearchParams({ name: q, count: 6, language: 'en', format: 'json' });
    return withTimeout(fetch(GEOCODE_URL + '?' + query.toString()).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }), 12000);
  }

  // ---------- cache ----------
  function getCache() { return S.kvGet(CACHE_KEY).then(function (c) { return c || null; }); }
  function putCache(cache) { return S.kvPut(CACHE_KEY, cache).then(function () { return cache; }); }

  function refresh() {
    var p = getPrefs();
    if (!p.loc) {
      if (LifeOS.toast) LifeOS.toast('Set a location first — search a city or use your location.', 'info');
      return Promise.resolve(null);
    }
    return fetchForecast(p.loc).then(function (data) {
      data.alerts = deriveAlerts(data);
      var cache = { fetchedAt: new Date().toISOString(), loc: p.loc, data: data };
      return putCache(cache).then(function () {
        if (LifeOS.toast) LifeOS.toast('Weather updated for ' + p.loc.name + '.', 'ok');
        renderAll();
        return data;
      });
    }).catch(function () {
      return getCache().then(function (cache) {
        if (cache) {
          if (LifeOS.toast) LifeOS.toast('Weather service unreachable — showing cached data.', 'warn');
          renderAll();
        } else if (LifeOS.toast) {
          LifeOS.toast('Weather unavailable and nothing is cached yet.', 'bad');
        }
        return null;
      });
    });
  }

  function searchCity(q) {
    q = String(q || '').trim();
    if (!q) return Promise.resolve([]);
    return searchCities(q).then(function (json) {
      return (json.results || []).map(function (r) {
        return {
          name: [r.name, r.admin1 && r.admin1 !== r.name ? r.admin1 : null, r.country && r.country_code ? r.country : null].filter(Boolean).join(', '),
          nameKey: r.name || '', lat: r.latitude, lon: r.longitude,
          admin1: r.admin1 || '', country: r.country || ''
        };
      });
    }).catch(function () { return []; });
  }

  function selectCity(city) {
    var p = getPrefs();
    p.loc = { name: city.name, lat: city.lat, lon: city.lon };
    savePrefs(p);
    if (LifeOS.toast) LifeOS.toast('Showing weather for ' + city.name + '.', 'ok');
    renderAll();
    return refresh();
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      if (LifeOS.toast) LifeOS.toast('Geolocation is not supported in this browser.', 'bad');
      return Promise.resolve();
    }
    var p = getPrefs();
    return new Promise(function (resolve, reject) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        p.loc = { name: 'My location', lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4) };
        savePrefs(p);
        resolve();
      }, function (err) {
        if (LifeOS.toast) {
          LifeOS.toast(err && err.code === 1
            ? 'Location permission was denied — search for a city instead.'
            : 'Could not get your location — search for a city instead.', 'bad');
        }
        reject(err);
      }, { timeout: 10000 });
    }).then(function () {
      if (LifeOS.toast) LifeOS.toast('Weather set to your current location.', 'ok');
      return refresh();
    });
  }

  function clearLocation() {
    var p = getPrefs();
    p.loc = null;
    savePrefs(p);
    S.kvDel(CACHE_KEY);
    if (document.body.dataset.weather) delete document.body.dataset.weather;
    renderAll();
  }

  function setUnit(u) {
    var p = getPrefs();
    p.unit = u === 'F' ? 'F' : 'C';
    savePrefs(p);
    renderAll();
  }

  // ---------- rendering ----------
  function applyTheme(cache) {
    var group = 'clear';
    if (cache && cache.data && cache.data.current) group = wmo(cache.data.current.weather_code)[2];
    if (LifeOS.getSettings && !LifeOS.getSettings().weatherTheme) group = '';
    document.body.dataset.weather = group || '';
  }

  function hourLabel(iso) {
    var d = new Date(iso);
    var h = d.getHours();
    var ap = h < 12 ? 'am' : 'pm';
    h = h % 12 || 12;
    var m = d.getMinutes();
    return h + (m ? ':' + String(m).padStart(2, '0') : '') + ap;
  }

  function dayLabel(iso) {
    var d = new Date(iso + 'T00:00');
    return d.toLocaleDateString([], { weekday: 'short' });
  }

  function relTime(iso) {
    var diff = Date.now() - new Date(iso).getTime();
    var min = Math.floor(diff / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return min + ' min ago';
    var hr = Math.floor(min / 60);
    if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago');
    return Math.floor(hr / 24) + ' day' + (Math.floor(hr / 24) > 1 ? 's' : '') + ' ago';
  }

  function renderWidget(root) {
    root.innerHTML = '';
    var p = getPrefs();

    // search row (always available)
    var search = document.createElement('div');
    search.className = 'weather-search row';
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'input weather-search-input';
    input.placeholder = 'Search a city…';
    input.setAttribute('aria-label', 'Search a city for weather');
    var sBtn = document.createElement('button');
    sBtn.type = 'button';
    sBtn.className = 'btn btn-subtle btn-sm';
    sBtn.textContent = 'Search';
    var locBtn = document.createElement('button');
    locBtn.type = 'button';
    locBtn.className = 'btn btn-subtle btn-sm';
    locBtn.textContent = '📍 My location';
    search.appendChild(input);
    search.appendChild(sBtn);
    search.appendChild(locBtn);
    root.appendChild(search);

    var results = document.createElement('div');
    results.className = 'weather-results';
    root.appendChild(results);

    function doSearch() {
      var q = input.value.trim();
      if (!q) return;
      searchCity(q).then(function (cities) {
        results.innerHTML = '';
        if (!cities.length) {
          results.innerHTML = '<div class="muted small">No cities found — check the spelling and try again.</div>';
          return;
        }
        cities.forEach(function (c) {
          var item = document.createElement('button');
          item.type = 'button';
          item.className = 'weather-result';
          item.innerHTML = '<span class="wr-name"></span><span class="wr-region muted small"></span>';
          item.querySelector('.wr-name').textContent = c.name;
          item.querySelector('.wr-region').textContent = c.admin1 ? c.admin1 : c.country;
          item.addEventListener('click', function () {
            results.innerHTML = '';
            input.value = '';
            selectCity(c);
          });
          results.appendChild(item);
        });
      });
    }
    sBtn.addEventListener('click', doSearch);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') doSearch(); });
    locBtn.addEventListener('click', function () { useMyLocation(); });

    // main area, filled from cache (or empty state) below
    var body = document.createElement('div');
    body.className = 'weather-body';
    root.appendChild(body);

    getCache().then(function (cache) {
      body.innerHTML = '';
      if (!cache || !cache.data) {
        var empty = document.createElement('div');
        empty.className = 'empty';
        if (p.loc) {
          empty.innerHTML = '<div class="empty-ico">🌥️</div>' +
            '<div>No weather cached for ' + escHtml(p.loc.name) + ' yet.</div>' +
            '<div class="small muted">Press refresh to pull the latest forecast.</div>';
        } else {
          empty.innerHTML = '<div class="empty-ico">🌥️</div>' +
            '<div>No location set</div>' +
            '<div class="small muted">Search a city or use your location to get started.</div>';
        }
        var ref = document.createElement('button');
        ref.type = 'button';
        ref.className = 'btn btn-primary btn-sm';
        ref.textContent = p.loc ? 'Refresh weather' : 'Get started';
        ref.addEventListener('click', function () {
          if (p.loc) refresh();
          else locBtn.click();
        });
        empty.appendChild(ref);
        body.appendChild(empty);
        applyTheme(null);
        return;
      }

      var d = cache.data, cur = d.current, hour = d.hourly, daily = d.daily;
      var sameLoc = p.loc && cache.loc &&
        Math.abs(p.loc.lat - cache.loc.lat) < 0.01 && Math.abs(p.loc.lon - cache.loc.lon) < 0.01;

      // unit + refresh controls
      var top = document.createElement('div');
      top.className = 'row row-between';
      var left = document.createElement('div');
      left.className = 'weather-place';
      left.textContent = cache.loc.name;
      var unitWrap = document.createElement('div');
      unitWrap.className = 'row';
      ['C', 'F'].forEach(function (u) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-sm ' + (getPrefs().unit === u ? 'btn-primary' : 'btn-subtle');
        b.textContent = '°' + u;
        b.addEventListener('click', function () { setUnit(u); });
        unitWrap.appendChild(b);
      });
      var refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.className = 'btn btn-subtle btn-sm';
      refreshBtn.textContent = 'Refresh';
      refreshBtn.addEventListener('click', function () { refresh(); });
      top.appendChild(left);
      top.appendChild(unitWrap);
      top.appendChild(refreshBtn);
      body.appendChild(top);

      var stale = !sameLoc;
      var note = document.createElement('div');
      note.className = 'weather-note ' + (stale ? 'is-stale' : '');
      note.textContent = stale
        ? 'Cached ' + relTime(cache.fetchedAt) + ' · ' + cache.loc.name
        : 'Updated ' + relTime(cache.fetchedAt);
      body.appendChild(note);

      // current conditions
      var w = wmo(cur.weather_code);
      var now = document.createElement('div');
      now.className = 'weather-now';
      now.innerHTML =
        '<span class="weather-temp"></span>' +
        '<div class="weather-now-mid"><div class="weather-cond"></div><div class="weather-feels"></div></div>' +
        '<span class="weather-icon"></span>';
      now.querySelector('.weather-temp').textContent = temp(cur.temperature_2m) + deg();
      now.querySelector('.weather-cond').textContent = w[0];
      now.querySelector('.weather-feels').textContent = 'Feels like ' + temp(cur.apparent_temperature) + deg();
      now.querySelector('.weather-icon').textContent = w[1];
      body.appendChild(now);

      var details = document.createElement('div');
      details.className = 'weather-details';
      var high = daily.temperature_2m_max[0], low = daily.temperature_2m_min[0];
      [
        ['Humidity', cur.relative_humidity_2m + ' %'],
        ['Wind', wind(cur.wind_speed_10m)],
        ['High / Low', temp(high) + deg() + ' / ' + temp(low) + deg()]
      ].forEach(function (row) {
        var cell = document.createElement('div');
        cell.className = 'weather-detail';
        var lab = document.createElement('div');
        lab.className = 'wd-label';
        lab.textContent = row[0];
        var val = document.createElement('div');
        val.className = 'wd-value';
        val.textContent = row[1];
        cell.appendChild(lab);
        cell.appendChild(val);
        details.appendChild(cell);
      });
      body.appendChild(details);

      // alerts (derived locally, labelled)
      if (d.alerts && d.alerts.length) {
        var al = document.createElement('div');
        al.className = 'weather-alerts';
        al.innerHTML = '<div class="wa-title">Local advisories</div>';
        d.alerts.forEach(function (a) {
          var li = document.createElement('div');
          li.className = 'wa-item';
          li.textContent = '⚠ ' + a;
          al.appendChild(li);
        });
        body.appendChild(al);
      }

      // hourly strip (next 8 readings from the current time)
      if (hour && hour.time && hour.time.length) {
        var idx = hour.time.indexOf(cur.time);
        if (idx === -1) idx = 0;
        var hourlyBox = document.createElement('div');
        hourlyBox.className = 'weather-section';
        hourlyBox.innerHTML = '<div class="ws-title">Next hours</div>';
        var strip = document.createElement('div');
        strip.className = 'weather-hourly';
        for (var i = idx; i < Math.min(idx + 8, hour.time.length); i++) {
          var h = document.createElement('div');
          h.className = 'weather-hour';
          var hh = document.createElement('div');
          hh.className = 'wh-time';
          hh.textContent = i === idx ? 'Now' : hourLabel(hour.time[i]);
          var hi = document.createElement('div');
          hi.className = 'wh-icon';
          hi.textContent = wmo(hour.weather_code[i])[1];
          var ht = document.createElement('div');
          ht.className = 'wh-temp';
          ht.textContent = temp(hour.temperature_2m[i]) + deg();
          h.appendChild(hh); h.appendChild(hi); h.appendChild(ht);
          strip.appendChild(h);
        }
        hourlyBox.appendChild(strip);
        body.appendChild(hourlyBox);
      }

      // 6-day
      if (daily && daily.time && daily.time.length) {
        var dBox = document.createElement('div');
        dBox.className = 'weather-section';
        dBox.innerHTML = '<div class="ws-title">6-day forecast</div>';
        var grid = document.createElement('div');
        grid.className = 'weather-daily';
        for (var j = 0; j < Math.min(6, daily.time.length); j++) {
          var cell = document.createElement('div');
          cell.className = 'weather-day';
          var dd = document.createElement('div');
          dd.className = 'wd-day';
          dd.textContent = j === 0 ? 'Today' : dayLabel(daily.time[j]);
          var di = document.createElement('div');
          di.className = 'wd-icon';
          di.textContent = wmo(daily.weather_code[j])[1];
          var dts = document.createElement('div');
          dts.className = 'wd-range';
          dts.textContent = temp(daily.temperature_2m_min[j]) + ' – ' + temp(daily.temperature_2m_max[j]) + deg();
          cell.appendChild(dd); cell.appendChild(di); cell.appendChild(dts);
          grid.appendChild(cell);
        }
        dBox.appendChild(grid);
        body.appendChild(dBox);
      }

      // remove location
      if (p.loc && sameLoc) {
        var clr = document.createElement('button');
        clr.type = 'button';
        clr.className = 'btn btn-ghost btn-sm weather-clear';
        clr.textContent = 'Remove this location';
        clr.addEventListener('click', clearLocation);
        body.appendChild(clr);
      }

      applyTheme(cache);
    });
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var boundRoots = [];
  function renderAll() {
    boundRoots.forEach(function (root) {
      if (root.isConnected) renderWidget(root);
      else boundRoots = boundRoots.filter(function (x) { return x !== root; });
    });
  }

  // ---------- public API ----------
  window.LifeOS.Weather = {
    refresh: refresh,
    searchCity: searchCity,
    selectCity: selectCity,
    useMyLocation: useMyLocation,
    clearLocation: clearLocation,
    setUnit: setUnit,
    getPrefs: getPrefs,
    getCache: getCache,
    renderWidget: renderWidget,
    wmo: wmo
  };

  // Self-register as a dashboard widget definition (the dashboard
  // collects these in its widget library).
  LifeOS.WidgetDefs = LifeOS.WidgetDefs || {};
  LifeOS.WidgetDefs.weather = {
    name: 'Weather',
    desc: 'Local forecast with cached offline data',
    icon: '🌤️',
    defaultSpan: 6,
    render: function (container) {
      boundRoots.push(container);
      renderWidget(container);
    }
  };
})();
