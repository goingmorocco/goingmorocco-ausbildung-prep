/*
 * Gradebook (teacher): one table per group — exercises, tests, writing, homework, attendance — with CSV export.
 *   window.dispatchEvent(new CustomEvent('open-gradebook', { detail: { groupId } }))
 */
(function () {
  'use strict';

  window.gradebook = function () {
    return {
      open: false, loading: false, err: '', gb: null, sortBy: 'name',

      init: function () {
        var self = this;
        window.addEventListener('open-gradebook', function (e) { self.show(e.detail && e.detail.groupId); });
        window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && self.open) self.open = false; });
      },

      show: async function (groupId) {
        if (!groupId) return;
        this.open = true; this.loading = true; this.err = ''; this.gb = null; this.sortBy = 'name';
        var r = await sb.rpc('gradebook', { p_group: groupId });
        this.loading = false;
        if (r.error) { this.err = 'تعذّر تحميل دفتر الدرجات: ' + (r.error.message || ''); return; }
        this.gb = r.data;
      },

      pct: function (s, m) { return (s == null || !m) ? null : Math.round(Number(s) / Number(m) * 100); },
      cell: function (st, exId) { return (st.ex || {})[exId] || null; },
      exAvg: function (st) {
        var self = this, v = [];
        Object.keys(st.ex || {}).forEach(function (k) { var c = st.ex[k]; if (c.st === 'graded') { var p = self.pct(c.s, c.m); if (p != null) v.push(p); } });
        return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null;
      },
      attPct: function (st) { return this.gb && this.gb.sessions_total ? Math.round(st.att / this.gb.sessions_total * 100) : null; },
      tone: function (p) { return p == null ? 'text-flag-ink/30' : p >= 75 ? 'bg-emerald-50 text-emerald-800' : p >= 50 ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'; },
      fmt: function (n) { return n == null ? '—' : (Math.round(Number(n) * 10) / 10); },

      rows: function () {
        if (!this.gb) return [];
        var self = this, r = this.gb.students.slice();
        if (this.sortBy === 'ex') r.sort(function (a, b) { return (self.exAvg(b) == null ? -1 : self.exAvg(b)) - (self.exAvg(a) == null ? -1 : self.exAvg(a)); });
        else if (this.sortBy === 'low') r.sort(function (a, b) { return (self.exAvg(a) == null ? 999 : self.exAvg(a)) - (self.exAvg(b) == null ? 999 : self.exAvg(b)); });
        return r;
      },

      // class averages for the footer
      colAvg: function (exId) {
        if (!this.gb) return null;
        var self = this, v = [];
        this.gb.students.forEach(function (s) { var c = self.cell(s, exId); if (c && c.st === 'graded') { var p = self.pct(c.s, c.m); if (p != null) v.push(p); } });
        return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null;
      },
      allExAvg: function () {
        if (!this.gb) return null;
        var self = this, v = this.gb.students.map(function (s) { return self.exAvg(s); }).filter(function (x) { return x != null; });
        return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null;
      },
      fieldAvg: function (f) {
        if (!this.gb) return null;
        var v = this.gb.students.map(function (s) { return s[f]; }).filter(function (x) { return x != null; }).map(Number);
        return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null;
      },

      csv: function () {
        if (!this.gb) return;
        var self = this, gb = this.gb;
        var esc = function (x) { x = x == null ? '' : String(x); return /[",\n;]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
        var head = ['Student', 'Email'].concat(gb.exercises.map(function (e) { return e.title + ' (%)'; }),
          ['Exercises avg %', 'Tests avg %', 'Tests done', 'Writing avg /100', 'Writing submissions', 'Writing awaiting review', 'Homework done', 'Homework total', 'Sessions attended', 'Sessions held']);
        var lines = [head.map(esc).join(',')];
        this.rows().forEach(function (s) {
          var cells = gb.exercises.map(function (e) { var c = self.cell(s, e.id); if (!c) return ''; return c.st === 'graded' ? self.pct(c.s, c.m) : 'pending'; });
          lines.push([s.name, s.email].concat(cells, [self.exAvg(s), s.tests_avg, s.tests_n, s.writing_avg, s.writing_n, s.writing_pending, s.hw_done, gb.hw_total, s.att, gb.sessions_total]).map(esc).join(','));
        });
        var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'gradebook-' + String(gb.group.name).replace(/[^\w؀-ۿ-]+/g, '_') + '-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      }
    };
  };
})();
