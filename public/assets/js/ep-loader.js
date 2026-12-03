/* EuroPass Academy — branded page-transition / loading screen.
 * Load SYNCHRONOUSLY in <head> so it can cover the page from the very first paint:
 *   <script src="assets/js/ep-loader.js"></script>
 *  - shows the animated logo while a page loads (hides once the page's own auth/loading spinner is gone)
 *  - shows it again when the student taps an internal link (and waits ~150 ms so the tap sound can finish)
 */
(function () {
    'use strict';
    if (window.epLoader) return;

    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var cameFromNav = false;
    try { cameFromNav = sessionStorage.getItem('ep_nav') === '1'; sessionStorage.removeItem('ep_nav'); } catch (e) {}

    var LOGO = 'images/europass-wordmark.png';
    var CSS = '' +
        '#epl{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;' +
        'background:radial-gradient(900px 500px at 15% 10%,rgba(4,42,151,.07),transparent 60%),radial-gradient(800px 500px at 90% 95%,rgba(220,2,18,.07),transparent 60%),#fff;' +
        'opacity:1;transition:opacity .28s ease;font-family:Cairo,system-ui,sans-serif;direction:rtl}' +
        '#epl.epl-hide{opacity:0;pointer-events:none}' +
        '#epl.epl-in{animation:epl-fade .14s ease both}' +
        '@keyframes epl-fade{from{opacity:0}to{opacity:1}}' +
        '.epl-logo{position:relative;width:min(58vw,230px);aspect-ratio:640/145}' +
        '.epl-logo img{position:absolute;inset:0;width:100%;height:100%;display:block;animation:epl-wipe .75s cubic-bezier(.65,0,.25,1) both}' +
        '.epl-logo::after{content:"";position:absolute;inset:0;-webkit-mask:url(' + LOGO + ') center/contain no-repeat;mask:url(' + LOGO + ') center/contain no-repeat;' +
        'background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.95) 50%,transparent 65%);background-size:250% 100%;background-position:150% 0;animation:epl-shine 1.5s ease-in-out .75s infinite}' +
        '@keyframes epl-wipe{from{clip-path:inset(0 100% 0 0);transform:translateY(6px) scale(.97)}to{clip-path:inset(0 0 0 0);transform:none}}' +
        // static = the logo is already fully drawn (continuing from the previous page): no re-draw, no restart
        '#epl.epl-static .epl-logo img{animation:none}#epl.epl-static .epl-logo::after{animation-delay:0s}' +
        '@keyframes epl-shine{0%{background-position:150% 0}70%,100%{background-position:-50% 0}}' +
        '.epl-bar{position:relative;width:min(46vw,170px);height:4px;border-radius:9px;background:rgba(4,42,151,.12);overflow:hidden}' +
        '.epl-bar i{position:absolute;top:0;bottom:0;width:42%;border-radius:9px;background:linear-gradient(90deg,#042A97,#DC0212);animation:epl-run 1.15s ease-in-out infinite}' +
        '@keyframes epl-run{0%{left:-45%}100%{left:103%}}' +
        '.epl-txt{font-weight:700;font-size:.95rem;color:#042A97;letter-spacing:.2px;display:flex;align-items:center;gap:2px}' +
        '.epl-txt b{display:inline-block;width:5px;height:5px;border-radius:50%;background:#DC0212;margin-inline-start:3px;animation:epl-dot 1.2s ease-in-out infinite}' +
        '.epl-txt b:nth-child(3){animation-delay:.15s}.epl-txt b:nth-child(4){animation-delay:.3s}' +
        '@keyframes epl-dot{0%,80%,100%{transform:translateY(0);opacity:.35}40%{transform:translateY(-5px);opacity:1}}' +
        '@media (prefers-reduced-motion:reduce){.epl-logo img,.epl-logo::after,.epl-bar i,.epl-txt b{animation:none!important}.epl-bar i{left:0;width:100%}#epl{transition:none}}';

    var el = null, shownAt = 0, loaded = false, doneTimer = 0, staticLogo = false;

    function ensure(instant) {
        if (el) return el;
        var st = document.createElement('style'); st.id = 'epl-css'; st.textContent = CSS;
        (document.head || document.documentElement).appendChild(st);
        el = document.createElement('div'); el.id = 'epl'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
        el.innerHTML = '<div class="epl-logo"><img src="' + LOGO + '" alt="EuroPass Academy" decoding="async"></div>' +
                       '<div class="epl-bar"><i></i></div>' +
                       '<div class="epl-txt"><span>جارٍ التحميل</span><b></b><b></b><b></b></div>';
        el.className = (instant ? 'epl-static' : 'epl-in') + (staticLogo ? ' epl-static' : '');
        document.documentElement.appendChild(el);
        shownAt = Date.now();
        return el;
    }
    var fallback = 0;
    function show(instant) { var e = ensure(instant); e.classList.remove('epl-hide'); shownAt = shownAt || Date.now(); }
    // if the page is still here a few seconds later (a download, a cancelled navigation) never leave the overlay stuck
    function armFallback() { clearTimeout(fallback); fallback = setTimeout(hide, 6000); }
    function hide() {
        if (!el) return;
        el.classList.add('epl-hide');
        var e = el; setTimeout(function () { if (e && e.parentNode && e.classList.contains('epl-hide')) { e.parentNode.removeChild(e); if (el === e) { el = null; } } }, 400);
    }

    // ---- initial load: keep it up until the page is ready (its own auth spinner gone), at least ~0.7 s so the logo reads
    function pageReady() {
        if (!loaded) return false;
        var l = document.querySelector('[x-show="!authChecked"]');
        if (l && getComputedStyle(l).display !== 'none') return false;
        return true;
    }
    function waitAndHide() {
        var t0 = Date.now(), minMs = (cameFromNav ? 650 : 1450);
        clearInterval(doneTimer);
        doneTimer = setInterval(function () {
            var shown = Date.now() - (shownAt || t0);
            if ((pageReady() && shown >= minMs) || Date.now() - t0 > 9000) { clearInterval(doneTimer); hide(); }
        }, 80);
    }
    show(cameFromNav);
    window.addEventListener('load', function () { loaded = true; });
    if (document.readyState === 'complete') loaded = true;
    waitAndHide();

    // ---- leaving: internal link taps
    function internal(a) {
        if (!a || !a.href || a.target === '_blank' || a.hasAttribute('download') || a.getAttribute('data-noloader') !== null) return false;
        var href = a.getAttribute('href') || '';
        if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:|sms:|whatsapp:)/i.test(href)) return false;
        var u; try { u = new URL(a.href, location.href); } catch (e) { return false; }
        if (u.origin !== location.origin) return false;
        if (u.pathname === location.pathname && u.search === location.search) return false;   // same page (hash / reload)
        return true;
    }
    document.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!internal(a)) return;
        try { sessionStorage.setItem('ep_nav', '1'); } catch (x) {}
        if (reduce) { return; }                          // no delay for reduced-motion users
        e.preventDefault();
        var url = a.href;
        staticLogo = true; show(false); armFallback();
        setTimeout(function () { location.href = url; }, 170);   // lets the tap sound finish and the logo fade in
    }, false);
    // programmatic navigations (location.href = ...) and form posts: show it if the browser lets us paint before unload
    window.addEventListener('beforeunload', function () {
        try { sessionStorage.setItem('ep_nav', '1'); } catch (x) {}
        if (!el || el.classList.contains('epl-hide')) { try { staticLogo = true; show(false); armFallback(); } catch (x) {} }
    });
    // coming back via the browser's back/forward cache: never leave the overlay stuck on screen
    window.addEventListener('pageshow', function (ev) { if (ev.persisted) { loaded = true; try { sessionStorage.removeItem('ep_nav'); } catch (x) {} hide(); } });

    window.epLoader = { show: function () { show(false); }, hide: hide };
})();
