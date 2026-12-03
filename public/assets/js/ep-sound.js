/* EuroPass Academy — UI sounds, synthesized with the Web Audio API (no audio files).
 *   epSound.play('tap'|'tick'|'whoosh'|'robot'|'servo'|'correct'|'wrong'|'win'|'record'|'ping')
 *   epSound.toggle() / epSound.enabled() / epSound.setEnabled(bool)
 * - plays a soft "tap" on every button/link automatically (opt out with data-nosound, or pick another with data-sound="tick")
 * - nothing plays until the student's first tap (browser autoplay rules); the choice is remembered (localStorage "ep_sound")
 * - defaults to off for visitors who asked their device to reduce motion
 */
(function () {
    'use strict';
    if (window.epSound) return;

    var KEY = 'ep_sound', VOL = 0.5, ctx = null, master = null, noiseBuf = null, lastTap = 0;
    var on = true;
    try {
        var saved = localStorage.getItem(KEY);
        if (saved === '0') on = false;
        else if (saved === null && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) on = false;
    } catch (e) {}

    function ac() {
        if (!ctx) {
            var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
            try { ctx = new C(); master = ctx.createGain(); master.gain.value = VOL; master.connect(ctx.destination); } catch (e) { ctx = null; return null; }
        }
        if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
        return ctx;
    }
    function noise() {
        if (noiseBuf) return noiseBuf;
        var n = ctx.sampleRate * 0.6, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        return (noiseBuf = b);
    }

    // one enveloped oscillator note
    function tone(o) {
        var t0 = ctx.currentTime + (o.at || 0), dur = o.dur || 0.1;
        var osc = ctx.createOscillator(), g = ctx.createGain(), node = osc;
        osc.type = o.type || 'sine';
        osc.frequency.setValueAtTime(o.f, t0);
        if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(o.v || 0.2, t0 + Math.min(0.012, dur / 3));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        if (o.lp) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); f.connect(g); } else osc.connect(g);
        if (o.vib) {   // vibrato / tremolo for the robotic feel
            var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibDepth || 14;
            l.connect(lg); lg.connect(osc.frequency); l.start(t0); l.stop(t0 + dur + 0.02);
        }
        g.connect(master); osc.start(t0); osc.stop(t0 + dur + 0.03);
    }
    function sweepNoise(o) {
        var t0 = ctx.currentTime + (o.at || 0), dur = o.dur || 0.2;
        var s = ctx.createBufferSource(); s.buffer = noise();
        var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
        f.frequency.setValueAtTime(o.from, t0); f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
        var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(o.v || 0.12, t0 + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.05);
    }
    function arp(freqs, step, type, v, len) {
        freqs.forEach(function (f, i) { tone({ f: f, at: i * step, dur: len || step * 1.8, type: type || 'triangle', v: v || 0.2 }); });
    }

    var SOUNDS = {
        tap:     function () { tone({ f: 620, to: 400, dur: 0.06, type: 'sine', v: 0.14 }); },
        tick:    function () { tone({ f: 980, to: 760, dur: 0.045, type: 'triangle', v: 0.16 }); },
        whoosh:  function () { sweepNoise({ from: 300, to: 2400, dur: 0.22, v: 0.1 }); },
        ping:    function () { tone({ f: 1320, dur: 0.18, type: 'sine', v: 0.16 }); tone({ f: 1760, at: 0.09, dur: 0.22, type: 'sine', v: 0.12 }); },
        // "beep-boop" robot greeting
        robot:   function () {
            tone({ f: 520, to: 760, dur: 0.09, type: 'square', v: 0.09, lp: 2200, vib: 28, vibDepth: 18 });
            tone({ f: 760, at: 0.11, dur: 0.07, type: 'square', v: 0.08, lp: 2200 });
            tone({ f: 330, to: 190, at: 0.22, dur: 0.2, type: 'square', v: 0.1, lp: 1500, vib: 22, vibDepth: 12 });
            tone({ f: 1500, at: 0.46, dur: 0.05, type: 'sine', v: 0.08 });
        },
        // little servo whirr for each tour step
        servo:   function () { tone({ f: 210, to: 330, dur: 0.13, type: 'sawtooth', v: 0.05, lp: 900, vib: 40, vibDepth: 25 }); },
        correct: function () { arp([660, 830, 990], 0.07, 'triangle', 0.2, 0.16); },
        wrong:   function () { tone({ f: 190, to: 120, dur: 0.22, type: 'sawtooth', v: 0.09, lp: 700 }); },
        win:     function () { arp([523, 659, 784, 1047], 0.09, 'triangle', 0.2, 0.22); tone({ f: 1047, at: 0.4, dur: 0.45, type: 'sine', v: 0.14 }); },
        record:  function () {
            arp([523, 659, 784, 1047, 1319], 0.08, 'triangle', 0.2, 0.2);
            tone({ f: 1568, at: 0.45, dur: 0.5, type: 'sine', v: 0.14 });
            [2093, 2637, 3136].forEach(function (f, i) { tone({ f: f, at: 0.5 + i * 0.07, dur: 0.12, type: 'sine', v: 0.06 }); });
        }
    };

    function play(name) {
        if (!on) return;
        var fn = SOUNDS[name]; if (!fn) return;
        // browsers block audio until the student has tapped once; skip instead of queueing a late burst
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        var c = ac(); if (!c) return;
        function run() { try { fn(); } catch (e) {} }
        if (c.state === 'running') run();
        else { var p; try { p = c.resume(); } catch (e) {} if (p && p.then) p.then(function () { if (c.state === 'running') run(); }).catch(function () {}); }   // phones suspend audio when idle
    }
    function setEnabled(v) {
        on = !!v;
        try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
        syncBtn();
        if (on) { ac(); play('ping'); }
        try { document.dispatchEvent(new CustomEvent('epsound:change', { detail: on })); } catch (e) {}
    }

    // ---- automatic click sounds (first tap also unlocks audio)
    document.addEventListener('click', function (e) {
        if (!on) { return; }
        var t = e.target && e.target.closest ? e.target.closest('button, a[href], [role="button"], summary, label.cursor-pointer, .g-chip, [\\@click], [x-on\\:click], [onclick], .cursor-pointer, input[type="checkbox"], input[type="radio"], select') : null;
        if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true' || t.closest('[data-nosound]')) return;
        var now = Date.now(); if (now - lastTap < 60) return; lastTap = now;
        play(t.getAttribute('data-sound') || (t.classList && t.classList.contains('epa-tab') ? 'tick' : 'tap'));
    }, true);
    // unlock on first touch/click even if sounds are triggered by code later
    ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function once() { if (on) ac(); document.removeEventListener(ev, once, true); }, true); });

    // ---- small floating on/off button for wide screens (phones use the "More" sheet of the tab bar)
    var btn;
    function syncBtn() {
        if (!btn) return;
        btn.innerHTML = '<i class="fas ' + (on ? 'fa-volume-high' : 'fa-volume-xmark') + '"></i>';
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.title = on ? 'إيقاف الأصوات' : 'تشغيل الأصوات';
        btn.setAttribute('aria-label', btn.title);
        btn.style.color = on ? '#042A97' : '#94a3b8';
    }
    function addBtn() {
        if (document.getElementById('ep-sound-btn') || !document.body || document.body.hasAttribute('data-no-sound-btn')) return;
        var st = document.createElement('style');
        st.textContent = '#ep-sound-btn{position:fixed;left:104px;bottom:16px;z-index:60;width:38px;height:38px;border-radius:999px;border:1px solid rgba(0,0,0,.12);background:#fff;box-shadow:0 4px 14px rgba(0,0,0,.15);cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center}' +
                         '@media (max-width:767px){body.epa-on #ep-sound-btn{display:none}#ep-sound-btn{left:auto;right:16px;bottom:16px}}';
        document.head.appendChild(st);
        btn = document.createElement('button'); btn.id = 'ep-sound-btn'; btn.type = 'button'; btn.setAttribute('data-nosound', '');
        btn.addEventListener('click', function () { setEnabled(!on); });
        document.body.appendChild(btn); syncBtn();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addBtn); else addBtn();

    window.epSound = { play: play, enabled: function () { return on; }, setEnabled: setEnabled, toggle: function () { setEnabled(!on); return on; } };
})();
