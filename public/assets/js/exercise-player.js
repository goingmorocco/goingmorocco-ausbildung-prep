/*
 * Exercise player (student). Opens a full-screen sheet to answer a teacher's exercise, submit it for grading and see the result.
 *
 *   window.dispatchEvent(new CustomEvent('play-exercise',   { detail: { id } }))            start / resume / retake
 *   window.dispatchEvent(new CustomEvent('view-exercise-result', { detail: { attemptId } })) last result
 * Fires 'exercise-player-closed' when closed (the dashboard reloads its carousel).
 *
 * Everything goes through RPCs: answer keys never reach the browser. Needs sb, ep-sanitize.js.
 */
(function () {
  'use strict';

  window.exercisePlayer = function () {
    var timer = null;
    return {
      open: false, loading: false, submitting: false, err: '',
      stage: 'play',            // 'play' | 'result'
      d: null,                  // exercise_start payload
      exId: null, qi: 0, answers: {}, left: null, res: null, confirmSubmit: false, confirmExit: false,

      get q() { return this.d && this.d.questions ? (this.d.questions[this.qi] || null) : null; },
      safe: function (h) { return window.epSanitize ? window.epSanitize(h) : ''; },

      init: function () {
        var self = this;
        window.addEventListener('play-exercise', function (e) { self.play(e.detail.id); });
        window.addEventListener('view-exercise-result', function (e) { self.exId = e.detail.exerciseId || null; self.view(e.detail.attemptId); });
      },

      // Leaving an unfinished exercise asks first (in-page dialog: native confirm() is blocked in some in-app browsers).
      close: function () {
        if (this.stage === 'play' && this.d && !this.res) { this.confirmExit = true; return; }
        this.forceClose();
      },
      forceClose: function () {
        this.confirmExit = false; this.confirmSubmit = false;
        this.stopTimer(); this.open = false;
        try { window.dispatchEvent(new CustomEvent('exercise-player-closed')); } catch (e) { /* never block closing */ }
      },

      // ---- start / resume ----
      play: async function (id) {
        this.exId = id;
        this.open = true; this.loading = true; this.err = ''; this.stage = 'play'; this.res = null; this.d = null;
        this.qi = 0; this.confirmSubmit = false; this.confirmExit = false;
        var r = await sb.rpc('exercise_start', { p_exercise: id });
        this.loading = false;
        if (r.error) { this.err = 'تعذّر فتح التمرين: ' + (r.error.message || ''); return; }
        this.d = r.data;
        this.answers = this.restore(r.data) || this.blankAnswers(r.data.questions);
        this.startTimer();
      },

      view: async function (attemptId) {
        this.open = true; this.loading = true; this.err = ''; this.stage = 'result'; this.d = null; this.res = null;
        var r = await sb.rpc('exercise_attempt_result', { p_attempt: attemptId });
        this.loading = false;
        if (r.error || !r.data) { this.err = 'تعذّر تحميل النتيجة' + (r.error ? ': ' + r.error.message : ''); return; }
        this.res = r.data;
      },

      blankAnswers: function (qs) {
        var a = {};
        (qs || []).forEach(function (q) {
          var c = q.config || {};
          if (q.type === 'mcq') a[q.id] = [];
          else if (q.type === 'truefalse') a[q.id] = null;
          else if (q.type === 'blank') a[q.id] = Array.from({ length: c.blanks || 0 }, function () { return ''; });
          else if (q.type === 'matching') a[q.id] = Array.from({ length: (c.lefts || []).length }, function () { return -1; });
          else a[q.id] = '';
        });
        return a;
      },

      // ---- local draft (so a refresh or lost connection doesn't lose work) ----
      key: function () { return this.d ? 'ep_ex_' + this.d.attempt_id : null; },
      persist: function () { try { var k = this.key(); if (k) localStorage.setItem(k, JSON.stringify(this.answers)); } catch (e) { /* private mode */ } },
      restore: function (d) {
        try {
          var raw = localStorage.getItem('ep_ex_' + d.attempt_id);
          if (!raw) return null;
          var saved = JSON.parse(raw), base = this.blankAnswers(d.questions);
          Object.keys(base).forEach(function (k) { if (saved[k] !== undefined) base[k] = saved[k]; });
          return base;
        } catch (e) { return null; }
      },

      // ---- timer ----
      startTimer: function () {
        var self = this; this.stopTimer(); this.left = null;
        var lim = this.d && this.d.time_limit_minutes;
        if (!lim) return;
        var end = new Date(this.d.started_at).getTime() + lim * 60000;
        var tick = function () {
          self.left = Math.max(0, Math.round((end - Date.now()) / 1000));
          if (self.left <= 0) { self.stopTimer(); self.submit(true); }
        };
        tick(); timer = setInterval(tick, 1000);
      },
      stopTimer: function () { if (timer) { clearInterval(timer); timer = null; } },
      clock: function () { if (this.left == null) return ''; var m = Math.floor(this.left / 60), s = this.left % 60; return m + ':' + (s < 10 ? '0' : '') + s; },

      // ---- answering ----
      toggleOpt: function (i) {
        var q = this.q, a = this.answers[q.id] || [];
        if ((q.config || {}).multiple) { a = a.includes(i) ? a.filter(function (x) { return x !== i; }) : a.concat([i]); }
        else a = [i];
        this.answers[q.id] = a; this.persist();
      },
      isOpt: function (i) { return (this.answers[this.q.id] || []).includes(i); },
      setTF: function (v) { this.answers[this.q.id] = v; this.persist(); },
      setBlank: function (i, v) { var a = this.answers[this.q.id].slice(); a[i] = v; this.answers[this.q.id] = a; this.persist(); },
      setMatch: function (i, v) { var a = this.answers[this.q.id].slice(); a[i] = Number(v); this.answers[this.q.id] = a; this.persist(); },
      setText: function (v) { this.answers[this.q.id] = v; this.persist(); },

      answered: function (q) {
        var a = this.answers[q.id];
        if (q.type === 'mcq') return a && a.length > 0;
        if (q.type === 'truefalse') return a === true || a === false;
        if (q.type === 'blank') return a && a.some(function (x) { return String(x).trim(); });
        if (q.type === 'matching') return a && a.some(function (x) { return x >= 0; });
        return !!String(a || '').trim();
      },
      unansweredCount: function () { var s = this; return (this.d ? this.d.questions : []).filter(function (q) { return !s.answered(q); }).length; },
      go: function (i) { if (this.d && i >= 0 && i < this.d.questions.length) { this.qi = i; this.confirmSubmit = false; } },

      // ---- submit ----
      askSubmit: function () { this.confirmSubmit = true; },
      submit: async function (auto) {
        if (this.submitting || !this.d) return;
        this.submitting = true; this.err = '';
        var r;
        try { r = await sb.rpc('exercise_submit', { p_attempt: this.d.attempt_id, p_answers: this.answers }); }
        catch (e) { r = { error: { message: String((e && e.message) || e) } }; }
        // If the answer did reach the server but the reply was lost, recover the stored result instead of showing a failure.
        if (r.error && !/time_expired/.test(r.error.message || '')) {
          try {
            var chk = await sb.rpc('exercise_attempt_result', { p_attempt: this.d.attempt_id });
            if (!chk.error && chk.data && chk.data.status && chk.data.status !== 'in_progress') r = { data: chk.data, error: null };
          } catch (e) { /* keep the original error */ }
        }
        this.submitting = false;
        if (r.error) {
          var m = r.error.message || '';
          this.err = /time_expired/.test(m) ? 'انتهى الوقت قبل التسليم.' : /already_submitted/.test(m) ? 'تم تسليم هذا التمرين من قبل.' : 'تعذّر التسليم: ' + m + ' — إجاباتك محفوظة، حاول مجددًا.';
          this.confirmSubmit = false; return;
        }
        this.stopTimer();
        try { localStorage.removeItem(this.key()); } catch (e) { /* ignore */ }
        this.res = Object.assign({}, r.data, { title: this.d.title, auto_submitted: !!auto });
        this.stage = 'result'; this.confirmSubmit = false; this.confirmExit = false;
      },

      // ---- result helpers ----
      shownScore: function () { if (!this.res) return 0; var s = this.res.final_score != null ? this.res.final_score : this.res.auto_score; return Math.round(Number(s || 0) * 100) / 100; },
      pending: function () { return this.res && (this.res.status === 'submitted'); },
      pct: function () { if (!this.res || !Number(this.res.max_score)) return 0; return Math.round(100 * this.shownScore() / Number(this.res.max_score)); },
      qOf: function (id) { return this.d ? (this.d.questions || []).find(function (q) { return q.id === id; }) : null; },
      qText: function (id, i) {
        var q = this.qOf(id);
        if (!q) return 'السؤال ' + (i + 1);
        var d = document.createElement('div'); d.innerHTML = this.safe(q.prompt_html); var t = (d.textContent || '').replace(/\s+/g, ' ').trim();
        return (i + 1) + '. ' + (t.slice(0, 80) || 'سؤال');
      },
      retake: function () { if (this.exId) this.play(this.exId); }
    };
  };
})();
