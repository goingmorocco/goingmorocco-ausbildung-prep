/* EuroPass Academy — guided platform tour with the "يوروبوت" robot guide.
 *
 * Self-contained (no framework): injects its own CSS, highlights real parts of the dashboard
 * (elements carrying a data-tour="..." attribute) and explains each one in Arabic through a talking robot.
 *  - starts automatically the first time a student opens the dashboard (remembered per user, per browser)
 *  - a floating robot button replays it at any time:  window.epTour.start()
 */
(function () {
    'use strict';
    if (window.epTour) return;

    var KEY = 'ep_tour_v1_';
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

    // ---------------------------------------------------------------- steps
    // sel: element(s) to highlight on desktop; m: override on narrow screens ({sel,title,text} or {skip:true})
    var STEPS = [
        { title: 'أهلًا بك في EuroPass Academy! 👋',
          text: 'أنا «يوروبوت»، مساعدك الصغير. سآخذك في جولة سريعة (أقل من دقيقتين) لتعرف أين تجد كل شيء في المنصة. اضغط «التالي» لنبدأ!' },
        { sel: '[data-tour="welcome"]', title: 'بطاقة الترحيب ولغة الدراسة',
          text: 'هنا اسمك ولغات الدراسة. اختر اللغة التي تريد التدرّب عليها (الألمانية، الإنجليزية، الفرنسية أو الإسبانية)، وسيتغيّر كل المحتوى حسب اللغة المختارة.' },
        { sel: '[data-tour="stats"]', title: 'إحصائياتك',
          text: 'هنا ترى عدد الاختبارات التي أنجزتها، ومتوسط نتائجك، وعدد الأيام المتبقية على تجديد اشتراكك.' },
        { sel: '[data-tour="tasks"]', title: 'مهامك وألعابك',
          text: 'الواجبات والتمارين التي أرسلها مدرّسك وألعاب مقترحة لك تظهر هنا. مرّر لرؤية المزيد.' },
        { sel: '[data-tour="drills"]', title: 'تدريبات سريعة',
          text: 'تدريبات قصيرة (5 إلى 8 دقائق) في القراءة والكتابة والاستماع، مناسبة عندما يكون وقتك ضيقًا.' },
        { sel: '[data-tour="tests"]', title: 'الاختبارات المتاحة',
          text: 'هنا الاختبارات التجريبية الكاملة. اختر اختبارًا وابدأ، وبعد الانتهاء ستحصل على نتيجتك مع شرح لكل سؤال.' },
        { sel: '[data-tour="history"]', title: 'سجل الاختبارات',
          text: 'كل محاولاتك السابقة محفوظة هنا، فيمكنك مراجعة أخطائك ومتابعة تقدّمك مع الوقت.' },
        { sel: '[data-tour="nav-quick"]', title: 'قائمة التدريبات السريعة',
          text: 'من هذه القائمة تفتح تدريبات القراءة والكتابة والاستماع، وصفحة «كتاباتي» التي تجمع نصوصك وتصحيحاتها.',
          m: [
            { sel: '[data-tour="appbar"]', title: 'القائمة السفلية 📱',
              text: 'هذه قائمة التنقّل في المنصة، وهي دائمًا أمامك. «التدريب» و«المزيد» تفتحان قوائم صغيرة بداخلها خيارات (القراءة والكتابة والاستماع، والحصص المباشرة والاشتراك والدعم الفني وغيرها). أما الأيقونات الأخرى فتفتح صفحتها مباشرة، تعال أعرّفك عليها.' },
            { sel: '[data-tour="appbar"] [data-k="home"]', title: 'الرئيسية 🏠',
              text: 'اضغط هنا للعودة دائمًا إلى لوحتك: مهامك وإحصائياتك والاختبارات المتاحة وسجل محاولاتك.' },
            { sel: '[data-tour="appbar"] [data-k="games"]', title: 'الألعاب 🎮',
              text: 'العب وتعلّم واجمع نقاط الخبرة (XP) وتنافس في لوحة المتصدرين. وبداخلها «مختبر الإملاء» للتدرّب على الكتابة الصحيحة للكلمات والجمل.' },
            { sel: '[data-tour="appbar"] [data-k="class"]', title: 'الفصل 🧑‍🏫',
              text: 'هنا تجد مواد الدروس والملفات والواجبات الخاصة بمجموعتك.' }
          ] },
        { sel: '[data-tour="nav-classroom"]', title: 'الفصل الدراسي',
          text: 'هنا تجد مواد الدروس والملفات والواجبات الخاصة بمجموعتك.', m: { skip: true } },
        { sel: '[data-tour="nav-live"]', title: 'الحصص المباشرة',
          text: 'جدول الحصص المباشرة مع مدرّسك وروابط الدخول إليها.', m: { skip: true } },
        { sel: '[data-tour="nav-games"]', title: 'ألعاب اللغة 🎮',
          text: 'العب وتعلّم واجمع نقاط الخبرة (XP) وتنافس في لوحة المتصدرين. وبداخلها «مختبر الإملاء» للتدرّب على كتابة الكلمات والجمل بشكل صحيح، من السهل إلى الصعب.', m: { skip: true } },
        { sel: '[data-tour="nav-events"]', title: 'الفعاليات',
          text: 'تعرّف هنا على فعاليات الأكاديمية القادمة.', m: { skip: true } },
        { sel: '[data-tour="nav-blog"]', title: 'المدونة',
          text: 'مقالات ونصائح مفيدة لمساعدتك في رحلة تعلّم اللغة.', m: { skip: true } },
        { sel: '[data-tour="bell"]', title: 'الإشعارات 🔔',
          text: 'عندما ينشر مدرّسك واجبًا أو تمرينًا جديدًا، أو يصلك ردّ، سيظهر هنا رقم أحمر. لا تفوّت التنبيهات!' },
        { sel: '[data-tour="nav-sub"]', title: 'الاشتراك',
          text: 'من هنا تفعّل اشتراكك لفتح كل المستويات والاختبارات. التجربة المجانية متاحة لتتعرّف على المنصة أولًا.', m: { skip: true } },
        { sel: '[data-tour="support"]', title: 'الدعم الفني 💬',
          text: 'هل واجهتك مشكلة أو لديك سؤال؟ اضغط على هذا الزر واكتب لنا، وسنردّ عليك خلال ساعات العمل.' },
        { title: 'انتهت الجولة! 🎉',
          text: 'أصبحت تعرف أين تجد كل شيء. إذا نسيت شيئًا، اضغط على زر الروبوت 🤖 في أسفل الشاشة لإعادة الجولة في أي وقت. بالتوفيق!' }
    ];

    // ---------------------------------------------------------------- robot
    var ROBOT = '' +
        '<svg viewBox="0 0 120 132" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<g class="ept-float">' +
        '<line x1="60" y1="10" x2="60" y2="25" stroke="#042A97" stroke-width="4" stroke-linecap="round"/>' +
        '<circle class="ept-ant" cx="60" cy="9" r="6" fill="#DC0212"/>' +
        '<rect x="14" y="42" width="9" height="22" rx="4.5" fill="#042A97"/><rect x="97" y="42" width="9" height="22" rx="4.5" fill="#042A97"/>' +
        '<rect x="22" y="24" width="76" height="58" rx="22" fill="#fff" stroke="#042A97" stroke-width="4"/>' +
        '<rect x="32" y="34" width="56" height="38" rx="15" fill="#06226E"/>' +
        '<ellipse class="ept-eye" cx="47" cy="51" rx="5.5" ry="7.5" fill="#7dd3fc"/><ellipse class="ept-eye" cx="73" cy="51" rx="5.5" ry="7.5" fill="#7dd3fc"/>' +
        '<ellipse class="ept-mouth" cx="60" cy="63" rx="7" ry="2.4" fill="#7dd3fc"/>' +
        '<circle cx="39" cy="62" r="4" fill="#DC0212" opacity=".45"/><circle cx="81" cy="62" r="4" fill="#DC0212" opacity=".45"/>' +
        '<rect x="34" y="86" width="52" height="38" rx="15" fill="#042A97"/>' +
        '<circle cx="60" cy="104" r="8" fill="#DC0212"/><circle cx="60" cy="104" r="3.2" fill="#fff"/>' +
        '<rect x="16" y="90" width="14" height="28" rx="7" fill="#3B82F6"/>' +
        '<g class="ept-wave"><rect x="90" y="90" width="14" height="28" rx="7" fill="#3B82F6"/></g>' +
        '</g></svg>';

    var CSS = '' +
        '.ept-block{position:fixed;inset:0;z-index:9990;background:transparent}' +
        '.ept-spot{position:fixed;z-index:9991;border-radius:14px;pointer-events:none;box-shadow:0 0 0 9999px rgba(6,34,110,.66);transition:all .28s ease;outline:3px solid #DC0212;outline-offset:3px}' +
        '.ept-spot.ept-none{box-shadow:0 0 0 9999px rgba(6,34,110,.72);outline:none;width:0!important;height:0!important;left:50%!important;top:42%!important}' +
        '.ept-card{position:fixed;z-index:9992;inset-inline:12px;margin-inline:auto;max-width:460px;background:#fff;border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:16px 16px 14px;font-family:Cairo,sans-serif;direction:rtl;color:#0F172A}' +
        '.ept-card[data-pos="bottom"]{bottom:14px}.ept-card[data-pos="top"]{top:76px}.ept-card[data-pos="center"]{top:50%;transform:translateY(-10%)}' +
        '.ept-row{display:flex;gap:12px;align-items:flex-start}' +
        '.ept-bot{width:74px;flex:none;margin-top:-34px;filter:drop-shadow(0 6px 8px rgba(0,0,0,.22))}' +
        '.ept-body{flex:1;min-width:0;padding-top:12px}' +
        '.ept-title{font-weight:800;font-size:1rem;margin-bottom:4px;color:#042A97}' +
        '.ept-text{font-size:.92rem;line-height:1.75;color:#334155;min-height:3.2em}' +
        '.ept-foot{display:flex;align-items:center;gap:8px;margin-top:12px}' +
        '.ept-dots{flex:1;display:flex;gap:3px;flex-wrap:wrap}.ept-dots i{width:6px;height:6px;border-radius:99px;background:#cbd5e1}.ept-dots i.on{background:#DC0212;width:14px}' +
        '.ept-btn{border:0;border-radius:99px;padding:.5rem 1.1rem;font-weight:800;font-size:.9rem;cursor:pointer;font-family:inherit}' +
        '.ept-next{background:#042A97;color:#fff}.ept-prev{background:#eef2ff;color:#042A97}' +
        '.ept-skip{position:absolute;top:6px;inset-inline-end:12px;background:none;border:0;color:#94a3b8;font-size:.78rem;cursor:pointer;font-family:inherit}' +
        '.ept-btn:focus-visible,.ept-skip:focus-visible,.ept-fab:focus-visible{outline:3px solid #DC0212;outline-offset:2px}' +
        '.ept-fab{position:fixed;z-index:35;bottom:22px;inset-inline-start:16px;width:56px;height:56px;border-radius:99px;border:3px solid #fff;background:linear-gradient(135deg,#042A97,#3B82F6);box-shadow:0 8px 22px rgba(4,42,151,.4);cursor:pointer;padding:5px}' +
        '.ept-fab svg{width:100%;height:100%}.ept-fab:hover{transform:scale(1.06)}' +
        '.ept-tip{position:fixed;z-index:35;bottom:30px;inset-inline-start:82px;background:#0F172A;color:#fff;font-size:.78rem;font-weight:700;padding:.4rem .8rem;border-radius:99px;font-family:Cairo,sans-serif;direction:rtl;animation:ept-tip 7s ease forwards;pointer-events:none}' +
        '@keyframes ept-tip{0%,88%{opacity:1}100%{opacity:0}}' +
        '@keyframes ept-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}' +
        '@keyframes ept-blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}' +
        '@keyframes ept-ant{0%,100%{opacity:1}50%{opacity:.35}}' +
        '@keyframes ept-wave{0%,100%{transform:rotate(0)}50%{transform:rotate(-24deg)}}' +
        '@keyframes ept-talk{0%,100%{transform:scaleY(1)}50%{transform:scaleY(2.6)}}' +
        '.ept-float{animation:ept-float 3s ease-in-out infinite}' +
        '.ept-eye{animation:ept-blink 4s infinite;transform-box:fill-box;transform-origin:center}' +
        '.ept-ant{animation:ept-ant 1.4s infinite}' +
        '.ept-wave{animation:ept-wave 1.1s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 12%}' +
        '.ept-mouth{transform-box:fill-box;transform-origin:center}' +
        '.ept-talking .ept-mouth{animation:ept-talk .28s infinite}' +
        '.ept-talking .ept-wave{animation:none}' +
        '@media (prefers-reduced-motion:reduce){.ept-float,.ept-eye,.ept-ant,.ept-wave,.ept-talking .ept-mouth,.ept-spot{animation:none!important;transition:none!important}}' +
        '@media (min-width:768px){.ept-card{max-width:520px}.ept-bot{width:92px;margin-top:-44px}.ept-text{font-size:.98rem}}';

    // ---------------------------------------------------------------- state
    var steps = [], i = 0, els = {}, active = false, typer = null, targetEl = null, uid = 'anon', raf = 0;

    function isNarrow() { return window.innerWidth < 768; }
    function q(sel) { return sel ? document.querySelector(sel) : null; }
    function visible(el) {
        if (!el) return false;
        var r = el.getBoundingClientRect();
        var cs = getComputedStyle(el);
        return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none';
    }
    function buildSteps() {
        var narrow = isNarrow(), out = [];
        STEPS.forEach(function (s) {
            var st = s;
            if (narrow && s.m) {
                if (s.m.skip) return;
                (Array.isArray(s.m) ? s.m : [s.m]).forEach(function (x) {
                    if (x.sel && !visible(q(x.sel))) return;
                    out.push({ sel: x.sel, title: x.title, text: x.text });
                });
                return;
            }
            if (st.sel && !visible(q(st.sel))) return;          // section not shown for this student -> skip
            out.push(st);
        });
        return out;
    }
    function injectCss() {
        if (document.getElementById('ept-css')) return;
        var st = document.createElement('style'); st.id = 'ept-css'; st.textContent = CSS; document.head.appendChild(st);
    }

    // ---------------------------------------------------------------- render
    function place() {
        if (!active || !els.spot) return;
        var s = steps[i];
        if (!targetEl || !s.sel) { els.spot.classList.add('ept-none'); return; }
        var r = targetEl.getBoundingClientRect(), pad = 6;
        els.spot.classList.remove('ept-none');
        els.spot.style.left = Math.max(r.left - pad, 4) + 'px';
        els.spot.style.top = Math.max(r.top - pad, 4) + 'px';
        els.spot.style.width = Math.min(r.width + pad * 2, window.innerWidth - 8) + 'px';
        els.spot.style.height = (r.height + pad * 2) + 'px';
    }
    function schedulePlace() { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); }

    function typeText(text) {
        clearInterval(typer); els.card.classList.remove('ept-talking');
        if (reduce) { els.text.textContent = text; return; }
        var n = 0; els.text.textContent = ''; els.card.classList.add('ept-talking');
        typer = setInterval(function () {
            n += 2; els.text.textContent = text.slice(0, n);
            if (n >= text.length) { clearInterval(typer); els.card.classList.remove('ept-talking'); }
        }, 22);
    }

    function show(idx) {
        i = Math.max(0, Math.min(idx, steps.length - 1));
        var s = steps[i];
        targetEl = s.sel ? q(s.sel) : null;
        els.title.textContent = s.title;
        if (window.epSound && idx > 0 && active) epSound.play(i === steps.length - 1 ? 'win' : 'servo');
        typeText(s.text);
        els.prev.style.visibility = i === 0 ? 'hidden' : 'visible';
        els.next.textContent = i === steps.length - 1 ? 'إنهاء ✓' : (i === 0 ? 'هيا نبدأ' : 'التالي');
        els.dots.innerHTML = '';
        steps.forEach(function (_, k) { var d = document.createElement('i'); if (k === i) d.className = 'on'; els.dots.appendChild(d); });

        var pos = 'center';
        if (targetEl) {
            var inHeader = !!targetEl.closest('header'), fixed = false;
            for (var n = targetEl; n && n !== document.body; n = n.parentElement) { if (getComputedStyle(n).position === 'fixed') { fixed = true; break; } }
            if (!inHeader && !fixed) {
                var top = targetEl.getBoundingClientRect().top + window.scrollY - 92;
                window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
            }
            var r0 = targetEl.getBoundingClientRect();
            pos = (inHeader || (fixed && r0.top < window.innerHeight / 2)) ? 'bottom' : (fixed ? 'top' : 'bottom');
            if (inHeader) pos = 'bottom';
        }
        els.card.setAttribute('data-pos', pos);
        // spotlight follows the (smooth) scroll
        place(); [120, 300, 520, 800].forEach(function (t) { setTimeout(place, t); });
        els.next.focus({ preventScroll: true });
    }

    function open() {
        els.block = document.createElement('div'); els.block.className = 'ept-block';
        els.spot = document.createElement('div'); els.spot.className = 'ept-spot ept-none';
        els.card = document.createElement('div'); els.card.className = 'ept-card'; els.card.setAttribute('role', 'dialog'); els.card.setAttribute('aria-live', 'polite'); els.card.setAttribute('aria-label', 'جولة تعريفية');
        els.card.innerHTML =
            '<button class="ept-skip" type="button">تخطّي الجولة ✕</button>' +
            '<div class="ept-row"><div class="ept-bot">' + ROBOT + '</div><div class="ept-body"><div class="ept-title"></div><div class="ept-text"></div></div></div>' +
            '<div class="ept-foot"><div class="ept-dots"></div><button class="ept-btn ept-prev" type="button">السابق</button><button class="ept-btn ept-next" type="button">التالي</button></div>';
        document.body.appendChild(els.block); document.body.appendChild(els.spot); document.body.appendChild(els.card);
        els.title = els.card.querySelector('.ept-title'); els.text = els.card.querySelector('.ept-text');
        els.dots = els.card.querySelector('.ept-dots'); els.prev = els.card.querySelector('.ept-prev'); els.next = els.card.querySelector('.ept-next');
        els.card.querySelector('.ept-skip').addEventListener('click', function () { close(true); });
        els.prev.addEventListener('click', function () { show(i - 1); });
        els.next.addEventListener('click', function () { if (i >= steps.length - 1) close(true); else show(i + 1); });
        els.text.addEventListener('click', function () { if (typer) { clearInterval(typer); els.card.classList.remove('ept-talking'); els.text.textContent = steps[i].text; } });
        window.addEventListener('resize', onResize); window.addEventListener('scroll', schedulePlace, true);
        document.addEventListener('keydown', onKey, true);
    }
    function onResize() { schedulePlace(); }
    function onKey(e) {
        if (!active) return;
        if (e.key === 'Escape') { e.preventDefault(); close(true); }
        else if (e.key === 'ArrowLeft' || e.key === 'Enter' && document.activeElement && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); if (i >= steps.length - 1) close(true); else show(i + 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); show(i - 1); }
    }
    function close(markDone) {
        active = false; clearInterval(typer);
        ['block', 'spot', 'card'].forEach(function (k) { if (els[k] && els[k].parentNode) els[k].parentNode.removeChild(els[k]); });
        els = {};
        window.removeEventListener('resize', onResize); window.removeEventListener('scroll', schedulePlace, true);
        document.removeEventListener('keydown', onKey, true);
        if (markDone) { try { localStorage.setItem(KEY + uid, '1'); } catch (e) {} }
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    }

    function start() {
        if (active) return;
        injectCss();
        steps = buildSteps();
        if (steps.length < 2) return;
        active = true; open(); window.scrollTo(0, 0); show(0);
        if (window.epSound) epSound.play('robot');
    }

    // ---------------------------------------------------------------- floating replay button + auto start
    function addFab() {
        if (document.getElementById('ept-fab')) return;
        injectCss();
        var b = document.createElement('button');
        b.id = 'ept-fab'; b.type = 'button'; b.className = 'ept-fab';
        b.setAttribute('aria-label', 'جولة تعريفية في المنصة'); b.title = 'جولة تعريفية في المنصة';
        b.innerHTML = ROBOT; b.addEventListener('click', start);
        document.body.appendChild(b);
        return b;
    }
    function modalOpen() {
        var m = document.querySelectorAll('.fixed.inset-0');
        for (var k = 0; k < m.length; k++) {
            if (m[k].classList.contains('ept-block')) continue;
            if (visible(m[k])) return true;       // hidden (x-show / x-cloak) modals have no size and do not count
        }
        return false;
    }
    function boot() {
        var tries = 0;
        var t = setInterval(function () {
            tries++;
            if (visible(q('[data-tour="welcome"]'))) {
                clearInterval(t);
                var first = false;
                Promise.resolve(typeof sb !== 'undefined' && sb.auth ? sb.auth.getSession() : null).then(function (r) {
                    var u = r && r.data && r.data.session && r.data.session.user; if (u) uid = u.id;
                }).catch(function () {}).then(function () {
                    addFab();
                    var done = false; try { done = localStorage.getItem(KEY + uid) === '1'; } catch (e) {}
                    if (!done) {
                        first = true;
                        // wait (up to ~2 min) until no other modal is on screen (e.g. the new-account "choose your language" picker)
                        var waited = 0;
                        var w = setInterval(function () {
                            waited += 700;
                            if (!modalOpen()) { clearInterval(w); setTimeout(function () { if (!modalOpen()) start(); }, 500); }
                            else if (waited > 120000) clearInterval(w);
                        }, 700);
                    } else {
                        var tip = document.createElement('div'); tip.className = 'ept-tip'; tip.textContent = 'جولة تعريفية 🤖';
                        document.body.appendChild(tip); setTimeout(function () { tip.remove(); }, 7200);
                    }
                });
            } else if (tries > 60) clearInterval(t);
        }, 500);
    }

    window.epTour = { start: start, close: function () { close(false); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
