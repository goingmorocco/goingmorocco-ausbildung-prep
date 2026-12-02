/*
 * Writing review queue (teacher). Lists the Schreiben submissions of the teacher's own students (AI already graded them),
 * lets the teacher read the text, adjust the scores and add feedback, then CONFIRM. The student is notified and sees the
 * teacher's grade instead of the AI's.
 *
 *   window.dispatchEvent(new CustomEvent('open-writing-queue'))
 * Fires 'writing-reviewed' after a review is saved (the home panel refreshes its counter).
 */
(function () {
  'use strict';

  window.writingReview = function () {
    return {
      open: false, loading: false, err: '', msg: '', saving: false,
      list: [], filter: 'pending', sel: null, cur: null,
      scores: { task: 0, range: 0, grammar: 0, overall: '' }, feedback: '', showPrompt: false,

      init: function () {
        var self = this;
        window.addEventListener('open-writing-queue', function () { self.show(); });
        window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && self.open) self.open = false; });
      },

      show: async function () { this.open = true; this.sel = null; this.cur = null; this.msg = ''; await this.load(); },

      load: async function () {
        this.loading = true; this.err = '';
        var r = await sb.rpc('writing_review_queue', { p_filter: this.filter });
        this.loading = false;
        if (r.error) { this.err = 'تعذّر تحميل الكتابات: ' + (r.error.message || ''); this.list = []; return; }
        this.list = r.data || [];
      },

      setFilter: async function (f) { this.filter = f; await this.load(); },

      pick: async function (row) {
        this.sel = row; this.cur = null; this.err = ''; this.msg = ''; this.showPrompt = false;
        var r = await sb.rpc('writing_review_get', { p_id: row.id });
        if (r.error) { this.err = 'تعذّر فتح الكتابة: ' + (r.error.message || ''); return; }
        var d = r.data, t = d.teacher || {}, a = d.ai || {};
        this.cur = d;
        this.scores = {
          task: t.reviewed_at ? t.task : (a.task != null ? a.task : 0),
          range: t.reviewed_at ? t.range : (a.range != null ? a.range : 0),
          grammar: t.reviewed_at ? t.grammar : (a.grammar != null ? a.grammar : 0),
          overall: t.reviewed_at && t.overall != null ? t.overall : ''
        };
        this.feedback = t.reviewed_at ? (t.feedback || '') : '';
      },

      clamp: function (k) { var v = parseInt(this.scores[k], 10); this.scores[k] = isNaN(v) ? 0 : Math.max(0, Math.min(100, v)); },
      average: function () { return Math.round((Number(this.scores.task) + Number(this.scores.range) + Number(this.scores.grammar)) / 3); },
      finalScore: function () { return this.scores.overall === '' || this.scores.overall == null ? this.average() : Math.max(0, Math.min(100, parseInt(this.scores.overall, 10) || 0)); },
      useAi: function () { if (this.cur && this.cur.ai && this.cur.ai.feedback) this.feedback = this.cur.ai.feedback; },
      pendingCount: function () { return this.list.filter(function (x) { return !x.reviewed_at; }).length; },

      when: function (iso) { return iso ? new Date(iso).toLocaleDateString('ar-MA-u-nu-latn', { day: 'numeric', month: 'short' }) + ' ' + new Date(iso).toLocaleTimeString('fr-MA', { hour: '2-digit', minute: '2-digit' }) : ''; },
      flag: function (t) { return { de: '🇩🇪', en: '🇬🇧', fr: '🇫🇷', es: '🇪🇸' }[t] || ''; },

      save: async function () {
        if (this.saving || !this.cur) return;
        this.saving = true; this.err = ''; this.msg = '';
        ['task', 'range', 'grammar'].forEach(this.clamp.bind(this));
        var payload = { task: this.scores.task, range: this.scores.range, grammar: this.scores.grammar };
        if (this.scores.overall !== '' && this.scores.overall != null) payload.overall = this.finalScore();
        var r = await sb.rpc('writing_review_save', { p_id: this.cur.id, p_scores: payload, p_feedback: this.feedback || null });
        this.saving = false;
        if (r.error) { this.err = 'تعذّر الحفظ: ' + (r.error.message || ''); return; }
        this.msg = 'تم اعتماد الدرجة (' + r.data.overall + ' / 100) وإشعار الطالب.';
        window.dispatchEvent(new CustomEvent('writing-reviewed'));
        var id = this.cur.id; this.sel = null; this.cur = null;
        await this.load();
        if (this.filter === 'pending') { var nxt = this.list[0]; if (nxt && nxt.id !== id) this.pick(nxt); }
      }
    };
  };
})();
