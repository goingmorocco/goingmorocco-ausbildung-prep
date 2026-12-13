// Yahya Runs -- server side of the open-play endless English runner.
//
// Everything that matters is decided HERE, never in the browser:
//   * questions are generated server-side from game_words / game_sentences,
//     and the correct option index never leaves the server;
//   * time taken is measured server-side (served_at vs answer arrival);
//   * the score, lives, streak and difficulty live in yahya_runs.state.
// A client can therefore only answer; it cannot submit a score.
//
// Actions (POST JSON { action, ... }):
//   register { name, phone }            -> { token, player }
//   me       { token }                  -> { player, week, rank, best }
//   start    { token }                  -> { run, question }
//   answer   { token, run_id, seq, choice } -> result + next question
//   fifty    { token, run_id, seq }     -> { remove: [i, j] }
//   board    { token?, week? }          -> { week, rows, me }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const fail = (error: string, status = 400) => json({ error }, status);

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

// ---------------------------------------------------------------- helpers
const rnd = (n: number) => Math.floor(Math.random() * n);
const shuffle = <T>(a: T[]): T[] => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const normAr = (s: string) => (s || '').replace(/[\u064B-\u065F\u0670]/g, '').replace(/\s+/g, ' ').trim();

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function newToken() {
  const a = crypto.getRandomValues(new Uint8Array(24));
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function normPhone(raw: string): string | null {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (/^0[5-7]\d{8}$/.test(d)) d = '+212' + d.slice(1);
  else if (/^[5-7]\d{8}$/.test(d)) d = '+212' + d;
  return /^\+?\d{9,15}$/.test(d) ? d : null;
}
function cleanName(raw: string) {
  return String(raw || '').replace(/[<>\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

// ------------------------------------------------------------ content pool
const LV: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5 };
interface W { id: string; word: string; kind: string; ar: string; diff: number; level: number; plain: boolean }
interface S { id: string; tokens: string[]; ar: string; diff: number; level: number }
let cache: { t: number; words: W[]; sents: S[]; wordSet: Set<string> } | null = null;

async function pool() {
  if (cache && Date.now() - cache.t < 10 * 60 * 1000) return cache;
  const [w, s] = await Promise.all([
    db.from('game_words').select('id,word,level,kind,gloss_ar').eq('track', 'en').eq('is_active', true).limit(5000),
    db.from('game_sentences').select('id,words,level,gloss_ar').eq('track', 'en').eq('is_active', true).limit(5000),
  ]);
  const words: W[] = (w.data || [])
    .filter((r: any) => LV[r.level] && r.word && normAr(r.gloss_ar))
    .map((r: any) => ({
      id: 'w:' + r.id, word: String(r.word).trim(), kind: r.kind || '', ar: normAr(r.gloss_ar),
      level: LV[r.level], diff: LV[r.level] + clamp((String(r.word).length - 4) / 10, 0, 0.9),
      plain: /^[A-Za-z]{4,}$/.test(String(r.word).trim()),
    }));
  const sents: S[] = (s.data || [])
    .filter((r: any) => LV[r.level] && Array.isArray(r.words) && r.words.length >= 4)
    .map((r: any) => ({
      id: 's:' + r.id, tokens: r.words.map(String), ar: normAr(r.gloss_ar || ''),
      level: LV[r.level], diff: LV[r.level] + clamp((r.words.length - 5) / 12, 0, 0.9),
    }));
  cache = { t: Date.now(), words, sents, wordSet: new Set(words.map((x) => x.word.toLowerCase())) };
  return cache;
}

function pickNear<T extends { id: string; diff: number }>(items: T[], tgt: number, recent: Set<string>): T | null {
  let width = 0.6, c: T[] = [];
  while (c.length < 6 && width < 6) { c = items.filter((x) => Math.abs(x.diff - tgt) <= width && !recent.has(x.id)); width += 0.4; }
  if (!c.length) c = items.filter((x) => !recent.has(x.id));
  if (!c.length) c = items;
  if (!c.length) return null;
  const wts = c.map((x) => 1 / (1 + 3 * Math.abs(x.diff - tgt)));
  let r = Math.random() * wts.reduce((a, b) => a + b, 0);
  for (let i = 0; i < c.length; i++) { r -= wts[i]; if (r <= 0) return c[i]; }
  return c[c.length - 1];
}

// --------------------------------------------------------- game constants
const stageOf = (n: number) => Math.min(6, 1 + Math.floor(n / 10));
const targetDiff = (n: number) => Math.min(1 + n * 0.1, 5.7);
const BASE_PTS = [10, 15, 20, 30, 40, 50];
const TYPE_MULT: Record<string, number> = { meaning: 1, reverse: 1.1, listen: 1.1, spelling: 1.2, gap: 1.3, order: 1.4 };
const BASE_SEC = [12, 11, 10, 9, 8, 7];
const EXTRA_SEC: Record<string, number> = { meaning: 0, reverse: 0, listen: 2, spelling: 2, gap: 4, order: 6 };
const TYPE_W: Record<number, Record<string, number>> = {
  1: { meaning: 35, reverse: 25, listen: 25, spelling: 15 },
  2: { meaning: 25, reverse: 20, listen: 20, spelling: 20, gap: 10, order: 5 },
  3: { meaning: 15, reverse: 15, listen: 15, spelling: 20, gap: 20, order: 15 },
  4: { meaning: 12, reverse: 12, listen: 14, spelling: 22, gap: 22, order: 18 },
  5: { meaning: 10, reverse: 10, listen: 12, spelling: 23, gap: 23, order: 22 },
  6: { meaning: 8, reverse: 8, listen: 10, spelling: 24, gap: 25, order: 25 },
};
const STOP = new Set('the and with that this have from they will would there their were been what when where which your about into than then them these those some more very much many such only also just like over after before because could should'.split(' '));
const LOWERABLE = new Set('he she they we it the my our his her their this that these those there you your a an what where when how why who if do does did is are was were can could will would should please let have has had'.split(' '));

// ------------------------------------------------------ question builders
interface Q { seq: number; type: string; correct: number; opts: string[]; limit: number; base: number; fifty: boolean; servedAt: number; itemId: string }
interface Pub { seq: number; type: string; prompt: string; hint?: string; speak?: string; opts: string[]; limit_ms: number }

function distractWords(all: W[], w: W, count: number, by: 'ar' | 'word', prefer?: (x: W) => number): W[] {
  const key = (x: W) => (by === 'ar' ? x.ar : x.word.toLowerCase());
  const used = new Set([normAr(w.ar), w.word.toLowerCase()]);
  let c = all.filter((x) => x.id !== w.id && Math.abs(x.diff - w.diff) <= 1.2 && !used.has(x.ar) && x.word.toLowerCase() !== w.word.toLowerCase());
  if (c.length < count + 3) c = all.filter((x) => x.id !== w.id && !used.has(x.ar) && x.word.toLowerCase() !== w.word.toLowerCase());
  const scored = shuffle(c).map((x) => ({ x, s: (prefer ? prefer(x) : x.kind === w.kind ? 0 : 1) + Math.random() * 0.6 }));
  scored.sort((a, b) => a.s - b.s);
  const out: W[] = []; const seen = new Set<string>();
  for (const { x } of scored) { const k = key(x); if (!seen.has(k)) { seen.add(k); out.push(x); } if (out.length === count) break; }
  return out;
}

function misspell(w: string, real: Set<string>): string[] {
  const lw = w.toLowerCase(), out = new Set<string>(), V = 'aeiou';
  for (let t = 0; t < 60 && out.size < 8; t++) {
    let c = lw; const k = rnd(5);
    if (k === 0) { const i = 1 + rnd(lw.length - 2); if (c[i] !== c[i + 1]) c = c.slice(0, i) + c[i + 1] + c[i] + c.slice(i + 2); }
    else if (k === 1) { const i = 1 + rnd(lw.length - 1); if (!V.includes(c[i]) && c[i] !== c[i - 1]) c = c.slice(0, i) + c[i] + c.slice(i); }
    else if (k === 2) { const i = 1 + rnd(lw.length - 1); c = c.slice(0, i) + c.slice(i + 1); }
    else if (k === 3) { const idx = [...c].map((ch, i) => (V.includes(ch) && i > 0 ? i : -1)).filter((i) => i >= 0); if (idx.length) { const i = idx[rnd(idx.length)]; const o = V.replace(c[i], ''); c = c.slice(0, i) + o[rnd(o.length)] + c.slice(i + 1); } }
    else { const m = lw.match(/(.)\1/); if (m) c = lw.replace(m[0], m[1]); else if (lw.includes('ie')) c = lw.replace('ie', 'ei'); else if (lw.includes('ei')) c = lw.replace('ei', 'ie'); }
    if (c !== lw && /^[a-z]+$/.test(c) && !real.has(c)) out.add(c);
  }
  const cap = (s: string) => (w[0] !== w[0].toLowerCase() ? s[0].toUpperCase() + s.slice(1) : s);
  return [...out].map(cap);
}

function arrangements(tokens: string[]): string[] {
  const n = tokens.length, correct = tokens.join(' '), out = new Set<string>();
  const first = tokens[0];
  const mk = (arr: string[]) => {
    const a = arr.slice();
    a.forEach((t, i) => { if (i > 0 && t === first && LOWERABLE.has(t.toLowerCase())) a[i] = t.toLowerCase(); });
    if (a[0] !== first) a[0] = a[0][0].toUpperCase() + a[0].slice(1);
    return a.join(' ');
  };
  const conj = tokens.map((t) => /^(and|or|but)$/i.test(t));
  const touchesConj = (lo: number, hi: number) => conj.slice(Math.max(0, lo - 1), hi + 2).some(Boolean);
  for (let t = 0; t < 60 && out.size < 6; t++) {
    const a = tokens.slice(), k = rnd(4);
    if (k === 0) { a.push(a.shift()!); }
    else if (k === 1 && n >= 5) { const i = rnd(n - 3), j = i + 3 + rnd(n - i - 3); if (touchesConj(i, j)) continue; [a[i], a[j]] = [a[j], a[i]]; }
    else if (k === 2) { if (rnd(2)) { const i = 1 + rnd(n - 2); a.push(a.splice(i, 1)[0]); } else { const l = a.pop()!; a.splice(1, 0, l); } }
    else if (n >= 5) { const i = rnd(n - 2); if (touchesConj(i, i + 2)) continue; const seg = a.slice(i, i + 3).reverse(); a.splice(i, 3, ...seg); }
    const s = mk(a);
    if (s !== correct) out.add(s);
  }
  return shuffle([...out]).slice(0, 3);
}

function placeCorrect(correct: string, wrong: string[]): { opts: string[]; idx: number } {
  const opts = shuffle([correct, ...wrong]);
  return { opts, idx: opts.indexOf(correct) };
}

async function buildQuestion(n: number, recent: string[], lastTypes: string[], seq: number): Promise<{ q: Q; pub: Pub }> {
  const P = await pool();
  const stage = stageOf(n), tgt = targetDiff(n), rc = new Set(recent);
  const weights = TYPE_W[stage];
  for (let attempt = 0; attempt < 12; attempt++) {
    let type = '';
    { const keys = Object.keys(weights); let r = Math.random() * keys.reduce((a, k) => a + weights[k], 0);
      for (const k of keys) { r -= weights[k]; if (r <= 0) { type = k; break; } } if (!type) type = keys[0]; }
    if (lastTypes.length >= 2 && lastTypes[0] === type && lastTypes[1] === type && attempt < 8) continue;

    let lim = BASE_SEC[stage - 1] + (EXTRA_SEC[type] || 0);
    if (n > 50) lim = Math.max(5, lim - (n - 50) * 0.05);
    const base = Math.round(BASE_PTS[stage - 1] * (TYPE_MULT[type] || 1));
    const mkQ = (p: { prompt: string; hint?: string; speak?: string; opts?: any }, opts: string[], idx: number, itemId: string) => ({
      q: { seq, type, correct: idx, opts, limit: Math.round(lim * 1000), base, fifty: false, servedAt: Date.now(), itemId } as Q,
      pub: { ...p, seq, type, opts, limit_ms: Math.round(lim * 1000) } as Pub,
    });

    if (type === 'gap' || type === 'order') {
      const s = pickNear(P.sents.filter((x) => x.ar), tgt, rc);
      if (!s) continue;
      if (type === 'order') {
        if (s.tokens.length < 5) continue;
        const wrong = arrangements(s.tokens);
        if (wrong.length < 3) continue;
        const { opts, idx } = placeCorrect(s.tokens.join(' '), wrong);
        return mkQ({ prompt: 'Which sentence has the correct word order?', hint: s.ar, opts: [] as any }, opts, idx, s.id);
      }
      const cand: number[] = [];
      s.tokens.forEach((t, i) => {
        const core = t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
        if (core.length >= 4 && /^[A-Za-z']+$/.test(core) && !STOP.has(core.toLowerCase()) && (i === 0 || core === core.toLowerCase())) cand.push(i);
      });
      if (!cand.length) continue;
      const bi = cand[rnd(cand.length)];
      const m = s.tokens[bi].match(/^([^A-Za-z']*)(.*?)([^A-Za-z']*)$/)!;
      const core = m[2], lcore = core.toLowerCase();
      const suffix = (x: string) => (x.endsWith('ing') ? 'ing' : x.endsWith('ed') ? 'ed' : x.endsWith('ly') ? 'ly' : x.endsWith('s') ? 's' : '');
      const sameSent = new Set(s.tokens.map((t) => t.toLowerCase().replace(/[^a-z']/g, '')));
      const bag: { t: string; sc: number }[] = []; const seenT = new Set<string>();
      for (const o of P.sents) {
        if (o.id === s.id || Math.abs(o.diff - s.diff) > 1.5) continue;
        for (const t of o.tokens) {
          const c = t.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
          const lc = c.toLowerCase();
          if (c.length < 4 || c !== lc || STOP.has(lc) || sameSent.has(lc) || lc === lcore || seenT.has(lc) || !/^[a-z']+$/.test(lc)) continue;
          seenT.add(lc);
          bag.push({ t: lc, sc: (suffix(lc) === suffix(lcore) ? 0 : 2) + Math.abs(lc.length - lcore.length) * 0.3 + Math.random() });
        }
      }
      bag.sort((a, b) => a.sc - b.sc);
      const wrong = bag.slice(0, 3).map((x) => x.t);
      if (wrong.length < 3) continue;
      const capIt = bi === 0 ? (x: string) => x[0].toUpperCase() + x.slice(1) : (x: string) => x;
      const { opts, idx } = placeCorrect(core, wrong.map(capIt));
      const text = s.tokens.map((t, i) => (i === bi ? m[1] + '_____' + m[3] : t)).join(' ');
      return mkQ({ prompt: text, hint: s.ar, opts: [] as any }, opts, idx, s.id);
    }

    // word based types
    const pool0 = type === 'spelling' ? P.words.filter((x) => x.plain) : P.words;
    const w = pickNear(pool0, tgt, rc);
    if (!w) continue;
    if (type === 'meaning') {
      const wr = distractWords(P.words, w, 3, 'ar');
      if (wr.length < 3) continue;
      const { opts, idx } = placeCorrect(w.ar, wr.map((x) => x.ar));
      return mkQ({ prompt: w.word, hint: 'What does it mean?', opts: [] as any }, opts, idx, w.id);
    }
    if (type === 'reverse') {
      const wr = distractWords(P.words, w, 3, 'word');
      if (wr.length < 3) continue;
      const { opts, idx } = placeCorrect(w.word, wr.map((x) => x.word));
      return mkQ({ prompt: w.ar, hint: 'Choose the English word', opts: [] as any }, opts, idx, w.id);
    }
    if (type === 'listen') {
      const wr = distractWords(P.words, w, 3, 'word', (x) => (x.word[0].toLowerCase() === w.word[0].toLowerCase() ? 0 : 1) + Math.abs(x.word.length - w.word.length) * 0.25);
      if (wr.length < 3) continue;
      const { opts, idx } = placeCorrect(w.word, wr.map((x) => x.word));
      return mkQ({ prompt: 'Listen and choose the word you hear', speak: w.word, opts: [] as any }, opts, idx, w.id);
    }
    if (type === 'spelling') {
      const wrong = shuffle(misspell(w.word, P.wordSet)).slice(0, 3);
      if (wrong.length < 3) continue;
      const { opts, idx } = placeCorrect(w.word, wrong);
      return mkQ({ prompt: 'Which spelling is correct?', hint: w.ar, opts: [] as any }, opts, idx, w.id);
    }
  }
  throw new Error('could not build a question');
}

// ------------------------------------------------------------- player / run
async function playerFromToken(token: string) {
  if (!token || typeof token !== 'string' || token.length < 20) return null;
  const { data } = await db.from('yahya_players').select('id,name').eq('token_hash', await sha256(token)).maybeSingle();
  return data as { id: string; name: string } | null;
}
async function currentWeek(): Promise<string> {
  const { data } = await db.rpc('yahya_week_start');
  return String(data);
}
async function boardRows(week: string, limit: number, playerId: string | null) {
  const { data, error } = await db.rpc('yahya_board', { p_week: week, p_limit: limit, p_player: playerId });
  if (error) throw error;
  return (data || []) as any[];
}
const publicRow = (r: any) => ({ rank: Number(r.rank), name: r.display_name, score: r.score, correct: r.correct, best_streak: r.best_streak, stage: r.stage, me: !!r.is_me });

// ---------------------------------------------------------------- handlers
async function register(b: any) {
  const name = cleanName(b.name), phone = normPhone(b.phone);
  if (name.length < 2) return fail('bad_name');
  if (!phone) return fail('bad_phone');
  const token = newToken(), hash = await sha256(token);
  const { data: ex } = await db.from('yahya_players').select('id').eq('phone', phone).maybeSingle();
  if (ex) {
    const { error } = await db.from('yahya_players').update({ name, token_hash: hash, last_seen: new Date().toISOString() }).eq('id', ex.id);
    if (error) throw error;
    return json({ token, player: { name } });
  }
  const { error } = await db.from('yahya_players').insert({ name, phone, token_hash: hash });
  if (error) throw error;
  return json({ token, player: { name } });
}

async function me(b: any) {
  const p = await playerFromToken(b.token);
  if (!p) return fail('bad_token', 401);
  const week = await currentWeek();
  const rows = await boardRows(week, 0, p.id);
  const mine = rows.find((r) => r.is_me);
  return json({ player: { name: p.name }, week, rank: mine ? Number(mine.rank) : null, best: mine ? mine.score : 0 });
}

async function start(b: any) {
  const p = await playerFromToken(b.token);
  if (!p) return fail('bad_token', 401);
  await db.from('yahya_runs').update({ status: 'finished' }).eq('player_id', p.id).eq('status', 'active');
  const week = await currentWeek();
  const { q, pub } = await buildQuestion(0, [], [], 1);
  const state = { n: 0, lives: 3, streak: 0, fiftyUsed: false, recent: [q.itemId], lastTypes: [q.type], seq: 1, q };
  const { data, error } = await db.from('yahya_runs').insert({ player_id: p.id, week_start: week, state }).select('id').single();
  if (error) throw error;
  return json({ run: { id: data.id, score: 0, lives: 3, stage: 1, streak: 0, fifty_available: true }, question: pub });
}

async function answer(b: any) {
  const p = await playerFromToken(b.token);
  if (!p) return fail('bad_token', 401);
  const { data: run } = await db.from('yahya_runs').select('*').eq('id', b.run_id).eq('player_id', p.id).maybeSingle();
  if (!run || run.status !== 'active') return fail('run_over', 409);
  const st = run.state, q: Q | null = st.q;
  if (!q || q.seq !== Number(b.seq)) return fail('stale_question', 409);
  const elapsed = Date.now() - q.servedAt;
  const choice = Number.isInteger(b.choice) ? b.choice : -1;
  const timedOut = choice < 0 || elapsed > q.limit + 1500;
  const correct = !timedOut && choice === q.correct;
  const stageOld = stageOf(st.n);
  let points = 0, bonusLife = false, stageUp = false;
  if (correct) {
    const frac = clamp(1 - elapsed / q.limit, 0, 1);
    const mult = 1 + 0.1 * Math.min(st.streak, 10);
    points = Math.round(q.base * (1 + 0.5 * frac) * mult * (q.fifty ? 0.5 : 1));
    st.n += 1; st.streak += 1;
    if (stageOf(st.n) > stageOld) { stageUp = true; if (st.lives < 5) { st.lives += 1; bonusLife = true; } }
  } else { st.lives -= 1; st.streak = 0; }
  const finished = st.lives <= 0;
  let pub: Pub | null = null;
  if (!finished) {
    st.seq += 1;
    const nx = await buildQuestion(st.n, st.recent, st.lastTypes, st.seq);
    st.recent = [...st.recent, nx.q.itemId].slice(-30);
    st.lastTypes = [nx.q.type, ...(st.lastTypes || [])].slice(0, 2);
    nx.q.servedAt = Date.now() + 1000; // the page shows the jump/stumble animation for ~1s before the next question appears
    st.q = nx.q; pub = nx.pub;
  } else st.q = null;
  const now = new Date().toISOString();
  const upd: any = {
    score: run.score + points, answered: run.answered + 1, correct: run.correct + (correct ? 1 : 0),
    best_streak: Math.max(run.best_streak, st.streak), stage: stageOf(st.n), status: finished ? 'finished' : 'active',
    state: st, updated_at: now,
  };
  if (points > 0) upd.score_at = now;
  const { data: saved, error } = await db.from('yahya_runs').update(upd).eq('id', run.id).eq('answered', run.answered).select('id');
  if (error) throw error;
  if (!saved || !saved.length) return fail('busy', 409);
  const out: any = {
    correct, timed_out: timedOut, correct_index: q.correct, points, score: upd.score, lives: st.lives, streak: st.streak,
    stage: upd.stage, stage_up: stageUp, bonus_life: bonusLife, finished, question: pub,
  };
  if (finished) {
    const rows = await boardRows(run.week_start, 1, p.id);
    const mine = rows.find((r) => r.is_me);
    out.summary = { score: upd.score, correct: upd.correct, answered: upd.answered, best_streak: upd.best_streak, stage: upd.stage,
      week_rank: mine ? Number(mine.rank) : null, week_best: mine ? mine.score : upd.score, new_best: mine ? mine.score === upd.score : true };
  }
  return json(out);
}

async function fifty(b: any) {
  const p = await playerFromToken(b.token);
  if (!p) return fail('bad_token', 401);
  const { data: run } = await db.from('yahya_runs').select('*').eq('id', b.run_id).eq('player_id', p.id).maybeSingle();
  if (!run || run.status !== 'active') return fail('run_over', 409);
  const st = run.state, q: Q | null = st.q;
  if (!q || q.seq !== Number(b.seq) || st.fiftyUsed || q.fifty) return fail('not_available', 409);
  const wrong = shuffle(q.opts.map((_, i) => i).filter((i) => i !== q.correct)).slice(0, 2);
  q.fifty = true; st.fiftyUsed = true; st.q = q;
  const { error } = await db.from('yahya_runs').update({ state: st }).eq('id', run.id);
  if (error) throw error;
  return json({ remove: wrong });
}

async function board(b: any) {
  const p = b.token ? await playerFromToken(b.token) : null;
  const cur = await currentWeek();
  const week = /^\d{4}-\d{2}-\d{2}$/.test(String(b.week || '')) ? String(b.week) : cur;
  const rows = (await boardRows(week, 20, p ? p.id : null)).map(publicRow);
  return json({ week, current_week: cur, rows, me: rows.find((r) => r.me) || null });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method', 405);
  try {
    const b = await req.json();
    switch (b.action) {
      case 'register': return await register(b);
      case 'me': return await me(b);
      case 'start': return await start(b);
      case 'answer': return await answer(b);
      case 'fifty': return await fifty(b);
      case 'board': return await board(b);
      default: return fail('unknown_action');
    }
  } catch (e) {
    console.error('yahya-run error', e);
    return fail('server_error', 500);
  }
});
