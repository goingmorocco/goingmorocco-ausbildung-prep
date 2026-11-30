/*
 * Exercise results + grading (teacher). Lists the students' attempts of one exercise, shows each answer next to the
 * right one, and lets the teacher mark the written questions and CONFIRM the final grade.
 * AI only suggests (stored in exercise_attempts.ai_suggestions); a mark only counts after exercise_grade().
 *
 *   window.dispatchEvent(new CustomEvent('open-exercise-results', { detail: { exerciseId, title } }))
 * Fires 'exercise-graded' after a grade is confirmed.
 */
(function () {
  'use strict';

  window.exerciseGrading = function () {
    return {
      open: false, loading: false, err: '', saving: false, aiBusy: false, msg: '',
      exId: null, title: '', questions: [], keys: {}, attempts: [],
      sel: null, scores: {}, feedback: '', filter: 'all',

      safe: function (h) { return window.epSanitize ? window.epSanitize(h) : ''; },

      init: function () {
        var self = this;
        window.addEventListener('open-exercise-results', function (e) { self.show(e.detail); });
        window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && self.open) self.open = false; });
      },

      show: async function (d) {
        this.open = true; this.loading = true; this.err = ''; this.msg = '';
        this.exId = d.exerciseId; this.title = d.title || ''; this.sel = null; this.attempts = []; this.filter = 'all';
        var qr = await sb.from('exercise_questions').select('*').eq('exercise_id', this.exId).order('position');
        if (qr.error) { this.loading = false; this.err = 'تعذّر تحميل الأسئلة: ' + qr.error.message; return; }
        this.questions = qr.data || [];
        var ids = this.questions.map(function (q) { return q.id; });
        var kr = ids.length ? await sb.from('exercise_answer_keys').select('*').in('question_id', ids) : { data: [] };
        this.keys = {}; var self = this;
        (kr.data || []).forEach(function (k) { self.keys[k.question_id] = k; });
        await this.loadAttempts();
        this.loading = false;
        var first = this.attempts.find(function (a) { return a.status === 'submitted'; });
        if (first) this.pick(first);
      },

      loadAttempts: async function () {
        var r = await sb.rpc('exercise_attempts_for_teacher', { p_exercise: this.exId });
        if (r.error) { this.err = 'تعذّر تحميل التسليمات: ' + r.error.message; return; }
        this.attempts = r.data || [];
        if (this.sel) { var id = this.sel.attempt_id; this.sel = this.attempts.find(function (a) { return a.attempt_id === id; }) || null; }
      },

      // ---- list ----
      shown: function () { var f = this.filter; return this.attempts.filter(function (a) { return f === 'all' || (f === 'pending' ? a.status === 'submitted' : a.status === 'graded'); }); },
      pendingCount: function () { return this.attempts.filter(function (a) { return a.status === 'submitted'; }).length; },
      avgPct: function () {
        var g = this.attempts.filter(function (a) { return a.status === 'graded' && Number(a.max_score) > 0; });
        if (!g.length) return null;
        return Math.round(g.reduce(function (s, a) { return s + 100 * Number(a.final_score) / Number(a.max_score); }, 0) / g.length);
      },
      score: function (a) { var s = a.final_score != null ? a.final_score : a.auto_score; return Math.round(Number(s || 0) * 100) / 100; },
      when: function (d) { try { return new Date(d).toLocaleString('ar-MA', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } },

      // ---- one attempt ----
      pick: function (a) {
        this.sel = a; this.msg = ''; this.err = '';
        var ai = a.ai_suggestions || {}, sc = {};
        (a.results || []).forEach(function (r) {
          if (!r.manual) return;
          if (a.status === 'graded') sc[r.id] = r.points;
          else sc[r.id] = (ai[r.id] && ai[r.id].points != null) ? ai[r.id].points : '';
        });
        this.scores = sc; this.feedback = a.teacher_feedback || '';
      },
      q: function (id) { return this.questions.find(function (x) { return x.id === id; }) || null; },
      res: function (id) { return ((this.sel && this.sel.results) || []).find(function (r) { return r.id === id; }) || {}; },
      ans: function (id) { return this.sel && this.sel.answers ? this.sel.answers[id] : undefined; },
      key: function (id) { return (this.keys[id] && this.keys[id].key) || {}; },
      ai: function (id) { return (this.sel && this.sel.ai_suggestions && this.sel.ai_suggestions[id]) || null; },
      manualQs: function () { var s = this; return this.questions.filter(function (q) { return s.res(q.id).manual; }); },

      // per-type read-outs (answer vs correct)
      optState: function (q, i) {
        var a = this.ans(q.id), k = this.key(q.id).correct || [];
        return { chosen: Array.isArray(a) && a.indexOf(i) >= 0, right: k.indexOf(i) >= 0 };
      },
      blankRows: function (q) {
        var a = this.ans(q.id) || [], k = this.key(q.id).answers || [];
        return k.map(function (v, i) { return { n: i + 1, given: a[i] || '', accepted: (v || []).join(' | ') }; });
      },
      matchRows: function (q) {
        var a = this.ans(q.id) || [], k = this.key(q.id).map || [], c = q.config || {};
        return (c.lefts || []).map(function (l, i) {
          return { l: l, given: a[i] >= 0 && c.rights ? c.rights[a[i]] : '—', right: c.rights ? c.rights[k[i]] : '', ok: a[i] === k[i] };
        });
      },
      tfText: function (v) { return v === true ? 'صح' : v === false ? 'خطأ' : '—'; },

      // ---- grading ----
      useAi: function (id) { var s = this.ai(id); if (s && s.points != null) this.scores[id] = s.points; },
      scoreOk: function () {
        var s = this;
        return this.manualQs().every(function (q) { var v = s.scores[q.id]; return v !== '' && v != null && Number(v) >= 0 && Number(v) <= Number(q.points); });
      },
      previewTotal: function () {
        var s = this, t = 0;
        (this.sel.results || []).forEach(function (r) { t += r.manual ? (Number(s.scores[r.id]) || 0) : Number(r.points || 0); });
        return Math.round(t * 100) / 100;
      },
      confirm: async function () {
        if (!this.sel || this.saving) return;
        if (!this.scoreOk()) { this.err = 'أدخل درجة صحيحة لكل سؤال مكتوب (من 0 إلى الدرجة القصوى).'; return; }
        this.saving = true; this.err = ''; this.msg = '';
        var scores = {}; var self = this;
        this.manualQs().forEach(function (q) { scores[q.id] = Number(self.scores[q.id]); });
        var r = await sb.rpc('exercise_grade', { p_attempt: this.sel.attempt_id, p_scores: scores, p_feedback: this.feedback || null });
        this.saving = false;
        if (r.error) { this.err = 'تعذّر حفظ الدرجة: ' + r.error.message; return; }
        this.msg = 'تم اعتماد الدرجة ✓';
        var id = this.sel.attempt_id;
        await this.loadAttempts();
        var a = this.attempts.find(function (x) { return x.attempt_id === id; });
        if (a) this.pick(a);
        this.msg = 'تم اعتماد الدرجة ✓';
        window.dispatchEvent(new CustomEvent('exercise-graded'));
      },

      // ---- AI suggestion (never final) ----
      suggest: async function () {
        if (!this.sel || this.aiBusy) return;
        this.aiBusy = true; this.err = ''; this.msg = '';
        var r = await sb.functions.invoke('exercise-ai-suggest', { body: { attempt_id: this.sel.attempt_id } });
        this.aiBusy = false;
        var body = r.data || {};
        if (r.error || body.success === false) { this.err = (body && body.message) || 'تعذّر الحصول على اقتراح الذكاء الاصطناعي'; return; }
        var id = this.sel.attempt_id;
        await this.loadAttempts();
        var a = this.attempts.find(function (x) { return x.attempt_id === id; });
        if (a) { var keep = Object.assign({}, this.scores), fb = this.feedback; this.sel = a; this.scores = keep; this.feedback = fb; }
        this.msg = 'وصلت اقتراحات الذكاء الاصطناعي — راجعها ثم اعتمد الدرجة بنفسك.';
      }
    };
  };
})();
