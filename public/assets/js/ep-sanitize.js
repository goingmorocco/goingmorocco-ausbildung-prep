/* Shared rich-text cleaner for teacher exercises (editor preview + student screens). Needs DOMPurify. */
(function () {
  'use strict';
  // ---- sanitising rich text: keep formatting + images, allow ONLY YouTube iframes ----
  var YT = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[A-Za-z0-9_-]{6,}/;
  window.epSanitize = function (html) {
    if (!html) return '';
    if (!window.DOMPurify) return String(html).replace(/<[^>]*>/g, '');
    var clean = window.DOMPurify.sanitize(String(html), {
      ADD_TAGS: ['iframe'], ADD_ATTR: ['allowfullscreen', 'frameborder', 'allow', 'target'],
      FORBID_TAGS: ['style', 'script', 'form', 'object', 'embed']
    });
    var tpl = document.createElement('template');
    tpl.innerHTML = clean;
    tpl.content.querySelectorAll('iframe').forEach(function (f) {
      if (!YT.test(f.getAttribute('src') || '')) f.remove();
      else { f.setAttribute('loading', 'lazy'); f.setAttribute('referrerpolicy', 'no-referrer'); }
    });
    tpl.content.querySelectorAll('a').forEach(function (a) { a.setAttribute('rel', 'noopener noreferrer'); a.setAttribute('target', '_blank'); });
    return tpl.innerHTML;
  };

  var st = document.createElement('style');
  st.textContent = '.ep-rich img{max-width:100%;height:auto;border-radius:8px}.ep-rich iframe{width:100%;aspect-ratio:16/9;height:auto;border:0;border-radius:8px}.ep-rich p{margin:.35rem 0}.ep-rich ul{list-style:disc;padding-inline-start:1.25rem}.ep-rich ol{list-style:decimal;padding-inline-start:1.25rem}.ep-rich p,.ep-rich li,.ep-rich h1,.ep-rich h2,.ep-rich h3,.ep-rich blockquote{unicode-bidi:plaintext;text-align:start}';
  document.head.appendChild(st);
})();
