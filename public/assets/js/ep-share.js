/* EuroPass Academy — share links.
 *   epShare.url(kind, {id, game, track, level, mode})  -> absolute link to a test / exercise / game / spelling item
 *   epShare.message(title, url)                        -> ready Arabic WhatsApp text
 *   epShare.open(kind, params, title)                  -> small sheet: WhatsApp / copy / share
 *   epShare.loginHref()                                -> index.html?next=<this page> (so the link survives login)
 *   epShare.safeNext(str)                              -> sanitized internal path or ''
 */
(function () {
    'use strict';
    if (window.epShare) return;
    var SAFE = /^[a-z0-9_-]+\.html(\?[A-Za-z0-9_=&%.\-]*)?$/i;

    function safeNext(s) {
        if (!s || typeof s !== 'string' || s.length > 300) return '';
        try { s = decodeURIComponent(s); } catch (e) { return ''; }
        if (!SAFE.test(s) || /^index\.html/i.test(s) || /^reset-password/i.test(s)) return '';
        return s;
    }
    function base() { return location.origin + location.pathname.replace(/[^\/]*$/, ''); }
    function qs(o) {
        var a = []; Object.keys(o).forEach(function (k) { if (o[k]) a.push(k + '=' + encodeURIComponent(o[k])); });
        return a.length ? '?' + a.join('&') : '';
    }
    function path(kind, p) {
        p = p || {};
        if (kind === 'test') return 'dashboard.html' + qs({ test: p.id });
        if (kind === 'exercise') return 'dashboard.html' + qs({ exercise: p.id });
        if (kind === 'spelling') return 'spelling.html' + qs({ game: p.game, track: p.track, level: p.level, mode: p.mode });
        if (kind === 'game') return 'games.html' + qs({ game: p.game, track: p.track, level: p.level });
        return 'dashboard.html';
    }
    // Yahya Runs is open play (no login), so its link goes straight to the game.
    function url(kind, p) { if (kind === 'yahya') return base() + 'yahya-runs.html'; return base() + 'index.html' + qs({ next: path(kind, p) }); }
    function message(title, link) {
        if (/yahya-runs\.html/.test(link || '')) return '🏃 *Yahya Runs* — EuroPass Academy\nتحدَّ نفسك في اللغة الإنجليزية! أجب عن الأسئلة، اجمع النقاط وتنافس في الترتيب الأسبوعي:\n\n' + link + '\n\nالعب الآن وشاركه مع أصدقائك! 💪';
        return '📚 *EuroPass Academy*\nمرحبًا! هذا رابط ' + (title ? '«' + title + '»' : 'التمرين') + ' ليعمل عليه الطلاب:\n\n' + link +
            '\n\nافتح الرابط وسجّل الدخول (أو أنشئ حسابك) وسيفتح لك مباشرة. بالتوفيق! 💪';
    }
    function wa(text) { return 'https://wa.me/?text=' + encodeURIComponent(text); }
    function copy(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
        return new Promise(function (res, rej) {
            try { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); res(); } catch (e) { rej(e); }
        });
    }
    function loginHref() {
        var cur = location.pathname.split('/').pop() + location.search;
        var n = safeNext(cur);
        return 'index.html' + (n ? '?next=' + encodeURIComponent(n) : '');
    }

    // ---- small bottom sheet
    var sheet;
    function close() { if (sheet) { sheet.remove(); sheet = null; } }
    function toast(m) {
        var t = document.createElement('div'); t.textContent = m;
        t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#0F172A;color:#fff;padding:.6rem 1rem;border-radius:999px;font:600 .85rem Cairo,sans-serif;z-index:100001';
        document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
    }
    function open(kind, p, title) {
        close();
        var link = url(kind, p), text = message(title, link);
        sheet = document.createElement('div'); sheet.setAttribute('data-nosound', '');
        sheet.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(6,34,110,.45);display:flex;align-items:flex-end;justify-content:center;font-family:Cairo,sans-serif';
        var box = document.createElement('div'); box.dir = 'rtl';
        box.style.cssText = 'background:#fff;width:100%;max-width:420px;border-radius:1.25rem 1.25rem 0 0;padding:1.1rem 1.1rem calc(1.1rem + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.25)';
        var h = document.createElement('div'); h.style.cssText = 'font-weight:800;font-size:1.05rem;margin-bottom:.2rem;color:#0F172A'; h.textContent = 'مشاركة عبر رابط';
        var s = document.createElement('div'); s.style.cssText = 'font-size:.8rem;color:#64748b;margin-bottom:.8rem'; s.textContent = title || '';
        var inp = document.createElement('input'); inp.readOnly = true; inp.value = link; inp.dir = 'ltr';
        inp.style.cssText = 'width:100%;font-size:.75rem;padding:.6rem;border:1px solid #e2e8f0;border-radius:.7rem;margin-bottom:.8rem;background:#f8fafc';
        inp.onfocus = function () { inp.select(); };
        function btn(label, bg, fg, fn) {
            var b = document.createElement('button'); b.type = 'button'; b.innerHTML = label;
            b.style.cssText = 'display:block;width:100%;padding:.8rem;border-radius:.9rem;border:0;font:800 .95rem Cairo,sans-serif;margin-bottom:.5rem;cursor:pointer;background:' + bg + ';color:' + fg;
            b.onclick = fn; return b;
        }
        box.appendChild(h); box.appendChild(s); box.appendChild(inp);
        box.appendChild(btn('<i class="fab fa-whatsapp"></i> إرسال عبر واتساب', '#16a34a', '#fff', function () { window.open(wa(text), '_blank', 'noopener'); close(); }));
        box.appendChild(btn('<i class="fas fa-copy"></i> نسخ الرابط', '#042A97', '#fff', function () { copy(link).then(function () { toast('تم نسخ الرابط ✓'); close(); }, function () { inp.select(); toast('انسخ الرابط يدويًا'); }); }));
        if (navigator.share) box.appendChild(btn('<i class="fas fa-share-nodes"></i> مشاركة…', '#EEEAE0', '#0F172A', function () { navigator.share({ title: title || 'EuroPass Academy', text: text }).catch(function () {}); close(); }));
        box.appendChild(btn('إغلاق', 'transparent', '#64748b', close));
        sheet.appendChild(box); sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
        document.body.appendChild(sheet);
    }

    window.epShare = { url: url, path: path, message: message, wa: wa, copy: copy, open: open, close: close, loginHref: loginHref, safeNext: safeNext };
})();
