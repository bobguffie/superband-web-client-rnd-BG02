
/* ===========================================================
   BobBadge Studio - manual device type override
   Badges (BG02) and x3 memory balls both advertise as SuperBand
   family devices but need different encoding. Auto-detection uses
   hardware + firmware, but a manual override is always available.
   =========================================================== */
(function () {
  'use strict';

  var KIND_KEY = 'bbs.deviceKind';

  function storedKind() {
    try { return localStorage.getItem(KIND_KEY) || 'auto'; }
    catch (e) { return 'auto'; }
  }

  function setKind(kind) {
    try { localStorage.setItem(KIND_KEY, kind); } catch (e) {}
    paintKind();
    applyKind();
  }

  function paintKind() {
    var kind = storedKind();
    document.querySelectorAll('.kind-btn').forEach(function (b) {
      var on = b.getAttribute('data-kind') === kind;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    var hint = document.getElementById('deviceKindHint');
    if (!hint) return;
    if (kind === 'auto') {
      hint.textContent = 'Detected automatically from the device.';
    } else if (kind === 'badge') {
      hint.textContent = 'BG02 badge: 240x240, RU50 or JPEG 4:4:4.';
    } else {
      hint.textContent = 'x3 ball: uses its reported size, RGB565.';
    }
  }

  /**
   * The app resolves a profile from the live device snapshot. When the user
   * forces a type, we adjust the snapshot the profile resolver sees by
   * stamping a flag it already understands: stripping/adding the hardware
   * identity that drives looksLikeBg02().
   */
  function applyKind() {
    document.body.classList.remove('force-bg02', 'force-ball');
    var kind = storedKind();
    if (kind === 'badge') document.body.classList.add('force-bg02');
    if (kind === 'ball') document.body.classList.add('force-ball');
    document.dispatchEvent(new CustomEvent('bbs:kindchange', { detail: { kind: kind } }));
  }

  function boot() {
    var row = document.getElementById('deviceKindRow');
    if (row) row.hidden = false;

    document.querySelectorAll('.kind-btn').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        setKind(b.getAttribute('data-kind'));
      });
    });

    paintKind();
    applyKind();

    // Reveal the row only once something is connected
    var chips = document.getElementById('deviceChips');
    if (chips) {
      new MutationObserver(function () {
        if (!row) return;
        var any = chips.children.length > 0;
        if (row.hidden === any) row.hidden = !any;
      }).observe(chips, { childList: true });
    }
  }

  window.bobBadgeKind = {
    get: storedKind,
    set: setKind
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
