/* EuroPass Academy — app-style bottom tab bar for the admin dashboard on phones (< 768px).
 *   Overview · Members · Payments · Support · More (sheet with every other section)
 * It drives the existing tab buttons (so every tab keeps its own loader) and mirrors their badges.
 */
(function () {
    'use strict';
    if (window.epAdminbar) return;
    window.epAdminbar = true;

    var MAIN = [
        { k: 'overview', icon: 'fa-gauge-high', label: 'الرئيسية' },
        { k: 'members', icon: 'fa-users', label: 'الأعضاء', badge: 'pending' },
        { k: 'payments', icon: 'fa-money-check-dollar', label: 'المدفوعات', badge: 'pendingPaymentsCount' },
        { k: 'support', icon: 'fa-headset', label: 'الدعم', badge: 'totalUnread' }
    ];
    var MORE = [
        { k: 'tests', icon: 'fa-file-circle-plus', label: 'الاختبارات', c: '#DC0212' },
        { k: 'resources', icon: 'fa-chalkboard', label: 'الفصل الدراسي', c: '#042A97' },
        { k: 'notifications', icon: 'fa-bell', label: 'الإشعارات', c: '#ea580c' },
        { k: 'games', icon: 'fa-gamepad', label: 'الألعاب', c: '#7c3aed' },
        { k: 'yahya', icon: 'fa-trophy', label: 'الفائز الأسبوعي', c: '#f59e0b' },
        { k: 'events', icon: 'fa-calendar-days', label: 'الفعاليات', c: '#0d9488' },
        { k: 'blog', icon: 'fa-book-open-reader', label: 'المدونة', c: '#3B82F6' },
        { k: 'ai', icon: 'fa-robot', label: 'الذكاء الاصطناعي', c: '#16a34a' },
        { href: 'share.html', icon: 'fa-share-nodes', label: 'رابط مشاركة', c: '#042A97' },
        { href: 'teacher.html', icon: 'fa-video', label: 'الحصص المباشرة', c: '#DC0212' },
        { href: 'index.html', icon: 'fa-arrow-up-right-from-square', label: 'الموقع', c: '#64748b' },
        { act: 'sound', icon: 'fa-volume-high', label: 'الصوت', c: '#16a34a' },
        { act: 'logout', icon: 'fa-right-from-bracket', label: 'تسجيل الخروج', c: '#64748b' }
    ];
    var MORE_KEYS = MORE.filter(function (m) { return m.k; }).map(function (m) { return m.k; });

    var CSS = '' +
        '.eab-bar,.eab-sheet,.eab-back{display:none}' +
        '@media (max-width:767px){' +
        'body.eab-on{padding-bottom:calc(72px + env(safe-area-inset-bottom))}' +
        'body.eab-on [data-eab-tabs]{display:none!important}' +
        'body.eab-on header [data-eab-hide]{display:none!important}' +
        'body.eab-on .max-w-7xl{padding-top:1rem!important}' +
        'body.eab-on .ql-editor{min-height:220px!important}' +
        'body.eab-on #ep-sound-btn{display:none}' +
        'body.eab-on #ep-lang{bottom:calc(84px + env(safe-area-inset-bottom))!important}' +
        '.eab-bar{display:flex;position:fixed;inset-inline:0;bottom:0;z-index:45;background:rgba(255,255,255,.96);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid rgba(15,23,42,.08);box-shadow:0 -6px 20px rgba(6,34,110,.08);padding:4px 4px calc(4px + env(safe-area-inset-bottom))}' +
        '.eab-tab{flex:1;min-width:0;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px 2px;border:0;background:none;color:#64748b;font:700 .68rem/1.2 Cairo,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
        '.eab-tab i{font-size:1.25rem;height:1.5rem;display:flex;align-items:center;transition:transform .15s}' +
        '.eab-tab:active i{transform:scale(.88)}' +
        '.eab-tab.on{color:#042A97}' +
        '.eab-tab.on::before{content:"";position:absolute;top:-6px;width:28px;height:3px;border-radius:0 0 4px 4px;background:#DC0212}' +
        '.eab-badge{position:absolute;top:2px;inset-inline-start:calc(50% + 6px);min-width:1.1rem;height:1.1rem;padding:0 4px;border-radius:9999px;background:#DC0212;color:#fff;font:700 .62rem/1.1rem "JetBrains Mono",monospace;text-align:center}' +
        '.eab-back{display:block;position:fixed;inset:0;z-index:43;background:rgba(6,34,110,.45);opacity:0;pointer-events:none;transition:opacity .2s}' +
        '.eab-back.open{opacity:1;pointer-events:auto}' +
        '.eab-sheet{display:block;position:fixed;inset-inline:0;bottom:calc(62px + env(safe-area-inset-bottom));z-index:44;background:#fff;border-radius:22px 22px 0 0;padding:10px 16px 18px;box-shadow:0 -10px 40px rgba(0,0,0,.25);transform:translateY(110%);transition:transform .25s cubic-bezier(.2,.8,.2,1);max-height:70vh;overflow-y:auto}' +
        '.eab-sheet.open{transform:translateY(0)}' +
        '.eab-grip{width:42px;height:5px;border-radius:9px;background:#cbd5e1;margin:0 auto 10px}' +
        '.eab-h{font-weight:800;color:#0F172A;font-size:1rem;margin:0 2px 12px}' +
        '.eab-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}' +
        '.eab-item{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 4px;border-radius:16px;background:#f5f7fb;border:0;text-decoration:none;color:#0F172A;font:700 .76rem/1.3 Cairo,sans-serif;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
        '.eab-item.on{background:#e8eefc;outline:2px solid #042A97}' +
        '.eab-item:active{transform:scale(.96)}' +
        '.eab-ic{width:46px;height:46px;border-radius:15px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.2rem}' +
        '}' +
        '@media (prefers-reduced-motion:reduce){.eab-sheet,.eab-back,.eab-tab i{transition:none!important}}';

    var bar, sheet, back, open = false, tabBtns = {};

    function data() { try { return window.Alpine && Alpine.$data(document.body); } catch (e) { return null; } }
    function tabsEl() { return document.querySelector('[data-eab-tabs]'); }
    function srcBtn(k) {   // the original (hidden on phones) tab button
        var t = tabsEl(); if (!t) return null;
        var bs = t.querySelectorAll('button');
        for (var i = 0; i < bs.length; i++) {
            var a = bs[i].getAttribute('@click') || bs[i].getAttribute('x-on:click') || '';
            if (a.indexOf("activeTab = '" + k + "'") >= 0) return bs[i];
        }
        return null;
    }
    function goTab(k) { var b = srcBtn(k); if (b) b.click(); else { var d = data(); if (d) d.activeTab = k; } window.scrollTo({ top: 0, behavior: 'auto' }); }

    function closeSheet() { open = false; if (!sheet) return; sheet.classList.remove('open'); back.classList.remove('open'); document.documentElement.style.overflow = ''; sync(); }
    function openSheet() {
        if (open) { closeSheet(); return; }
        if (window.epSound) epSound.play('whoosh');
        var cur = (data() || {}).activeTab;
        sheet.innerHTML = '<div class="eab-grip"></div><div class="eab-h">المزيد</div><div class="eab-grid">' + MORE.map(function (it) {
            if (it.act === 'sound') { var on = window.epSound ? epSound.enabled() : true; it = { act: 'sound', icon: on ? 'fa-volume-high' : 'fa-volume-xmark', c: on ? '#16a34a' : '#94a3b8', label: on ? 'الصوت: مفعّل' : 'الصوت: متوقف' }; }
            var attrs = it.href ? 'href="' + it.href + '"' : it.k ? 'data-k="' + it.k + '"' : 'data-act="' + it.act + '"';
            var tag = it.href ? 'a' : 'button type="button"';
            return '<' + tag + ' class="eab-item' + (it.k && it.k === cur ? ' on' : '') + '" ' + attrs + '><span class="eab-ic" style="background:' + it.c + '"><i class="fas ' + it.icon + '"></i></span>' + it.label + '</' + (it.href ? 'a' : 'button') + '>';
        }).join('') + '</div>';
        open = true; sheet.classList.add('open'); back.classList.add('open'); document.documentElement.style.overflow = 'hidden'; sync();
    }

    function sync() {
        var d = data(); if (!d) return;
        var cur = d.activeTab, inMore = MORE_KEYS.indexOf(cur) >= 0;
        MAIN.forEach(function (m) {
            var b = tabBtns[m.k]; if (!b) return;
            b.classList.toggle('on', !open && cur === m.k);
            var n = m.badge ? (m.badge === 'pending' ? (d.stats && d.stats.pending) : d[m.badge]) : 0;
            var el = b.querySelector('.eab-badge');
            if (n > 0) { if (!el) { el = document.createElement('span'); el.className = 'eab-badge'; b.appendChild(el); } el.textContent = n > 99 ? '99+' : n; }
            else if (el) el.remove();
        });
        tabBtns.more.classList.toggle('on', open || inMore);
    }

    function build() {
        if (document.getElementById('eab-bar')) return;
        var st = document.createElement('style'); st.id = 'eab-css'; st.textContent = CSS; document.head.appendChild(st);
        bar = document.createElement('nav'); bar.id = 'eab-bar'; bar.className = 'eab-bar'; bar.setAttribute('aria-label', 'التنقل الرئيسي');
        bar.innerHTML = MAIN.map(function (m) { return '<button type="button" class="eab-tab" data-k="' + m.k + '"><i class="fas ' + m.icon + '"></i><span>' + m.label + '</span></button>'; }).join('') +
            '<button type="button" class="eab-tab" data-more="1" aria-haspopup="dialog"><i class="fas fa-ellipsis"></i><span>المزيد</span></button>';
        back = document.createElement('div'); back.className = 'eab-back';
        sheet = document.createElement('div'); sheet.className = 'eab-sheet'; sheet.setAttribute('role', 'dialog');
        document.body.appendChild(back); document.body.appendChild(sheet); document.body.appendChild(bar);
        document.body.classList.add('eab-on');
        [].forEach.call(bar.querySelectorAll('.eab-tab'), function (b) { tabBtns[b.getAttribute('data-more') ? 'more' : b.getAttribute('data-k')] = b; });
        bar.addEventListener('click', function (e) {
            var b = e.target.closest('.eab-tab'); if (!b) return;
            if (b.getAttribute('data-more')) { openSheet(); return; }
            closeSheet(); goTab(b.getAttribute('data-k'));
        });
        back.addEventListener('click', closeSheet);
        sheet.addEventListener('click', function (e) {
            var k = e.target.closest('[data-k]'), a = e.target.closest('[data-act]');
            if (k) { closeSheet(); goTab(k.getAttribute('data-k')); }
            else if (a) {
                var act = a.getAttribute('data-act');
                if (act === 'sound') { if (window.epSound) { epSound.toggle(); open = false; openSheet(); } }
                else if (act === 'logout') { closeSheet(); var d = data(); if (d && d.logout) d.logout(); }
            } else if (e.target.closest('a')) closeSheet();
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
        window.addEventListener('resize', function () { if (window.innerWidth >= 768) closeSheet(); });
        setInterval(function () { if (!document.hidden) sync(); }, 400);
        sync();
    }

    // wait until the admin dashboard (not the login/gate) is rendered
    function boot() {
        var tries = 0, t = setInterval(function () {
            tries++;
            if (tabsEl() && data() && data().admin) { clearInterval(t); build(); }
            else if (tries > 120) clearInterval(t);
        }, 250);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
