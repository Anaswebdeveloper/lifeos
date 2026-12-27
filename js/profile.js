/* ============================================================
   LifeOS — profile & onboarding
   Defines window.ProfileOnboarding (onboarding form) and the
   "My Profile" page. No avatar ever leaves the device.
   ============================================================ */
(function () {
  'use strict';

  var S = window.LifeOSStore;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var COLOR_HEX = {
    Indigo: '#4f5bff', Teal: '#0d9488', Rose: '#e11d48',
    Amber: '#d97706', Violet: '#7c3aed', Graphite: '#52525b'
  };

  var GENDERS = ['', 'Female', 'Male', 'Non-binary', 'Other'];

  function parseInterests(raw) {
    return String(raw || '').split(',')
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function isFutureOrInvalid(dob) {
    if (!dob) return true;
    var d = new Date(dob + 'T00:00:00');
    if (isNaN(d.getTime())) return true;
    var now = new Date();
    if (d > now) return true;
    if (LifeOS.age(dob) > 120) return true;
    return false;
  }

  // ---------- Onboarding ----------
  var pendingAvatar = null; // data url chosen during onboarding

  window.ProfileOnboarding = {
    start: function () {
      pendingAvatar = LifeOS.avatarData || null;
      var form = $('#onboarding-form');
      if (!form) return;

      var nameIn = $('#ob-name');
      var dobIn = $('#ob-dob');
      var genderIn = $('#ob-gender');
      var picIn = $('#ob-picture');
      var picPreview = $('#ob-pic-preview');
      var picRemove = $('#ob-pic-remove');
      var bioIn = $('#ob-bio');
      var bioCount = $('#ob-bio-count');
      var colors = $('#ob-colors');

      // bio counter
      bioIn.addEventListener('input', function () {
        bioCount.textContent = bioIn.value.length;
      });

      // color swatches (radiogroup)
      function selectColor(btn) {
        $$('.swatch', colors).forEach(function (s) {
          s.classList.remove('active');
          s.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-checked', 'true');
      }
      $$('.swatch', colors).forEach(function (btn) {
        btn.addEventListener('click', function () { selectColor(btn); });
      });

      // picture pick
      function paintPreview() {
        picPreview.innerHTML = '';
        if (pendingAvatar) {
          var img = document.createElement('img');
          img.src = pendingAvatar;
          img.alt = 'Profile picture preview';
          picPreview.appendChild(img);
          picRemove.classList.remove('hidden');
        } else {
          picPreview.innerHTML = '<span>Preview</span>';
          picRemove.classList.add('hidden');
        }
      }
      picIn.addEventListener('change', function () {
        var f = picIn.files && picIn.files[0];
        if (!f) return;
        S.fileToDataUrl(f, 320).then(function (dataUrl) {
          pendingAvatar = dataUrl;
          picIn.value = '';
          paintPreview();
        }).catch(function () {
          LifeOS.toast('That image could not be loaded.', 'bad');
        });
      });
      picRemove.addEventListener('click', function () {
        pendingAvatar = null;
        picIn.value = '';
        paintPreview();
      });

      function errFor(field, msg) {
        var el = $('[data-error-for="' + field + '"]', form);
        if (el) el.textContent = msg || '';
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();

        var name = nameIn.value.trim();
        var dob = dobIn.value;

        errFor('name', '');
        errFor('dob', '');

        if (!name) {
          errFor('name', 'Please enter your name.');
          nameIn.focus();
          return;
        }
        if (!dob) {
          errFor('dob', 'Please pick your date of birth.');
          dobIn.focus();
          return;
        }
        if (isFutureOrInvalid(dob)) {
          errFor('dob', 'That date is in the future or not valid.');
          dobIn.focus();
          return;
        }

        var selectedColor = null;
        $$('.swatch', colors).forEach(function (s) {
          if (s.getAttribute('aria-checked') === 'true') selectedColor = s.dataset.color;
        });

        var profile = {
          name: name,
          dob: dob,
          gender: genderIn.value || '',
          color: selectedColor ? COLOR_HEX[selectedColor] : null,
          colorName: selectedColor || '',
          interests: parseInterests($('#ob-interests').value),
          bio: bioIn.value.trim(),
          createdAt: new Date().toISOString()
        };

        S.set('profile', profile);
        S.set('onboardingDone', { at: profile.createdAt });

        var finish = function () {
          LifeOS.avatarData = pendingAvatar;
          LifeOS.Award('first-steps', true);
          LifeOS.showShell();
          LifeOS.navigateTo('dashboard');
          LifeOS.toast('Welcome, ' + name + ' — your space is ready.', 'ok');
        };

        if (pendingAvatar) {
          S.saveAvatar(pendingAvatar).then(function () {
            finish();
          }, finish);
        } else {
          S.removeAvatar().then(function () {
            finish();
          }, finish);
        }
      });

      paintPreview();
      nameIn.focus();
    }
  };

  // ---------- My Profile page ----------
  LifeOS.Page.register('profile', {
    subtitle: 'Your details, all stored on this device.',
    render: function (content) {
      var p = LifeOS.getProfile() || {};
      var created = S.get('onboardingDone', null);

      // completion
      var checks = [
        !!p.name, !!p.dob, !!p.gender, !!p.bio,
        (p.interests && p.interests.length) > 0, !!p.color, !!LifeOS.avatarData
      ];
      var done = checks.filter(Boolean).length;
      var pct = Math.round((done / checks.length) * 100);

      // hero
      var hero = document.createElement('div');
      hero.className = 'card';
      var head = document.createElement('div');
      head.className = 'card-head';
      head.innerHTML = '<h3>Profile</h3>';
      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-ghost btn-sm';
      editBtn.textContent = 'Edit profile';
      head.appendChild(editBtn);
      hero.appendChild(head);

      var body = document.createElement('div');
      body.className = 'profile-hero';
      var av = document.createElement('div');
      av.className = 'avatar avatar-lg';
      LifeOS.renderAvatar(av, p);
      body.appendChild(av);
      var info = document.createElement('div');
      info.innerHTML =
        '<div class="ph-name">' + LifeOS.esc(p.name || '—') + '</div>' +
        '<div class="ph-meta">' +
        (p.dob ? '<span>' + LifeOS.age(p.dob) + ' years</span><span>·</span>' : '') +
        (p.dob ? '<span>born ' + LifeOS.fmtShort(p.dob) + '</span><span>·</span>' : '') +
        (p.gender ? '<span>' + LifeOS.esc(p.gender) + '</span>' : '') +
        '</div>';
      if (p.interests && p.interests.length) {
        var chips = document.createElement('div');
        chips.className = 'interest-chips';
        p.interests.forEach(function (i) {
          var c = document.createElement('span');
          c.className = 'chip';
          c.textContent = i;
          chips.appendChild(c);
        });
        info.appendChild(chips);
      }
      body.appendChild(info);
      hero.appendChild(body);
      content.appendChild(hero);

      // completion card
      var comp = document.createElement('div');
      comp.className = 'card';
      comp.innerHTML =
        '<div class="card-head"><h3>Profile completeness</h3><span class="muted">' + pct + '%</span></div>' +
        '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
        (pct < 100 ? '<p class="muted" style="font-size:var(--fs-sm);margin-top:.6rem">Add a few optional details to fill this in.</p>' : '');
      content.appendChild(comp);

      // details card
      var det = document.createElement('div');
      det.className = 'card';
      det.innerHTML =
        '<div class="card-head"><h3>Details</h3></div>' +
        '<div class="detail-grid">' +
        detailRow('Name', p.name || '—') +
        detailRow('Date of birth', p.dob ? LifeOS.fmtShort(p.dob) : '—') +
        detailRow('Gender', p.gender || '—') +
        detailRow('Favorite color', p.colorName ? '<span class="swatch-dot" style="background:' + p.color + '"></span> ' + p.colorName : '—') +
        detailRow('Bio', p.bio || '—') +
        detailRow('Member since', created && created.at ? LifeOS.fmtDate(new Date(created.at), { year: 'numeric', month: 'long', day: 'numeric' }) : '—') +
        '</div>';
      content.appendChild(det);

      editBtn.addEventListener('click', function () { openEdit(p); });
    }
  });

  function detailRow(label, val) {
    var isHtml = String(val).indexOf('<') > -1;
    return '<div class="detail-row"><span class="detail-label">' + LifeOS.esc(label) + '</span>' +
      '<span class="detail-value">' + (isHtml ? val : LifeOS.esc(val)) + '</span></div>';
  }

  function openEdit(p) {
    pendingAvatar = LifeOS.avatarData || null;
    var form = document.createElement('form');
    form.noValidate = true;
    form.innerHTML =
      '<div class="ob-field">' +
      '<label for="ep-name">Full name <span class="req">*</span></label>' +
      '<input id="ep-name" type="text" value="' + LifeOS.esc(p.name || '') + '" required />' +
      '<p class="field-error" data-error-for="ename"></p>' +
      '</div>' +
      '<div class="ob-grid">' +
      '<div class="ob-field"><label for="ep-dob">Date of birth <span class="req">*</span></label>' +
      '<input id="ep-dob" type="date" value="' + LifeOS.esc(p.dob || '') + '" required />' +
      '<p class="field-error" data-error-for="edob"></p></div>' +
      '<div class="ob-field"><label for="ep-gender">Gender <span class="opt">(optional)</span></label>' +
      '<select id="ep-gender">' + GENDERS.map(function (g) {
        var sel = (p.gender || '') === g ? ' selected' : '';
        return '<option value="' + g + '"' + sel + '>' + (g || 'Prefer not to say') + '</option>';
      }).join('') + '</select></div>' +
      '</div>' +
      '<div class="ob-field"><label>Profile picture <span class="opt">(optional)</span></label>' +
      '<div class="ob-pic-row">' +
      '<div class="ep-pic-preview ob-pic-preview" aria-hidden="true"><span>Preview</span></div>' +
      '<div class="ob-pic-actions">' +
      '<label class="btn btn-ghost btn-sm" for="ep-pic">Change image</label>' +
      '<input id="ep-pic" type="file" accept="image/*" hidden />' +
      '<button type="button" id="ep-pic-remove" class="btn btn-ghost btn-subtle btn-sm hidden">Remove</button>' +
      '</div></div></div>' +
      '<div class="ob-field"><label for="ep-bio">Short bio <span class="opt">(optional)</span></label>' +
      '<textarea id="ep-bio" rows="2" maxlength="400" placeholder="One or two lines about you">' +
      LifeOS.esc(p.bio || '') + '</textarea>' +
      '<p class="field-hint"><span class="ep-bio-count">' + (p.bio || '').length + '</span>/400</p></div>' +
      '<div class="ob-field"><label>Favorite color <span class="opt">(optional)</span></label>' +
      '<div class="ep-colors swatch-grid" role="radiogroup" aria-label="Favorite color">' +
      Object.keys(COLOR_HEX).map(function (name) {
        var active = p.colorName === name ? ' active' : '';
        var chk = p.colorName === name ? 'true' : 'false';
        return '<button type="button" class="swatch' + active + '" data-color="' + name + '" style="--sw:' + COLOR_HEX[name] + '" role="radio" aria-checked="' + chk + '" title="' + name + '"></button>';
      }).join('') +
      '</div></div>' +
      '<div class="ob-field"><label for="ep-interests">Interests <span class="opt">(comma-separated)</span></label>' +
      '<input id="ep-interests" type="text" value="' + LifeOS.esc((p.interests || []).join(', ')) + '" placeholder="Music, hiking, chess" /></div>';

    var preview = form.querySelector('.ep-pic-preview');
    var picIn = form.querySelector('#ep-pic');
    var picRemove = form.querySelector('#ep-pic-remove');
    var bioIn = form.querySelector('#ep-bio');
    var bioCount = form.querySelector('.ep-bio-count');

    function paint() {
      preview.innerHTML = '';
      if (pendingAvatar) {
        var img = document.createElement('img');
        img.src = pendingAvatar;
        img.alt = 'Profile picture preview';
        preview.appendChild(img);
        picRemove.classList.remove('hidden');
      } else {
        preview.innerHTML = '<span>Preview</span>';
        picRemove.classList.add('hidden');
      }
    }
    picIn.addEventListener('change', function () {
      var f = picIn.files && picIn.files[0];
      if (!f) return;
      S.fileToDataUrl(f, 320).then(function (d) {
        pendingAvatar = d;
        picIn.value = '';
        paint();
      }).catch(function () { LifeOS.toast('That image could not be loaded.', 'bad'); });
    });
    picRemove.addEventListener('click', function () {
      pendingAvatar = null;
      picIn.value = '';
      paint();
    });
    bioIn.addEventListener('input', function () { bioCount.textContent = bioIn.value.length; });

    $$('.swatch', form).forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.swatch', form).forEach(function (s) { s.classList.remove('active'); s.setAttribute('aria-checked', 'false'); });
        btn.classList.add('active');
        btn.setAttribute('aria-checked', 'true');
      });
    });

    paint();

    var m = LifeOS.modal({
      title: 'Edit profile',
      sub: 'Changes are saved to this device only.',
      body: form,
      wide: true,
      actions: [
        { label: 'Cancel', cls: 'btn-ghost' },
        {
          label: 'Save changes', primary: true,
          onClick: function (btn, box) {
            var name = box.querySelector('#ep-name').value.trim();
            var dob = box.querySelector('#ep-dob').value;
            var eN = box.querySelector('[data-error-for="ename"]');
            var eD = box.querySelector('[data-error-for="edob"]');
            eN.textContent = ''; eD.textContent = '';
            if (!name) { eN.textContent = 'Please enter your name.'; return false; }
            if (!dob || isFutureOrInvalid(dob)) { eD.textContent = 'Enter a valid past date.'; return false; }

            var selColor = null;
            $$('.swatch', box).forEach(function (s) { if (s.getAttribute('aria-checked') === 'true') selColor = s.dataset.color; });

            var np = Object.assign({}, LifeOS.getProfile() || {}, {
              name: name,
              dob: dob,
              gender: box.querySelector('#ep-gender').value || '',
              color: selColor ? COLOR_HEX[selColor] : null,
              colorName: selColor || '',
              interests: parseInterests(box.querySelector('#ep-interests').value),
              bio: bioIn.value.trim()
            });
            S.set('profile', np);

            var done = function () {
              LifeOS.avatarData = pendingAvatar;
              m.close();
              LifeOS.reloadPage();
              LifeOS.toast('Profile updated.', 'ok');
            };
            if (pendingAvatar) S.saveAvatar(pendingAvatar).then(done, done);
            else S.removeAvatar().then(done, done);
            return false;
          }
        }
      ]
    });
  }

  // expose so app.js can refresh the mini profile after edits
  LifeOS.refreshSidebarProfile = function () {
    var p = LifeOS.getProfile();
    $('#mini-name').textContent = p ? p.name : '—';
    $('#mini-age').textContent = p && p.dob ? LifeOS.age(p.dob) + ' years' : '';
    LifeOS.renderAvatar($('#mini-avatar'), p);
  };
})();
