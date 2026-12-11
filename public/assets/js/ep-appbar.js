/* EuroPass Academy — app-style bottom tab bar for phones (< 768px).
 * Injected on the student pages that load this script; hidden on desktop and for signed-out visitors.
 *   Home · Practice (sheet) · Games · Classroom · More (sheet)
 * Actions that live inside the dashboard (subscription, support chat, logout) are reached via
 * dashboard.html?open=sub|support|logout, handled at the bottom of this file.
 */
(function () {
    'use strict';
    if (window.epAppbar) return;
    window.epAppbar = true;

    var path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var isDash = path === 'dashboard.html';

    var GROUP = {
        home: ['dashboard.html'],
        practice: ['lesen.html', 'schreiben.html', 'hoeren.html', 'my-writings.html', 'writing-imad.html'],
        games: ['games.html', 'spelling.html'],
        class: ['classroom.html'],
        more: ['live.html', 'events.html', 'blog.html']
    };
    function activeKey() { for (var k in GROUP) if (GROUP[k].indexOf(path) >= 0) return k; return ''; }

    var SHEETS = {
        practice: { title: 'التدريب', items: [
            { href: 'lesen.html', icon: 'fa-book-open', label: 'القراءة', c: '#DC0212' },
            { href: 'schreiben.html', icon: 'fa-pen', label: 'الكتابة', c: '#042A97' },
            { href: 'hoeren.html', icon: 'fa-headphones', label: 'الاستماع', c: '#0d9488' },
            { href: 'my-writings.html', icon: 'fa-feather-pointed', label: 'كتاباتي', c: '#7c3aed' },
            { href: 'writing-imad.html', icon: 'fa-pen-nib', label: 'Writing for Imad', c: '#ea580c' }
        ] },
        more: { title: 'المزيد', items: [
            { href: 'live.html', icon: 'fa-video', label: 'الحصص المباشرة', c: '#DC0212' },
            { href: 'events.html', icon: 'fa-calendar-days', label: 'الفعاليات', c: '#042A97' },
            { href: 'blog.html', icon: 'fa-book-open-reader', label: 'المدونة', c: '#0d9488' },
            { act: 'sub', icon: 'fa-credit-card', label: 'الاشتراك', c: '#ea580c' },
            { act: 'support', icon: 'fa-headset', label: 'الدعم الفني', c: '#3B82F6' },
            { act: 'sound', icon: 'fa-volume-high', label: 'الصوت', c: '#16a34a' },
            { act: 'logout', icon: 'fa-right-from-bracket', label: 'تسجيل الخروج', c: '#64748b' }
        ] }
    };
    var TABS = [
        { key: 'home', icon: 'fa-house', label: 'الرئيسية', href: 'dashboard.html' },
        { key: 'practice', icon: 'fa-bolt', label: 'التدريب', sheet: 'practice' },
        { key: 'games', icon: 'fa-gamepad', label: 'الألعاب', href: 'games.html' },
        { key: 'class', icon: 'fa-chalkboard', label: 'الفصل', href: 'classroom.html' },
        { key: 'more', icon: 'fa-ellipsis', label: 'المزيد', sheet: 'more' }
    ];

    var CSS = '' +
        '.epa-bar,.epa-sheet,.epa-back{display:none}' +
        '@media (max-width:767px){' +
        'body.epa-on{padding-bottom:calc(72px + env(safe-area-inset-bottom))}' +
        'body.epa-on [data-tour="menu"]{display:none!important}' +
        'body.epa-on [data-tour="support"]{display:none!important}' +
        'body.chat-open #ep-lang,body.chat-open .ept-fab,body.chat-open .ept-tip{display:none!important}' +   // support lives in the "More" sheet
        'body.epa-on .fixed.bottom-6.end-6{bottom:calc(84px + env(safe-area-inset-bottom))!important}' +
        'body.epa-on .fixed.bottom-24.end-6{bottom:calc(148px + env(safe-area-inset-bottom))!important}' +
        'body.epa-on .fixed.bottom-6.inset-x-0{bottom:calc(84px + env(safe-area-inset-bottom))!important}' +
        'body.epa-on #ep-lang{bottom:calc(84px + env(safe-area-inset-bottom))!important}' +
        'body.epa-on .ept-fab{bottom:calc(84px + env(safe-area-inset-bottom))!important}' +
        'body.epa-on .ept-tip{bottom:calc(92px + env(safe-area-inset-bottom))!important}' +
        '.epa-bar{display:flex;position:fixed;inset-inline:0;bottom:0;z-index:45;background:rgba(255,255,255,.96);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid rgba(15,23,42,.08);box-shadow:0 -6px 20px rgba(15,23,42,.08);padding:6px 4px calc(6px + env(safe-area-inset-bottom));direction:rtl;font-family:Cairo,sans-serif}' +
        '.epa-tab{flex:1;min-width:0;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px 2px;border:0;background:none;color:#64748b;font:700 .68rem/1.2 Cairo,sans-serif;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
        '.epa-tab i{font-size:1.25rem;height:1.5rem;display:flex;align-items:center;transition:transform .15s}' +
        '.epa-tab:active i{transform:scale(.88)}' +
        '.epa-tab.on{color:#042A97}.epa-tab.on i{color:#042A97}' +
        '.epa-tab.on::before{content:"";position:absolute;top:-6px;width:28px;height:3px;border-radius:0 0 4px 4px;background:#DC0212}' +
        '.epa-back{display:block;position:fixed;inset:0;z-index:43;background:rgba(6,34,110,.45);opacity:0;pointer-events:none;transition:opacity .2s}' +
        '.epa-back.open{opacity:1;pointer-events:auto}' +
        '.epa-sheet{display:block;position:fixed;inset-inline:0;bottom:calc(62px + env(safe-area-inset-bottom));z-index:44;background:#fff;border-radius:22px 22px 0 0;padding:10px 16px 18px;box-shadow:0 -10px 40px rgba(0,0,0,.25);transform:translateY(120%);transition:transform .25s cubic-bezier(.2,.8,.2,1);direction:rtl;font-family:Cairo,sans-serif;max-height:calc(80vh - 62px);overflow:auto}' +
        'body.epa-sheet-open #ep-lang{display:none!important}' +
        '.epa-sheet.open{transform:translateY(0)}' +
        '.epa-grip{width:42px;height:5px;border-radius:9px;background:#cbd5e1;margin:0 auto 10px}' +
        '.epa-h{font-weight:800;color:#0F172A;font-size:1rem;margin:0 2px 12px}' +
        '.epa-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}' +
        '.epa-item{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 4px;border-radius:16px;background:#f5f7fb;border:0;text-decoration:none;color:#0F172A;font:700 .78rem/1.3 Cairo,sans-serif;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
        '.epa-item:active{transform:scale(.96);background:#e8eefc}' +
        '.epa-ic{width:46px;height:46px;border-radius:15px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.2rem}' +
        '}' +
        '@media (prefers-reduced-motion:reduce){.epa-sheet,.epa-back,.epa-tab i{transition:none!important}}';

    var bar, sheet, back, openKey = '';

    function closeSheet() {
        if (!sheet) return;
        sheet.classList.remove('open'); back.classList.remove('open'); openKey = ''; document.body.classList.remove('epa-sheet-open');
        document.documentElement.style.overflow = '';
        syncTabs();
    }
    function syncTabs() {
        var a = activeKey();
        [].forEach.call(bar.querySelectorAll('.epa-tab'), function (t) {
            var k = t.getAttribute('data-k');
            t.classList.toggle('on', openKey ? k === openKey : k === a);
        });
    }
    function openSheet(key) {
        if (openKey === key) { closeSheet(); return; }
        var cfg = SHEETS[key];
        if (window.epSound) epSound.play('whoosh');
        sheet.innerHTML = '<div class="epa-grip"></div><div class="epa-h">' + cfg.title + '</div><div class="epa-grid">' +
            cfg.items.map(function (it) {
                if (it.act === 'sound') { var son = window.epSound ? epSound.enabled() : true; it = { act: 'sound', icon: son ? 'fa-volume-high' : 'fa-volume-xmark', c: son ? '#16a34a' : '#94a3b8', label: son ? 'الصوت: مفعّل' : 'الصوت: مكتوم' }; }
                var attrs = it.href ? 'href="' + it.href + '"' : 'data-act="' + it.act + '"';
                var tag = it.href ? 'a' : 'button type="button"';
                return '<' + tag + ' class="epa-item" ' + attrs + '><span class="epa-ic" style="background:' + it.c + '"><i class="fas ' + it.icon + '"></i></span>' + it.label + '</' + (it.href ? 'a' : 'button') + '>';
            }).join('') + '</div>';
        openKey = key;
        sheet.classList.add('open'); back.classList.add('open'); document.body.classList.add('epa-sheet-open');
        document.documentElement.style.overflow = 'hidden';
        syncTabs();
    }

    function dash() { try { return window.Alpine && Alpine.$data(document.body); } catch (e) { return null; } }
    function runAction(act) {
        if (act === 'sound') { if (window.epSound) { epSound.toggle(); var k = openKey; openKey = ''; openSheet(k || 'more'); } return; }
        closeSheet();
        if (!isDash) { location.href = 'dashboard.html?open=' + act; return; }
        var d = dash();
        if (act === 'sub') { if (d && d.openSubscription) d.openSubscription(); }
        else if (act === 'logout') { if (d) d.showLogoutConfirm = true; }
        else if (act === 'support') { var b = document.querySelector('[data-tour="support"]'); if (b) b.click(); }
    }

    function build() {
        if (document.getElementById('epa-bar')) return;
        var st = document.createElement('style'); st.id = 'epa-css'; st.textContent = CSS; document.head.appendChild(st);
        bar = document.createElement('nav'); bar.id = 'epa-bar'; bar.className = 'epa-bar'; bar.setAttribute('data-tour', 'appbar'); bar.setAttribute('aria-label', 'التنقل الرئيسي');
        bar.innerHTML = TABS.map(function (t) {
            var inner = '<i class="fas ' + t.icon + '"></i><span>' + t.label + '</span>';
            return t.href ? '<a class="epa-tab" data-k="' + t.key + '" href="' + t.href + '">' + inner + '</a>'
                          : '<button type="button" class="epa-tab" data-k="' + t.key + '" data-sheet="' + t.sheet + '" aria-haspopup="dialog">' + inner + '</button>';
        }).join('');
        back = document.createElement('div'); back.className = 'epa-back';
        sheet = document.createElement('div'); sheet.className = 'epa-sheet'; sheet.setAttribute('role', 'dialog');
        document.body.appendChild(back); document.body.appendChild(sheet); document.body.appendChild(bar);
        document.body.classList.add('epa-on');
        bar.addEventListener('click', function (e) {
            var b = e.target.closest('[data-sheet]');
            if (b) { e.preventDefault(); openSheet(b.getAttribute('data-sheet')); }
            else closeSheet();
        });
        back.addEventListener('click', closeSheet);
        sheet.addEventListener('click', function (e) {
            var b = e.target.closest('[data-act]'); if (b) runAction(b.getAttribute('data-act'));
            else if (e.target.closest('a')) closeSheet();
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
        window.addEventListener('resize', function () { if (window.innerWidth >= 768) closeSheet(); });
        syncTabs();
    }

    // dashboard.html?open=sub|support|logout  (arriving from the "More" sheet on another page)
    function handleOpenParam() {
        var want; try { want = new URLSearchParams(location.search).get('open'); } catch (e) {}
        if (!want || !isDash) return;
        var tries = 0, t = setInterval(function () {
            tries++;
            var d = dash();
            if (d && d.user && d.gateStatus === 'ok') {
                clearInterval(t);
                try { history.replaceState(null, '', 'dashboard.html'); } catch (e) {}
                setTimeout(function () { runAction(want); }, 400);
            } else if (tries > 40) clearInterval(t);
        }, 400);
    }

    function boot() {
        // `sb` is a top-level const in supabase-client.js (not a window property), so test it with typeof
        if (typeof sb === 'undefined' || !sb.auth) return;
        sb.auth.getSession().then(function (r) {
            if (r && r.data && r.data.session) { build(); handleOpenParam(); }
        }).catch(function () {});
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
