/*
 * Scroll lock: while any full-screen overlay (lightbox, modal, pop-up sheet, full-screen test) is visible, the page behind it
 * does not scroll. Works for every overlay without wiring each one: it watches the DOM for visible ".fixed.inset-0" / ".ep-fs"
 * elements and locks <html> while at least one is shown.
 */
(function () {
  'use strict';
  var SEL = '.fixed.inset-0, .ep-fs';
  var locked = false, queued = false;

  function visible(el) {
    if (!el.getClientRects().length) return false;
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }
  function anyOpen() {
    var list = document.querySelectorAll(SEL);
    for (var i = 0; i < list.length; i++) if (visible(list[i])) return true;
    return false;
  }
  function apply() {
    queued = false;
    var want = anyOpen();
    if (want === locked) return;
    locked = want;
    var h = document.documentElement, b = document.body;
    if (want) { h.style.overflow = 'hidden'; b.style.overflow = 'hidden'; b.style.touchAction = 'none'; }
    else { h.style.overflow = ''; b.style.overflow = ''; b.style.touchAction = ''; }
  }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(apply); } }

  function start() {
    if (!document.body) return;
    var css = document.createElement('style');
    css.textContent = 'html{scrollbar-gutter:stable}.fixed.inset-0 *{overscroll-behavior:contain}';
    document.head.appendChild(css);
    new MutationObserver(schedule).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
