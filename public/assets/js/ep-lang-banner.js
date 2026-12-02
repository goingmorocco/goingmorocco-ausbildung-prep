/* Shows which course language the page content is in (when it isn't German),
   so a student who switched track never mistakes e.g. English content for German.
   Self-contained: inserts itself at the top of <main>, follows track changes. */
(function () {
  var ID = 'ep-lang-banner';
  function info() {
    var id = (typeof epTrack === 'function') ? epTrack() : 'de';
    var t = (typeof EP_TRACKS !== 'undefined' ? EP_TRACKS : []).filter(function (x) { return x.id === id; })[0];
    return id === 'de' || !t ? null : t;
  }
  function build(t) {
    var d = document.createElement('div');
    d.id = ID;
    d.setAttribute('role', 'status');
    d.className = 'max-w-4xl mx-auto mb-5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-sm flex items-center gap-3';
    d.innerHTML = '<span class="text-xl"></span><span class="flex-1"></span><a href="dashboard.html" class="underline whitespace-nowrap text-xs">تغيير اللغة</a>';
    d.children[0].textContent = t.flag;
    d.children[1].textContent = 'المحتوى في هذه الصفحة باللغة ' + t.ar + ' (وليس الألمانية).';
    return d;
  }
  function sync() {
    var t = info(), cur = document.getElementById(ID), main = document.querySelector('main');
    if (!t || !main) { if (cur) cur.remove(); return; }
    if (cur && cur.parentNode === main && cur.getAttribute('data-t') === t.id) return;
    if (cur) cur.remove();
    var b = build(t); b.setAttribute('data-t', t.id);
    main.insertBefore(b, main.firstChild);
  }
  function start() {
    sync();
    new MutationObserver(function () { sync(); }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('ep-track-change', sync);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
