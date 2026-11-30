/*
 * Exercise editor (teacher). A full-screen editor for quizzes/exercises: question list (left), question editor
 * (centre) and a live student preview (right). Prompts are rich text (Quill): images go to the public
 * 'exercise-images' bucket, YouTube links become embeds.
 *
 * Open it with:  window.dispatchEvent(new CustomEvent('open-exercise-editor', { detail: { groupId, exerciseId? } }))
 * It fires 'exercise-saved' when something was saved.
 *
 * window.epSanitize(html) is the one place rich text is cleaned before it is shown (also used by the student screens).
 */
(function () {
  'use strict';

  // ---- sanitising rich text: keep formatting + images, allow ONLY YouTube iframes ----
  var YT = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[A-Za-z0-9_-]{6,}/;
  window.epSanitize = function (html) {
    if (!html) return '';
    if (!window.DOMPurify) return String(html).replace(/<[^>]*>/g, '');
    var clean = window.DOMPurify.sanitize(String(html), {
      ADD_TAGS: ['iframe'], ADD_ATTR: ['allowfullscreen', 'frameborder', 'allow', 'target'],
      FORBID_TAGS: ['style', 'script', 'form', 'object', 'embed']
    });
    var tpl = document.createElement('template');
    tpl.innerHTML = clean;
    tpl.content.querySelectorAll('iframe').forEach(function (f) {
      if (!YT.test(f.getAttribute('src') || '')) f.remove();
      else { f.setAttribute('loading', 'lazy'); f.setAttribute('referrerpolicy', 'no-referrer'); }
    });
    tpl.content.querySelectorAll('a').forEach(function (a) { a.setAttribute('rel', 'noopener noreferrer'); a.setAttribute('target', '_blank'); });
    return tpl.innerHTML;
  };

  var TYPES = [
    { id: 'mcq',       icon: 'fa-list-check',    name: 'اختيار من متعدد' },
    { id: 'truefalse', icon: 'fa-circle-check',  name: 'صح / خطأ' },
    { id: 'blank',     icon: 'fa-pen-to-square', name: 'أكمل الفراغ' },
    { id: 'matching',  icon: 'fa-link',          name: 'مطابقة' },
    { id: 'short',     icon: 'fa-align-left',    name: 'إجابة قصيرة' },
    { id: 'long',      icon: 'fa-file-lines',    name: 'مقال / إجابة طويلة' }
  ];

  function uuid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); }
  function shuffled(a) { var b = a.slice(); for (var i = b.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  function ytId(u) { var m = String(u || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : null; }

  function blankQuestion(type) {
    return { id: uuid(), type: type, points: 1, html: '', explanation: '',
      options: type === 'mcq' ? [{ t: '', ok: false }, { t: '', ok: false }] : [], multiple: false,
      tf: null, blanks: [], pairs: type === 'matching' ? [{ l: '', r: '' }, { l: '', r: '' }] : [], model: '' };
  }

  window.exerciseEditor = function () {
    // Quill instances live outside the reactive object (Alpine proxies break them)
    var QI = null, QQ = null;
    return {
      TYPES: TYPES,
      open: false, loading: false, saving: false, err: '', pane: 'edit',
      groupId: null, id: null, isNew: true,
      title: '', time: '', due: '', published: false,
      qs: [], sel: 0, dirty: false,
      _silent: false, _instr: '',

      get q() { return this.qs[this.sel] || null; },
      typeName(t) { var x = TYPES.find(function (y) { return y.id === t; }); return x ? x.name : t; },
      typeIcon(t) { var x = TYPES.find(function (y) { return y.id === t; }); return x ? x.icon : 'fa-circle'; },
      totalPoints() { return this.qs.reduce(function (s, q) { return s + (Number(q.points) || 0); }, 0); },
      safe(html) { return window.epSanitize(html); },
      isEmptyHtml(html) { return !/<img|<iframe/i.test(html || '') && !String(html || '').replace(/<[^>]*>/g, '').trim(); },

      init() {
        var self = this;
        window.addEventListener('open-exercise-editor', function (e) { self.show(e.detail || {}); });
        window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && self.open && !document.querySelector('.ql-tooltip:not(.ql-hidden)')) self.tryClose(); });
      },

      // ---------------- open / close ----------------
      async show(d) {
        this.err = ''; this.pane = 'edit'; this.groupId = d.groupId; this.sel = 0; this.dirty = false;
        if (d.exerciseId) { this.isNew = false; this.id = d.exerciseId; this.loading = true; this.open = true; await this.load(); }
        else {
          this.isNew = true; this._instr = ''; this.id = uuid(); this.title = ''; this.time = ''; this.due = ''; this.published = false;
          this.qs = [blankQuestion('mcq')]; this.open = true;
        }
        this.$nextTick(() => this.mountQuill());
      },
      tryClose() { if (this.saving) return; if (this.dirty && !confirm('لديك تغييرات غير محفوظة. إغلاق بدون حفظ؟')) return; this.open = false; },

      async load() {
        const ex = await sb.from('exercises').select('*').eq('id', this.id).maybeSingle();
        if (ex.error || !ex.data) { this.err = 'تعذّر تحميل التمرين'; this.loading = false; return; }
        const qr = await sb.from('exercise_questions').select('*').eq('exercise_id', this.id).order('position');
        const ids = (qr.data || []).map(function (q) { return q.id; });
        const kr = ids.length ? await sb.from('exercise_answer_keys').select('*').in('question_id', ids) : { data: [] };
        const keys = {}; (kr.data || []).forEach(function (k) { keys[k.question_id] = k; });
        this.title = ex.data.title; this.published = !!ex.data.is_published;
        this.time = ex.data.time_limit_minutes || '';
        this.due = ex.data.due_at ? new Date(new Date(ex.data.due_at).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
        this._instr = ex.data.instructions_html || '';
        this.qs = (qr.data || []).map(function (r) {
          var k = (keys[r.id] && keys[r.id].key) || {}, c = r.config || {}, q = blankQuestion(r.type);
          q.id = r.id; q.points = Number(r.points); q.html = r.prompt_html || ''; q.explanation = (keys[r.id] && keys[r.id].explanation) || '';
          if (r.type === 'mcq') { q.multiple = !!c.multiple; q.options = (c.options || []).map(function (t, i) { return { t: t, ok: (k.correct || []).indexOf(i) >= 0 }; }); }
          else if (r.type === 'truefalse') q.tf = typeof k.correct === 'boolean' ? k.correct : null;
          else if (r.type === 'blank') q.blanks = (k.answers || []).map(function (v) { return { variants: (v || []).join(' | ') }; });
          else if (r.type === 'matching') q.pairs = (c.lefts || []).map(function (l, i) { return { l: l, r: (c.rights || [])[(k.map || [])[i]] || '' }; });
          else q.model = k.model || '';
          return q;
        });
        if (!this.qs.length) this.qs = [blankQuestion('mcq')];
        this.loading = false;
      },

      // ---------------- Quill ----------------
      toolbar() { return { container: [[{ header: [2, 3, false] }], ['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], [{ direction: 'rtl' }, { align: [] }], ['link', 'image', 'video'], ['clean']], handlers: {} }; },
      makeQuill(el, placeholder, onChange) {
        const self = this;
        const tb = this.toolbar();
        const quill = new Quill(el, { theme: 'snow', placeholder: placeholder, modules: { toolbar: tb } });
        quill.getModule('toolbar').addHandler('image', function () { self.pickImage(quill); });
        quill.getModule('toolbar').addHandler('video', function () { self.pickVideo(quill); });
        quill.on('text-change', function () { if (!self._silent) onChange(quill); });
        return quill;
      },
      mountQuill() {
        const self = this;
        if (!QI) {
          QI = this.makeQuill(this.$refs.instrEditor, 'تعليمات عامة للطالب (اختياري)', function (qu) { self._instr = qu.root.innerHTML; self.dirty = true; });
          QQ = this.makeQuill(this.$refs.qEditor, 'اكتب نص السؤال هنا… يمكنك إضافة صور وفيديوهات يوتيوب', function (qu) {
            if (!self.q) return; self.q.html = qu.root.innerHTML; self.dirty = true; self.syncBlanks();
          });
        }
        this.fillQuill();
      },
      fillQuill() {
        this._silent = true;
        QI.clipboard.dangerouslyPasteHTML(this._instr || '');
        QQ.clipboard.dangerouslyPasteHTML(this.q ? this.q.html : '');
        this._silent = false;
      },
      async pickImage(quill) {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
        inp.onchange = async () => {
          const f = inp.files && inp.files[0]; if (!f) return;
          if (f.size > 5 * 1024 * 1024) { this.err = 'الصورة كبيرة (الحد 5 ميغابايت)'; return; }
          const { data: { user } } = await sb.auth.getUser();
          const path = (user ? user.id : 'x') + '/' + uuid() + '-' + f.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
          const up = await sb.storage.from('exercise-images').upload(path, f);
          if (up.error) { this.err = 'تعذّر رفع الصورة'; console.error(up.error); return; }
          const url = sb.storage.from('exercise-images').getPublicUrl(path).data.publicUrl;
          const r = quill.getSelection(true) || { index: quill.getLength() };
          quill.insertEmbed(r.index, 'image', url); quill.setSelection(r.index + 1);
        };
        inp.click();
      },
      pickVideo(quill) {
        const u = window.prompt('الصق رابط فيديو يوتيوب');
        if (!u) return;
        const id = ytId(u);
        if (!id) { this.err = 'رابط يوتيوب غير صالح'; return; }
        const r = quill.getSelection(true) || { index: quill.getLength() };
        quill.insertEmbed(r.index, 'video', 'https://www.youtube.com/embed/' + id);
        quill.setSelection(r.index + 1);
      },

      // ---------------- questions ----------------
      select(i) { this.sel = i; this.pane = 'edit'; this.$nextTick(() => { this.fillQuill(); }); },
      addQuestion(type) { this.qs.push(blankQuestion(type)); this.dirty = true; this.select(this.qs.length - 1); },
      removeQuestion(i) {
        if (this.qs.length === 1) { this.qs = [blankQuestion('mcq')]; this.select(0); this.dirty = true; return; }
        if (!confirm('حذف هذا السؤال؟')) return;
        this.qs.splice(i, 1); this.dirty = true; this.select(Math.min(this.sel, this.qs.length - 1));
      },
      duplicate(i) { const c = JSON.parse(JSON.stringify(this.qs[i])); c.id = uuid(); this.qs.splice(i + 1, 0, c); this.dirty = true; this.select(i + 1); },
      move(i, d) { const j = i + d; if (j < 0 || j >= this.qs.length) return; const t = this.qs[i]; this.qs[i] = this.qs[j]; this.qs[j] = t; this.dirty = true; this.sel = j; },
      changeType(t) {
        const q = this.q; if (!q) return; q.type = t;
        if (t === 'mcq' && q.options.length < 2) q.options = [{ t: '', ok: false }, { t: '', ok: false }];
        if (t === 'matching' && q.pairs.length < 2) q.pairs = [{ l: '', r: '' }, { l: '', r: '' }];
        this.dirty = true; this.syncBlanks();
      },
      // blanks follow the number of ___ markers in the prompt
      syncBlanks() {
        const q = this.q; if (!q || q.type !== 'blank' || !QQ) return;
        const n = (QQ.getText().match(/_{3,}/g) || []).length;
        while (q.blanks.length < n) q.blanks.push({ variants: '' });
        if (q.blanks.length > n) q.blanks.length = n;
      },
      addOption() { this.q.options.push({ t: '', ok: false }); this.dirty = true; },
      removeOption(i) { if (this.q.options.length > 2) { this.q.options.splice(i, 1); this.dirty = true; } },
      toggleCorrect(i) {
        const q = this.q;
        if (q.multiple) q.options[i].ok = !q.options[i].ok; else q.options.forEach(function (o, k) { o.ok = k === i; });
        this.dirty = true;
      },
      setMultiple(v) { this.q.multiple = v; if (!v) { let seen = false; this.q.options.forEach(function (o) { if (o.ok && seen) o.ok = false; if (o.ok) seen = true; }); } this.dirty = true; },
      addPair() { this.q.pairs.push({ l: '', r: '' }); this.dirty = true; },
      removePair(i) { if (this.q.pairs.length > 2) { this.q.pairs.splice(i, 1); this.dirty = true; } },

      // ---------------- validation + save ----------------
      problems() {
        const out = [];
        const self = this;
        if (!this.title.trim()) out.push('أدخل عنوان التمرين');
        if (!this.qs.length) out.push('أضف سؤالًا واحدًا على الأقل');
        this.qs.forEach(function (q, i) {
          const n = 'السؤال ' + (i + 1) + ': ';
          if (self.isEmptyHtml(q.html)) out.push(n + 'نص السؤال فارغ');
          if (q.type === 'mcq') {
            if (q.options.some(function (o) { return !o.t.trim(); })) out.push(n + 'خيارات فارغة');
            if (!q.options.some(function (o) { return o.ok; })) out.push(n + 'حدّد الإجابة الصحيحة');
          } else if (q.type === 'truefalse') { if (q.tf === null) out.push(n + 'حدّد صح أم خطأ'); }
          else if (q.type === 'blank') {
            if (!q.blanks.length) out.push(n + 'أضف علامة ___ في نص السؤال لكل فراغ');
            if (q.blanks.some(function (b) { return !b.variants.trim(); })) out.push(n + 'أدخل الإجابة الصحيحة لكل فراغ');
          } else if (q.type === 'matching') {
            if (q.pairs.some(function (p) { return !p.l.trim() || !p.r.trim(); })) out.push(n + 'أكمل كل الأزواج');
            const rs = q.pairs.map(function (p) { return p.r.trim().toLowerCase(); });
            if (new Set(rs).size !== rs.length) out.push(n + 'الإجابات اليمنى يجب أن تكون مختلفة');
          }
        });
        return out;
      },

      buildRows() {
        const self = this;
        const qrows = [], krows = [];
        this.qs.forEach(function (q, i) {
          var config = {}, key = {};
          if (q.type === 'mcq') {
            config = { options: q.options.map(function (o) { return o.t.trim(); }), multiple: !!q.multiple };
            key = { correct: q.options.map(function (o, k) { return o.ok ? k : -1; }).filter(function (k) { return k >= 0; }) };
          } else if (q.type === 'truefalse') { key = { correct: q.tf === true }; }
          else if (q.type === 'blank') {
            config = { blanks: q.blanks.length };
            key = { answers: q.blanks.map(function (b) { return b.variants.split(/[|,،]/).map(function (s) { return s.trim(); }).filter(Boolean); }) };
          } else if (q.type === 'matching') {
            const lefts = q.pairs.map(function (p) { return p.l.trim(); });
            const rightsOrdered = q.pairs.map(function (p) { return p.r.trim(); });
            const rights = shuffled(rightsOrdered);
            config = { lefts: lefts, rights: rights };
            key = { map: rightsOrdered.map(function (r) { return rights.indexOf(r); }) };
          } else { key = { model: q.model || '' }; }
          qrows.push({ id: q.id, exercise_id: self.id, position: i + 1, type: q.type, prompt_html: q.html || '', points: Number(q.points) || 1, config: config });
          krows.push({ question_id: q.id, key: key, explanation: q.explanation.trim() || null });
        });
        return { qrows: qrows, krows: krows };
      },

      async save(publish) {
        this.err = '';
        if (publish) { const p = this.problems(); if (p.length) { this.err = p.join(' • '); return; } }
        else if (!this.title.trim()) { this.err = 'أدخل عنوان التمرين'; return; }
        this.saving = true;
        try {
          const { data: { user } } = await sb.auth.getUser();
          const row = {
            id: this.id, group_id: this.groupId, title: this.title.trim(), instructions_html: this._instr || null,
            time_limit_minutes: this.time ? Math.max(1, Math.min(300, parseInt(this.time, 10))) : null,
            due_at: this.due ? new Date(this.due).toISOString() : null,
            is_published: publish === undefined ? this.published : !!publish, updated_at: new Date().toISOString()
          };
          if (this.isNew) row.created_by = user ? user.id : null;
          let r = await sb.from('exercises').upsert(row);
          if (r.error) throw r.error;
          const { qrows, krows } = this.buildRows();
          r = await sb.from('exercise_questions').upsert(qrows);
          if (r.error) throw r.error;
          const keep = qrows.map(function (q) { return q.id; });
          r = await sb.from('exercise_questions').delete().eq('exercise_id', this.id).not('id', 'in', '(' + keep.join(',') + ')');
          if (r.error) throw r.error;
          r = await sb.from('exercise_answer_keys').upsert(krows);
          if (r.error) throw r.error;
          this.published = row.is_published; this.isNew = false; this.dirty = false;
          window.dispatchEvent(new CustomEvent('exercise-saved', { detail: { id: this.id, published: this.published } }));
          this.open = false;
        } catch (e) {
          console.error(e);
          this.err = 'تعذّر الحفظ: ' + ((e && e.message) || '');
        } finally { this.saving = false; }
      }
    };
  };
})();
