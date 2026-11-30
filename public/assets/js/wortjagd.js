/* Wortjagd — a 2D side-scrolling action game whose gates are language puzzles.
 *
 *   const g = Wortjagd.start({
 *       items,                       // from game_start (no answers inside)
 *       check: (id, answer) => Promise<boolean>,   // game_check RPC
 *       onFinish: (attempts) => {},  // [{id, a, ms}] -> game_finish
 *       onQuit: () => {}
 *   });
 *   g.destroy();
 *
 * The client never knows the answers: every orb / word block is judged by the server.
 */
(function (global) {
    'use strict';

    const W = 960, H = 540, GROUND = 450;
    const GRAV = 1900, RUN = 270, JUMP_V = 720, COYOTE = 0.1, BUFFER = 0.12;
    const MAX_HEARTS = 3;
    const SLOT_H = [85, 165, 95, 170];

    const T = {
        start: 'اضغط للبدء', how: 'الأسهم / A D للحركة — مسافة / W للقفز — اقفز فوق الوحوش لسحقها',
        how2: 'المس الإجابة الصحيحة لفتح البوابة', pause: 'إيقاف مؤقت', resume: 'متابعة',
        quit: 'خروج', article: 'اختر أداة التعريف الصحيحة', quiz: 'ما معنى هذه الكلمة؟',
        sentence: 'اجمع الكلمات بالترتيب الصحيح', reset: 'إعادة', rotate: 'أدر هاتفك أفقيًا للعب أفضل',
        net: 'تعذّر التحقق، حاول مرة أخرى', gate: 'البوابة'
    };

    function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    // ---------------------------------------------------------------- world
    function buildWorld(items, measure) {
        const solids = [], coins = [], enemies = [], spikes = [], gates = [];
        let x = 0;
        const ground = (x1, x2) => solids.push({ x: x1, y: GROUND, w: x2 - x1, h: H - GROUND + 60, kind: 'ground' });

        // safe start pad
        let start = 0; x = 420;

        items.forEach((it, i) => {
            const r = rng(hash(String(it.id)) + i);
            const gate = { item: it, idx: i, start: x, open: false, openT: 0, orbs: [], wall: null, t0: null, tries: 0, built: [], zoneX: 0, kind: it.kind };
            const segStart = x;

            if (it.kind === 'sentence') {
                const toks = it.tokens || [];
                let cx = x + 260;
                gate.zoneX = cx - 160;
                const items2 = [];
                toks.forEach((tk, k) => {
                    const ow = Math.max(70, measure(String(tk)) + 28), pw = ow + 40;
                    const h = SLOT_H[k % 4];
                    solids.push({ x: cx, y: GROUND - h, w: pw, h: 14, kind: 'plat' });
                    items2.push({ x: cx + pw / 2 - ow / 2, y: GROUND - h - 46, w: ow, h: 34, label: String(tk), value: tk, used: false, bad: false });
                    for (let c = 0; c < 2; c++) coins.push({ x: cx + 20 + c * 36, y: GROUND - h - 90, got: false });
                    cx += pw + 70;
                });
                gate.orbs = items2;
                enemies.push({ x: segStart + 330, y: GROUND - 26, w: 36, h: 26, dir: 1, min: segStart + 300, max: segStart + 640, alive: true, t: 0 });
                if (toks.length > 5) enemies.push({ x: cx - 400, y: GROUND - 26, w: 36, h: 26, dir: -1, min: cx - 560, max: cx - 220, alive: true, t: 0 });
                const gx = cx + 40;
                ground(segStart - 20, gx + 22 + 520);
                gate.wall = { x: gx, y: -200, w: 22, h: GROUND + 200, kind: 'wall' };
                solids.push(gate.wall);
                gate.x = gx; x = gx + 22 + 520;
            } else {
                // lead-in
                const lead = 620 + r() * 180;
                const hasPit = i % 2 === 1;
                const pitX = segStart + lead * 0.5, pitW = 140;
                gate.zoneX = segStart + lead;
                // gate platforms
                const opts = it.kind === 'article' ? ['der', 'die', 'das'] : (it.options || []);
                const order = opts.map((o, k) => k).sort(() => r() - 0.5);
                let cx = segStart + lead;
                const orbs = [];
                order.forEach((k, slot) => {
                    const label = opts[k];
                    const ow = Math.max(74, measure(String(label)) + 30), pw = ow + 36;
                    const h = SLOT_H[slot % 4];
                    solids.push({ x: cx, y: GROUND - h, w: pw, h: 14, kind: 'plat' });
                    orbs.push({ x: cx + pw / 2 - ow / 2, y: GROUND - h - 46, w: ow, h: 34, label: String(label), value: label, bad: false });
                    cx += pw + 40;
                });
                gate.orbs = orbs;
                const gx = cx + 40;
                // ground (with an optional pit) and hazards
                if (hasPit) { ground(segStart - 20, pitX); ground(pitX + pitW, gx + 22 + 120); for (let c = 0; c < 4; c++) coins.push({ x: pitX + 15 + c * 32, y: GROUND - 120 + Math.abs(c - 1.5) * 14, got: false }); }
                else {
                    ground(segStart - 20, gx + 22 + 120);
                    spikes.push({ x: pitX, y: GROUND - 22, w: 54, h: 22 });
                    for (let c = 0; c < 4; c++) coins.push({ x: pitX - 6 + c * 22, y: GROUND - 110 + Math.abs(c - 1.5) * 12, got: false });
                }
                enemies.push({ x: segStart + lead * 0.25, y: GROUND - 26, w: 36, h: 26, dir: 1, min: segStart + 60, max: segStart + lead * 0.42, alive: true, t: 0 });
                if (i >= 2) enemies.push({ x: segStart + lead + 120, y: GROUND - 26, w: 36, h: 26, dir: -1, min: segStart + lead + 20, max: gx - 80, alive: true, t: 0 });
                // a bonus platform with coins
                solids.push({ x: segStart + lead * 0.7, y: GROUND - 110, w: 90, h: 14, kind: 'plat' });
                for (let c = 0; c < 3; c++) coins.push({ x: segStart + lead * 0.7 + 14 + c * 30, y: GROUND - 150, got: false });
                gate.wall = { x: gx, y: -200, w: 22, h: GROUND + 200, kind: 'wall' };
                solids.push(gate.wall);
                gate.x = gx; x = gx + 22 + 120;
            }
            gate.end = x;
            gates.push(gate);
        });

        // start pad ground + finish flag
        ground(-300, 420);
        ground(x - 140, x + 420);
        // make sure the start pad connects to the first segment
        const flag = { x: x + 220, y: GROUND - 150, w: 14, h: 150 };
        return { solids, coins, enemies, spikes, gates, flag, width: x + 420, start };
    }

    // ---------------------------------------------------------------- audio
    function makeAudio() {
        let ctx = null, muted = false;
        function ensure() { try { if (!ctx) ctx = new (global.AudioContext || global.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; } return ctx; }
        function beep(f, d, type, slide, vol) {
            if (muted) return; const c = ensure(); if (!c) return;
            const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
            o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
            g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
            o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
        }
        return {
            ensure, get muted() { return muted; }, set muted(v) { muted = v; },
            jump: () => beep(380, .15, 'square', 380), coin: () => { beep(880, .08, 'square'); setTimeout(() => beep(1320, .1, 'square'), 70); },
            stomp: () => beep(220, .12, 'sawtooth', -120), hurt: () => beep(180, .3, 'sawtooth', -120, .07),
            ok: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .14, 'triangle', 0, .07), i * 90)),
            bad: () => { beep(160, .25, 'square', -60, .06); }, pick: () => beep(660, .08, 'triangle', 200, .06),
            win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => beep(f, .2, 'triangle', 0, .08), i * 120))
        };
    }

    // ---------------------------------------------------------------- game
    function start(opts) {
        const items = opts.items || [];
        const doc = document;
        const root = doc.createElement('div');
        root.setAttribute('data-wortjagd', '');
        root.style.cssText = 'position:fixed;inset:0;z-index:70;background:#0b1020;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden';
        const cv = doc.createElement('canvas');
        cv.width = W; cv.height = H;
        cv.style.cssText = 'display:block;background:#7ec8ff;image-rendering:auto;max-width:100%;max-height:100%';
        root.appendChild(cv);
        const ctx = cv.getContext('2d'); ctx.direction = 'ltr';
        const mctx = doc.createElement('canvas').getContext('2d'); mctx.font = 'bold 20px sans-serif';
        const measure = s => mctx.measureText(s).width;

        function fit() {
            const vw = root.clientWidth || global.innerWidth, vh = root.clientHeight || global.innerHeight;
            const k = Math.min(vw / W, vh / H);
            cv.style.width = Math.floor(W * k) + 'px'; cv.style.height = Math.floor(H * k) + 'px';
            layoutUI();
        }
        function btn(txt, css, label) {
            const b = doc.createElement('button'); b.type = 'button'; b.innerHTML = txt; if (label) b.setAttribute('aria-label', label);
            b.style.cssText = 'position:absolute;font:700 18px sans-serif;color:#fff;background:rgba(15,23,42,.62);border:2px solid rgba(255,255,255,.55);border-radius:14px;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;touch-action:none;' + css;
            root.appendChild(b); return b;
        }
        const bQuit = btn('✕', 'top:10px;left:10px;width:44px;height:44px', 'خروج');
        const bMute = btn('🔊', 'top:10px;left:62px;width:44px;height:44px', 'صوت');
        const bPause = btn('II', 'top:10px;left:114px;width:44px;height:44px', 'إيقاف');
        const bReset = btn('↺ ' + T.reset, 'bottom:14px;left:50%;transform:translateX(-50%);height:44px;padding:0 16px;display:none', T.reset);
        const bL = btn('◀', 'bottom:18px;left:18px;width:78px;height:78px;font-size:30px', 'يسار');
        const bR = btn('▶', 'bottom:18px;left:112px;width:78px;height:78px;font-size:30px', 'يمين');
        const bJ = btn('⤒', 'bottom:18px;right:18px;width:96px;height:96px;font-size:36px;border-radius:50%', 'قفز');
        const rot = doc.createElement('div'); rot.textContent = T.rotate;
        rot.style.cssText = 'position:absolute;top:60px;left:50%;transform:translateX(-50%);background:#fde68a;color:#78350f;font:700 14px sans-serif;padding:8px 14px;border-radius:12px;display:none;white-space:nowrap';
        root.appendChild(rot);
        const isTouch = ('ontouchstart' in global) || (navigator.maxTouchPoints > 0);
        function layoutUI() {
            const show = isTouch || root.clientWidth < 760;
            [bL, bR, bJ].forEach(b => b.style.display = show ? 'flex' : 'none');
            rot.style.display = (root.clientHeight > root.clientWidth && show) ? 'block' : 'none';
        }
        doc.body.appendChild(root);

        // ---- state
        const audio = makeAudio();
        const world = buildWorld(items, measure);
        const keys = { l: false, r: false, j: false };
        const S = {
            mode: 'intro', t: 0, hearts: MAX_HEARTS, coins: 0, stomps: 0, cam: 0, shake: 0, msg: '', msgT: 0,
            p: { x: 120, y: GROUND - 44, w: 26, h: 44, vx: 0, vy: 0, ground: null, coyote: 0, buf: 0, face: 1, inv: 0, anim: 0 },
            checkpoint: { x: 120, y: GROUND - 44 }, gi: 0, attempts: [], pending: false, particles: [], done: false, world
        };
        const gateOf = () => world.gates[S.gi];

        function say(m, t) { S.msg = m; S.msgT = t || 1.6; }
        function burst(x, y, col, n) { for (let i = 0; i < (n || 12); i++) S.particles.push({ x, y, vx: (Math.random() - .5) * 420, vy: -Math.random() * 380, life: .6 + Math.random() * .4, col }); }
        function respawn(resetHearts) {
            const p = S.p; p.x = S.checkpoint.x; p.y = S.checkpoint.y; p.vx = p.vy = 0; p.inv = 1.4; p.ground = null;
            if (resetHearts) S.hearts = MAX_HEARTS;
        }
        function hurt(knock) {
            const p = S.p; if (p.inv > 0 || S.mode !== 'play') return;
            S.hearts--; p.inv = 1.4; S.shake = .25; audio.hurt(); burst(p.x + 13, p.y + 20, '#ef4444', 14);
            p.vy = -420; p.vx = (knock || -p.face) * 260; p.ground = null;
            if (S.hearts <= 0) { say('♥ ♥ ♥  حاول مرة أخرى', 1.4); respawn(true); resetSentence(); }
        }
        function clearSentence(g) { g.built = []; g.orbs.forEach(o => { o.used = false; o.wait = hit(S.p, o); }); }
        function resetSentence() { const g = gateOf(); if (g && g.kind === 'sentence') clearSentence(g); }
        function record(g, answer) {
            const ms = Math.max(300, Math.round(performance.now() - (g.t0 || performance.now())));
            const n = S.attempts.filter(a => a.id === g.item.id).length;
            if (n < 4) S.attempts.push({ id: g.item.id, a: answer, ms });
            g.t0 = performance.now();
        }

        async function judge(g, answer, orb) {
            if (S.pending) return; S.pending = true;
            let ok = false, failed = false;
            try { ok = !!(await opts.check(g.item.id, answer)); } catch (e) { failed = true; }
            S.pending = false;
            if (S.done) return;
            if (failed) { say(T.net, 1.6); if (orb) orb.used = false; if (g.kind === 'sentence') { g.built.pop(); } return; }
            record(g, answer);
            if (ok) {
                g.open = true; audio.ok(); S.checkpoint = { x: g.x + 70, y: GROUND - 44 };
                burst(g.x + 11, GROUND - 120, '#fbbf24', 28); say('✔', 1);
            } else {
                audio.bad(); say('✘', .8);
                if (orb) orb.bad = true;
                if (g.kind === 'sentence') clearSentence(g);
                hurt(1);
            }
        }

        // ---- update
        function solidsNear() { return world.solids; }
        function moveX(p, dx) {
            p.x += dx;
            for (const s of solidsNear()) {
                if (s.kind === 'plat' || s.dead) continue;
                if (p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y) {
                    if (dx > 0) p.x = s.x - p.w; else if (dx < 0) p.x = s.x + s.w; p.vx = 0;
                }
            }
        }
        function moveY(p, dy) {
            const prevBottom = p.y + p.h; p.y += dy; p.ground = null;
            for (const s of solidsNear()) {
                if (s.dead) continue;
                if (!(p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y)) continue;
                if (s.kind === 'plat') {
                    if (dy >= 0 && prevBottom <= s.y + 6) { p.y = s.y - p.h; p.vy = 0; p.ground = s; }
                } else if (dy > 0) { p.y = s.y - p.h; p.vy = 0; p.ground = s; }
                else if (dy < 0) { p.y = s.y + s.h; p.vy = 0; }
            }
        }
        function step(dt) {
            const p = S.p; S.t += dt;
            if (S.msgT > 0) S.msgT -= dt;
            if (S.shake > 0) S.shake -= dt;
            if (p.inv > 0) p.inv -= dt;
            const g = gateOf();
            if (g && g.t0 === null && p.x > g.zoneX - 240) g.t0 = performance.now();

            // input
            const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
            const accel = p.ground ? 2600 : 1500;
            if (dir) { p.vx += dir * accel * dt; p.face = dir; } else { const f = (p.ground ? 2400 : 500) * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
            p.vx = Math.max(-RUN, Math.min(RUN, p.vx));
            if (keys.j) { p.buf = BUFFER; } else if (p.buf > 0) p.buf -= dt;
            if (p.ground) p.coyote = COYOTE; else p.coyote -= dt;
            if (p.buf > 0 && p.coyote > 0) { p.vy = -JUMP_V; p.coyote = 0; p.buf = 0; p.ground = null; audio.jump(); }
            if (!keys.j && p.vy < -260) p.vy = -260;       // variable jump height
            p.vy = Math.min(p.vy + GRAV * dt, 1100);
            if (p.ground && p.ground.vx) p.x += p.ground.vx * dt;
            moveX(p, p.vx * dt); moveY(p, p.vy * dt);
            p.x = Math.max(-280, p.x);
            p.anim += Math.abs(p.vx) * dt * 0.05;

            if (p.y > H + 120) { hurt(0); if (S.hearts > 0) respawn(false); }

            // enemies
            for (const e of world.enemies) {
                if (!e.alive) continue;
                e.t += dt; e.x += e.dir * 55 * dt;
                if (e.x < e.min) { e.x = e.min; e.dir = 1; } else if (e.x + e.w > e.max) { e.x = e.max - e.w; e.dir = -1; }
                if (hit(p, e)) {
                    if (p.vy > 80 && p.y + p.h - 14 < e.y + e.h / 2) { e.alive = false; p.vy = -520; S.stomps++; audio.stomp(); burst(e.x + 18, e.y + 10, '#4ade80', 10); }
                    else hurt(p.x < e.x ? -1 : 1);
                }
            }
            for (const s of world.spikes) if (hit(p, { x: s.x + 4, y: s.y + 6, w: s.w - 8, h: s.h - 6 })) hurt(-p.face);
            for (const c of world.coins) if (!c.got && Math.abs(c.x - (p.x + 13)) < 20 && Math.abs(c.y - (p.y + 22)) < 28) { c.got = true; S.coins++; audio.coin(); }

            // puzzle
            if (g && !g.open && !S.pending) {
                if (g.kind === 'sentence') {
                    for (const o of g.orbs) { if (o.wait) { if (!hit(p, o)) o.wait = false; continue; } if (!o.used && hit(p, o)) {
                        o.used = true; g.built.push(o.value); audio.pick();
                        if (g.built.length === g.orbs.length) judge(g, g.built.slice(), null);
                        break;
                    } }
                } else {
                    for (const o of g.orbs) if (!o.bad && hit(p, o)) { judge(g, o.value, o); break; }
                }
            }
            if (g && g.open) {
                g.openT = Math.min(1, g.openT + dt * 2);
                if (g.openT >= 1 && g.wall && !g.wall.dead) { g.wall.dead = true; }
                if (p.x > g.x + 60 && S.gi < world.gates.length - 1) S.gi++;
            }
            if (S.gi === world.gates.length - 1 && g.open && hit(p, world.flag) && !S.done) {
                S.done = true; S.mode = 'done'; audio.win(); burst(world.flag.x, world.flag.y, '#fbbf24', 40);
                setTimeout(() => { opts.onFinish && opts.onFinish(S.attempts.slice()); }, 900);
            }
            // particles
            for (const q of S.particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt; q.life -= dt; }
            S.particles = S.particles.filter(q => q.life > 0);
            S.cam = Math.max(0, Math.min(world.width - W, p.x - W * 0.4));
        }

        // ---- render
        function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
        function drawBg() {
            const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6cb6ff'); g.addColorStop(.7, '#cfeaff'); g.addColorStop(1, '#fff3d6');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = 'rgba(255,255,255,.85)';
            for (let i = 0; i < 7; i++) { const cx = ((i * 330 - S.cam * .15 + S.t * 6) % (W + 400) + W + 400) % (W + 400) - 200, cy = 70 + (i % 3) * 45; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.arc(cx + 30, cy + 6, 22, 0, 7); ctx.arc(cx - 28, cy + 8, 20, 0, 7); ctx.fill(); }
            [[.25, '#9bb8d9', 250, 90], [.45, '#7fa7c4', 300, 60]].forEach(([k, col, wv, amp]) => {
                ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
                for (let x = 0; x <= W; x += 16) ctx.lineTo(x, GROUND - 40 - amp * (.5 + .5 * Math.sin((x + S.cam * k) / wv * 2)));
                ctx.lineTo(W, H); ctx.fill();
            });
        }
        function drawSolids() {
            for (const s of world.solids) {
                if (s.dead) continue; const x = s.x - S.cam; if (x > W + 50 || x + s.w < -50) continue;
                if (s.kind === 'ground') { ctx.fillStyle = '#7a4b25'; ctx.fillRect(x, s.y, s.w, s.h); ctx.fillStyle = '#4caf50'; ctx.fillRect(x, s.y, s.w, 14); ctx.fillStyle = '#6dd36f'; ctx.fillRect(x, s.y, s.w, 5); ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < s.w; k += 40) ctx.fillRect(x + k + 10, s.y + 30 + (k / 40 % 3) * 18, 14, 8); }
                else if (s.kind === 'plat') { ctx.fillStyle = '#a16207'; rr(x, s.y, s.w, s.h, 5); ctx.fill(); ctx.fillStyle = '#facc15'; ctx.fillRect(x + 3, s.y, s.w - 6, 4); }
                else if (s.kind === 'wall') { /* drawn with gate */ }
            }
        }
        function drawGate(g) {
            const x = g.x - S.cam; if (x > W + 60 || x < -60) return;
            const o = g.openT; if (o >= 1) return;
            const hgt = (GROUND + 0) * (1 - o);
            ctx.fillStyle = '#334155'; ctx.fillRect(x, GROUND - hgt, 22, hgt);
            ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
            for (let y = GROUND - hgt; y < GROUND; y += 30) { ctx.strokeRect(x, y, 22, 30); }
            ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fbbf24'; ctx.fillText(g.open ? '🔓' : '🔒', x + 11, GROUND - 150 - o * 100);
        }
        function drawOrbs(g) {
            const list = g.orbs;
            for (const orb of list) {
                if (g.open && g.kind !== 'sentence') { continue; }
                const x = orb.x - S.cam; if (x > W + 100 || x + orb.w < -100) continue;
                const y = orb.y + Math.sin(S.t * 3 + orb.x) * 4;
                if (orb.used) continue;
                const col = orb.bad ? '#9ca3af' : (g.kind === 'sentence' ? '#f59e0b' : '#6366f1');
                ctx.save(); ctx.shadowColor = orb.bad ? 'transparent' : col; ctx.shadowBlur = 16;
                ctx.fillStyle = col; rr(x, y, orb.w, orb.h, 17); ctx.fill(); ctx.restore();
                ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(x + 4, y + 3, orb.w - 8, 10, 5); ctx.fill();
                ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
                ctx.fillText(orb.label, x + orb.w / 2, y + orb.h / 2 + 1); ctx.textBaseline = 'alphabetic';
            }
        }
        function drawPlayer() {
            const p = S.p, x = p.x - S.cam, y = p.y;
            if (p.inv > 0 && Math.floor(p.inv * 14) % 2 === 0) return;
            ctx.save(); ctx.translate(x + p.w / 2, y); ctx.scale(p.face, 1);
            const leg = p.ground ? Math.sin(p.anim * 3) * 7 : 5;
            ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-9, 30, 8, 14 + leg * .3); ctx.fillRect(1, 30, 8, 14 - leg * .3);
            ctx.fillStyle = '#2563eb'; rr(-12, 12, 24, 22, 6); ctx.fill();                      // body
            ctx.fillStyle = '#fcd9b6'; ctx.beginPath(); ctx.arc(0, 8, 11, 0, 7); ctx.fill();     // head
            ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(0, 3, 11, Math.PI, 0); ctx.fill(); // hair
            ctx.fillStyle = '#111'; ctx.fillRect(4, 6, 3, 4);                                    // eye
            ['#111', '#dc0212', '#fbbf24'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(-12, 16 + i * 3, 24, 3); }); // flag scarf
            ctx.fillStyle = '#dc0212'; ctx.fillRect(-14 - Math.sin(S.t * 10) * 2, 17, 5, 8);
            ctx.restore();
        }
        function drawEnemies() {
            for (const e of world.enemies) {
                if (!e.alive) continue; const x = e.x - S.cam; if (x > W + 50 || x < -60) continue;
                const sq = 1 + Math.sin(e.t * 8) * .08;
                ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(x + 18, e.y + 26, 19 * sq, 24 / sq, 0, Math.PI, 0); ctx.fill();
                ctx.fillRect(x - 1, e.y + 22, 38, 4);
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 11, e.y + 12, 5, 0, 7); ctx.arc(x + 25, e.y + 12, 5, 0, 7); ctx.fill();
                ctx.fillStyle = '#111'; ctx.fillRect(x + 11 + e.dir * 2, e.y + 10, 3, 4); ctx.fillRect(x + 25 + e.dir * 2, e.y + 10, 3, 4);
            }
            ctx.fillStyle = '#94a3b8';
            for (const s of world.spikes) { const x = s.x - S.cam; for (let k = 0; k < s.w; k += 18) { ctx.beginPath(); ctx.moveTo(x + k, s.y + s.h); ctx.lineTo(x + k + 9, s.y); ctx.lineTo(x + k + 18, s.y + s.h); ctx.fill(); } }
        }
        function drawCoins() {
            for (const c of world.coins) {
                if (c.got) continue; const x = c.x - S.cam; if (x > W + 20 || x < -20) continue;
                const k = Math.abs(Math.cos(S.t * 4 + c.x * .05));
                ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.ellipse(x, c.y + Math.sin(S.t * 3 + c.x) * 3, 8 * k + 1.5, 9, 0, 0, 7); ctx.fill();
            }
        }
        function drawFlag() {
            const f = world.flag, x = f.x - S.cam; ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x, f.y, 6, f.h);
            [['#111', 0], ['#dc0212', 14], ['#fbbf24', 28]].forEach(([c, o]) => { ctx.fillStyle = c; ctx.fillRect(x + 6, f.y + 6 + o + Math.sin(S.t * 4 + o) * 1.5, 46, 14); });
        }
        function banner(txt, sub, y) {
            ctx.font = 'bold 30px sans-serif'; const w = Math.max(220, ctx.measureText(txt).width + 60);
            ctx.fillStyle = 'rgba(15,23,42,.82)'; rr(W / 2 - w / 2, y, w, sub ? 78 : 52, 16); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(txt, W / 2, y + 36);
            if (sub) { ctx.font = '600 16px sans-serif'; ctx.fillStyle = '#cbd5e1'; ctx.fillText(sub, W / 2, y + 64); }
        }
        function hud() {
            const g = gateOf(); if (!g) return;
            ctx.textAlign = 'center';
            if (g.kind === 'article') banner('___  ' + g.item.word, T.article, 14);
            else if (g.kind === 'quiz') banner(g.item.prompt, T.quiz, 14);
            else {
                const need = g.orbs.length, line = g.built.join(' ') + (g.built.length < need ? '  ' + '▢ '.repeat(need - g.built.length) : '');
                banner(line, (g.item.hint || T.sentence), 14);
            }
            // hearts, coins, progress
            ctx.textAlign = 'left'; ctx.font = '26px sans-serif';
            for (let i = 0; i < MAX_HEARTS; i++) { ctx.fillStyle = i < S.hearts ? '#ef4444' : 'rgba(0,0,0,.3)'; ctx.fillText('♥', W - 150 + i * 34, 40); }
            ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = '#92400e'; ctx.fillText('● ' + S.coins, W - 150, 70);
            ctx.fillStyle = 'rgba(15,23,42,.6)'; ctx.fillRect(W - 150, 80, 120, 8); ctx.fillStyle = '#fbbf24';
            ctx.fillRect(W - 150, 80, 120 * (world.gates.filter(x => x.open).length / world.gates.length), 8);
            if (S.msgT > 0) { ctx.font = 'bold 36px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 5; ctx.strokeText(S.msg, W / 2, 190); ctx.fillText(S.msg, W / 2, 190); }
        }
        function overlay(title, sub) {
            ctx.fillStyle = 'rgba(11,16,32,.72)'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
            ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 64px sans-serif'; ctx.fillText('WORTJAGD', W / 2, 190);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 28px sans-serif'; ctx.fillText(title, W / 2, 260);
            ctx.font = '600 17px sans-serif'; ctx.fillStyle = '#cbd5e1'; ctx.fillText(sub || '', W / 2, 300); ctx.fillText(T.how2, W / 2, 328);
        }
        function render() {
            ctx.save();
            if (S.shake > 0) ctx.translate((Math.random() - .5) * 8, (Math.random() - .5) * 8);
            drawBg(); drawSolids(); drawFlag(); world.gates.forEach(drawGate); drawCoins(); drawEnemies();
            const g = gateOf(); world.gates.forEach(gg => { if (gg === g || gg.openT < 1 && gg.kind === 'sentence') drawOrbs(gg); });
            drawPlayer();
            for (const q of S.particles) { ctx.globalAlpha = Math.max(0, q.life * 1.6); ctx.fillStyle = q.col; ctx.fillRect(q.x - S.cam, q.y, 5, 5); } ctx.globalAlpha = 1;
            ctx.restore();
            hud();
            bReset.style.display = (g && g.kind === 'sentence' && g.built.length && !g.open) ? 'flex' : 'none';
            if (S.mode === 'intro') overlay(T.start, T.how);
            else if (S.mode === 'pause') overlay(T.pause, T.how);
        }

        // ---- loop
        let raf = 0, last = performance.now(), dead = false;
        function frame(now) {
            if (dead) return;
            let dt = Math.min(0.033, (now - last) / 1000); last = now;
            if (S.mode === 'play' || S.mode === 'done') { step(dt / 2); step(dt / 2); }
            render(); raf = requestAnimationFrame(frame);
        }

        // ---- input
        function setKey(k, v) { keys[k] = v; }
        const KEYMAP = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'j', w: 'j', W: 'j', ' ': 'j' };
        function kd(e) {
            if (dead) return;
            const k = KEYMAP[e.key];
            if (k) { e.preventDefault(); if (S.mode === 'intro') { begin(); return; } setKey(k, true); }
            else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { togglePause(); }
            else if (e.key === 'r' || e.key === 'R') { doReset(); }
        }
        function ku(e) { const k = KEYMAP[e.key]; if (k) setKey(k, false); }
        function begin() { audio.ensure(); if (S.mode === 'intro' || S.mode === 'pause') S.mode = 'play'; }
        function togglePause() { if (S.mode === 'play') { S.mode = 'pause'; keys.l = keys.r = keys.j = false; } else if (S.mode === 'pause') begin(); }
        function doReset() { const g = gateOf(); if (g && g.kind === 'sentence' && !g.open && !S.pending) { clearSentence(g); audio.bad(); } }
        function hold(b, k) {
            const on = e => { e.preventDefault(); if (S.mode !== 'play') begin(); setKey(k, true); try { b.setPointerCapture(e.pointerId); } catch (_) {} b.style.background = 'rgba(99,102,241,.8)'; };
            const off = e => { e.preventDefault(); setKey(k, false); b.style.background = 'rgba(15,23,42,.62)'; };
            b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
        }
        hold(bL, 'l'); hold(bR, 'r'); hold(bJ, 'j');
        cv.addEventListener('pointerdown', () => { if (S.mode === 'intro' || S.mode === 'pause') begin(); });
        bQuit.onclick = () => { destroy(); opts.onQuit && opts.onQuit(); };
        bMute.onclick = () => { audio.muted = !audio.muted; bMute.textContent = audio.muted ? '🔇' : '🔊'; };
        bPause.onclick = togglePause;
        bReset.onclick = doReset;
        global.addEventListener('keydown', kd); global.addEventListener('keyup', ku); global.addEventListener('resize', fit);
        const blur = () => { keys.l = keys.r = keys.j = false; if (S.mode === 'play') S.mode = 'pause'; };
        global.addEventListener('blur', blur);

        function destroy() {
            if (dead) return; dead = true; cancelAnimationFrame(raf);
            global.removeEventListener('keydown', kd); global.removeEventListener('keyup', ku); global.removeEventListener('resize', fit); global.removeEventListener('blur', blur);
            root.remove();
        }

        fit(); raf = requestAnimationFrame(frame);
        return { destroy, state: S, keys, begin, root, canvas: cv };
    }

    global.Wortjagd = { start, W, H, GROUND };
})(window);
