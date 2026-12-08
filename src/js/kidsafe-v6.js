
/* ===========================================================
   BobBadge Studio - kid-safe mode + badge nicknames
   Keeps Advanced tools hidden behind a PIN and lets each
   badge be renamed locally (BLE name is always "BG02").
   =========================================================== */
(function () {
  'use strict';

  var PIN_KEY = 'bbs.adminPin';
  var ADMIN_KEY = 'bbs.adminUnlocked';
  var NAME_KEY = 'bbs.badgeNames';
  var DEFAULT_PIN = '1586';

  function getPin() {
    try { return localStorage.getItem(PIN_KEY) || DEFAULT_PIN; }
    catch (e) { return DEFAULT_PIN; }
  }

  function isAdmin() {
    try { return sessionStorage.getItem(ADMIN_KEY) === '1'; }
    catch (e) { return false; }
  }

  function setAdmin(on) {
    try { sessionStorage.setItem(ADMIN_KEY, on ? '1' : '0'); } catch (e) {}
    applyAdmin();
  }

  function applyAdmin() {
    var on = isAdmin();
    document.body.classList.toggle('admin-mode', on);

    document.querySelectorAll('[data-admin-block]').forEach(function (el) {
      el.hidden = !on;
    });

    var advBtn = document.getElementById('tabAdvancedBtn');
    if (advBtn) advBtn.hidden = !on;

    var unlockBtn = document.getElementById('btnAdminUnlock');
    if (unlockBtn) unlockBtn.textContent = on ? 'Lock' : 'Grown-ups';

    // Leaving admin mode while Advanced is open -> bounce to Pictures
    if (!on) {
      var advPanel = document.getElementById('tab-advanced');
      if (advPanel && !advPanel.hidden) {
        advPanel.hidden = true;
        var picsPanel = document.getElementById('tab-manager');
        if (picsPanel) picsPanel.hidden = false;
        document.querySelectorAll('.tab').forEach(function (t) {
          var isPics = t.getAttribute('data-tab') === 'manager';
          t.classList.toggle('active', isPics);
          t.setAttribute('aria-selected', isPics ? 'true' : 'false');
        });
      }
    }
  }

  /* ---------- non-blocking inline editor ---------- */
  function inlinePrompt(opts) {
    return new Promise(function (resolve) {
      var overlay = document.createElement('div');
      overlay.className = 'bbs-modal-overlay';

      var box = document.createElement('div');
      box.className = 'bbs-modal';

      var title = document.createElement('h3');
      title.textContent = opts.title || 'Enter a value';
      box.appendChild(title);

      if (opts.message) {
        var msg = document.createElement('p');
        msg.className = 'bbs-modal-msg';
        msg.textContent = opts.message;
        box.appendChild(msg);
      }

      var input = document.createElement('input');
      input.type = opts.type || 'text';
      input.className = 'bbs-modal-input';
      input.value = opts.value || '';
      if (opts.maxLength) input.maxLength = opts.maxLength;
      if (opts.placeholder) input.placeholder = opts.placeholder;
      box.appendChild(input);

      var err = document.createElement('p');
      err.className = 'bbs-modal-err';
      err.hidden = true;
      box.appendChild(err);

      var row = document.createElement('div');
      row.className = 'bbs-modal-row';

      var cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'ghost';
      cancel.textContent = 'Cancel';

      var ok = document.createElement('button');
      ok.type = 'button';
      ok.className = 'primary';
      ok.textContent = opts.confirmText || 'Save';

      row.appendChild(cancel);
      row.appendChild(ok);
      box.appendChild(row);
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      var settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        document.removeEventListener('keydown', onKey, true);
        overlay.remove();
        resolve(val);
      }

      function onKey(ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); finish(null); }
        else if (ev.key === 'Enter') { ev.preventDefault(); submit(); }
      }

      function submit() {
        var val = input.value;
        if (opts.validate) {
          var problem = opts.validate(val);
          if (problem) { err.textContent = problem; err.hidden = false; return; }
        }
        finish(val);
      }

      cancel.addEventListener('click', function () { finish(null); });
      ok.addEventListener('click', submit);
      overlay.addEventListener('mousedown', function (ev) {
        if (ev.target === overlay) finish(null);
      });
      document.addEventListener('keydown', onKey, true);

      setTimeout(function () { input.focus(); input.select(); }, 30);
    });
  }

  function promptUnlock() {
    if (isAdmin()) { setAdmin(false); return; }
    inlinePrompt({
      title: 'Grown-ups only',
      message: 'Enter the PIN to unlock the Advanced tools.',
      type: 'password',
      confirmText: 'Unlock',
      validate: function (val) {
        return val.trim() === getPin() ? null : 'Wrong PIN - try again.';
      }
    }).then(function (val) {
      if (val !== null) setAdmin(true);
    });
  }


  /* ---------- badge nicknames ---------- */
  function loadNames() {
    try { return JSON.parse(localStorage.getItem(NAME_KEY) || '{}'); }
    catch (e) { return {}; }
  }

  function saveNames(map) {
    try { localStorage.setItem(NAME_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function nameFor(id) {
    var map = loadNames();
    return map[id] || null;
  }

  function renameBadge(id) {
    var map = loadNames();
    var current = map[id] || '';
    inlinePrompt({
      title: 'Name this badge',
      message: 'Both badges report "BG02". Give this one a name you will recognise.',
      value: current,
      maxLength: 24,
      placeholder: "e.g. Amelie's Badge",
      confirmText: 'Save name'
    }).then(function (next) {
      if (next === null) return;
      next = next.trim();
      var latest = loadNames();
      if (next) { latest[id] = next; } else { delete latest[id]; }
      saveNames(latest);
      paintNames();
      paintGlanceName();
    });
  }


  // Re-label device chips and the glance "Name" row from stored nicknames.
  function paintNames() {
    // Guard: a paint must never trigger another paint. mutate() only runs when
    // the DOM actually needs changing, and the observer is debounced.
    if (paintNames.busy) return;
    paintNames.busy = true;
    try {
      document.querySelectorAll('.device-chip').forEach(function (chip) {
        var id = chip.dataset.id;
        if (!id) return;
        var nameEl = chip.querySelector('.chip-name');
        if (!nameEl) return;

        var nick = nameFor(id);
        if (nick) {
          var want = nick + (chip.classList.contains('active') ? ' \u00b7 active' : '');
          if (nameEl.textContent !== want) nameEl.textContent = want;
        }

        // Exactly one rename control per chip, added only if missing.
        if (!chip.querySelector('.chip-rename')) {
          var rn = document.createElement('button');
          rn.type = 'button';
          rn.className = 'chip-rename';
          rn.title = 'Rename this badge';
          rn.textContent = 'Rename';
          (function (deviceId) {
            rn.addEventListener('click', function (ev) {
              ev.stopPropagation();
              ev.preventDefault();
              renameBadge(deviceId);
            });
          })(id);
          chip.appendChild(rn);
        }
      });
    } finally {
      paintNames.busy = false;
    }
  }


  /* ---------- boot ---------- */
  function boot() {
    applyAdmin();

    var unlockBtn = document.getElementById('btnAdminUnlock');
    if (unlockBtn) {
      unlockBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        promptUnlock();
      });
    }

    // Repaint names when devices connect/disconnect, but never from inside a
    // mutation callback: paintNames() appends nodes into #deviceChips, which
    // would re-trigger the observer and spin the main thread solid.
    var chips = document.getElementById('deviceChips');
    if (chips) {
      var scheduled = false;
      var mo = new MutationObserver(function () {
        if (scheduled) return;
        scheduled = true;
        window.setTimeout(function () {
          scheduled = false;
          paintNames();
        }, 60);
      });
      // childList only - do NOT observe subtree, we mutate inside it
      mo.observe(chips, { childList: true });
    }

    paintNames();
  }

  window.bobBadgeKidSafe = {
    isAdmin: isAdmin,
    setAdmin: setAdmin,
    setPin: function (pin) {
      try { localStorage.setItem(PIN_KEY, String(pin)); } catch (e) {}
    },
    nameFor: nameFor,
    renameBadge: renameBadge,
    repaintNames: paintNames
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
