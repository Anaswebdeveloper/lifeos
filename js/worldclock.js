(function () {
  'use strict';

  var S = window.LifeOSStore;
  var Life = window.LifeOS;

  // Page definition for World Clock
  var def = {
    subtitle: 'Add IANA timezones to track',
    render: function (content, id) {
      var container = document.getElementById('page-root');
      container.innerHTML = '';

      var h1 = document.createElement('h1');
      h1.textContent = Life.TITLES.worldclock || 'World Clock';
      container.appendChild(h1);

      var subtitle = document.createElement('p');
      subtitle.className = 'page-subtitle';
      subtitle.textContent = this.subtitle;
      container.appendChild(subtitle);

      var zonesList = document.createElement('div');
      zonesList.className = 'page-content';

      var zones = S.get('worldclock', { zones: [] }).zones;
      if (zones.length === 0) {
        zonesList.innerHTML = '<p class="empty-state">No timezones added yet. Click below to add one.</p>';
      } else {
        var ul = document.createElement('ul');
        ul.className = 'zone-list';
        zones.forEach(function (zone) {
          var li = document.createElement('li');
          li.className = 'zone-item';
          var span = document.createElement('span');
          span.className = 'zone-name';
          span.textContent = zone;
          var spanTime = document.createElement('span');
          spanTime.className = 'zone-time';
          spanTime.textContent = new Date().toLocaleTimeString('en-US', { timeZone: zone });
          li.appendChild(span);
          li.appendChild(spanTime);
          ul.appendChild(li);
        });
        zonesList.appendChild(ul);
      }

      container.appendChild(zonesList);

      var addBtn = document.createElement('button');
      addBtn.className = 'btn-primary';
      addBtn.textContent = 'Add Timezone';
      addBtn.onclick = function () {
        var tz = prompt('Enter IANA timezone (e.g. "America/New_York", "Europe/London"):');
        if (tz) {
          var zones = S.get('worldclock', { zones: [] }).zones;
          if (!zones.includes(tz)) {
            zones.push(tz);
            S.set('worldclock', { zones: zones });
            LifeOS.reloadPage();
          } else {
            LifeOS.toast('That timezone is already added.', 'warn');
          }
        }
      };
      container.appendChild(addBtn);

      // Respect reduced motion
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // Skip animation, just show current time immediately
      }
    }
  };

  Life.Page.register('worldclock', def);
})();