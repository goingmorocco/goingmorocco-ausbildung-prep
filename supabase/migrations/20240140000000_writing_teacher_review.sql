-- Teacher review of AI-graded Schreiben submissions (writing_submissions).
-- Additive: new nullable columns + RPCs. Students can only read their own review; teachers only their groups' students.

ALTER TABLE public.writing_submissions
    ADD COLUMN IF NOT EXISTS teacher_overall_score INTEGER,
    ADD COLUMN IF NOT EXISTS teacher_task_score INTEGER,
    ADD COLUMN IF NOT EXISTS teacher_range_score INTEGER,
    ADD COLUMN IF NOT EXISTS teacher_grammar_score INTEGER,
    ADD COLUMN IF NOT EXISTS teacher_feedback TEXT,
    ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.users(id),
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_writing_submissions_reviewed ON public.writing_submissions(reviewed_at);

-- Does the current user teach a group this student is enrolled in? (admins: always)
CREATE OR REPLACE FUNCTION public.teaches_student(p_student UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT public.is_admin() OR EXISTS (
        SELECT 1 FROM public.class_enrollments ce JOIN public.class_groups g ON g.id = ce.group_id
         WHERE ce.student_id = p_student AND g.teacher_id = auth.uid());
$$;

-- Queue: submissions of the caller's students. p_filter: 'pending' | 'reviewed' | 'all'
CREATE OR REPLACE FUNCTION public.writing_review_queue(p_filter TEXT DEFAULT 'pending', p_track TEXT DEFAULT NULL)
RETURNS TABLE (id UUID, student_id UUID, student_name TEXT, group_name TEXT, track TEXT, test_title TEXT, prompt_name TEXT,
               created_at TIMESTAMPTZ, ai_score INT, teacher_score INT, reviewed_at TIMESTAMPTZ, words INT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT public.is_staff() THEN RAISE EXCEPTION 'forbidden'; END IF;
    RETURN QUERY
    SELECT ws.id, ws.user_id,
           COALESCE(NULLIF(btrim(u.full_name), ''), u.email)::TEXT,
           (SELECT g.name FROM public.class_enrollments ce JOIN public.class_groups g ON g.id = ce.group_id
             WHERE ce.student_id = ws.user_id AND (public.is_admin() OR g.teacher_id = auth.uid())
             ORDER BY (g.track = t.track) DESC, ce.created_at DESC LIMIT 1)::TEXT,
           t.track::TEXT, t.title::TEXT, wp.name::TEXT, ws.created_at, ws.overall_score, ws.teacher_overall_score, ws.reviewed_at,
           COALESCE(array_length(regexp_split_to_array(btrim(ws.submission_text), '\s+'), 1), 0)
      FROM public.writing_submissions ws
      JOIN public.test_writing_prompts wp ON wp.id = ws.writing_prompt_id
      JOIN public.tests t ON t.id = wp.test_id
      JOIN public.users u ON u.id = ws.user_id
     WHERE public.teaches_student(ws.user_id)
       AND (p_track IS NULL OR t.track = p_track)
       AND (p_filter = 'all' OR (p_filter = 'reviewed' AND ws.reviewed_at IS NOT NULL) OR (p_filter = 'pending' AND ws.reviewed_at IS NULL))
     ORDER BY (ws.reviewed_at IS NULL) DESC, ws.created_at DESC
     LIMIT 200;
END;
$$;

CREATE OR REPLACE FUNCTION public.writing_review_get(p_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r JSONB;
BEGIN
    SELECT jsonb_build_object(
        'id', ws.id, 'student_id', ws.user_id, 'student_name', COALESCE(NULLIF(btrim(u.full_name), ''), u.email),
        'test_title', t.title, 'track', t.track, 'prompt_name', wp.name, 'instructions', wp.instructions, 'prompt', wp.prompt,
        'text', ws.submission_text, 'created_at', ws.created_at,
        'ai', jsonb_build_object('overall', ws.overall_score, 'task', ws.task_fulfillment_score, 'range', ws.range_of_expression_score,
                                 'grammar', ws.grammar_score, 'feedback', ws.feedback),
        'teacher', jsonb_build_object('overall', ws.teacher_overall_score, 'task', ws.teacher_task_score, 'range', ws.teacher_range_score,
                                      'grammar', ws.teacher_grammar_score, 'feedback', ws.teacher_feedback, 'reviewed_at', ws.reviewed_at))
      INTO r
      FROM public.writing_submissions ws
      JOIN public.test_writing_prompts wp ON wp.id = ws.writing_prompt_id
      JOIN public.tests t ON t.id = wp.test_id
      JOIN public.users u ON u.id = ws.user_id
     WHERE ws.id = p_id AND public.is_staff() AND public.teaches_student(ws.user_id);
    IF r IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
    RETURN r;
END;
$$;

-- Save the teacher's review and notify the student (bell + link to the review)
CREATE OR REPLACE FUNCTION public.writing_review_save(p_id UUID, p_scores JSONB, p_feedback TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ws public.writing_submissions%ROWTYPE; tt TEXT; nid UUID;
        t_task INT; t_range INT; t_gram INT; t_all INT; first_review BOOLEAN;
BEGIN
    IF NOT public.is_staff() THEN RAISE EXCEPTION 'forbidden'; END IF;
    SELECT * INTO ws FROM public.writing_submissions WHERE id = p_id;
    IF NOT FOUND OR NOT public.teaches_student(ws.user_id) THEN RAISE EXCEPTION 'not_found'; END IF;
    IF p_scores IS NULL OR jsonb_typeof(p_scores) <> 'object' THEN RAISE EXCEPTION 'bad_scores'; END IF;
    t_task := LEAST(100, GREATEST(0, (p_scores->>'task')::INT));
    t_range := LEAST(100, GREATEST(0, (p_scores->>'range')::INT));
    t_gram := LEAST(100, GREATEST(0, (p_scores->>'grammar')::INT));
    IF NULLIF(p_scores->>'overall', '') IS NULL THEN t_all := ROUND((t_task + t_range + t_gram) / 3.0)::INT;
    ELSE t_all := LEAST(100, GREATEST(0, (p_scores->>'overall')::INT)); END IF;
    first_review := ws.reviewed_at IS NULL;
    UPDATE public.writing_submissions
       SET teacher_task_score = t_task, teacher_range_score = t_range, teacher_grammar_score = t_gram, teacher_overall_score = t_all,
           teacher_feedback = NULLIF(btrim(p_feedback), ''), reviewed_by = auth.uid(), reviewed_at = NOW()
     WHERE id = p_id;
    SELECT t.title INTO tt FROM public.test_writing_prompts wp JOIN public.tests t ON t.id = wp.test_id WHERE wp.id = ws.writing_prompt_id;
    IF first_review THEN
        INSERT INTO public.notifications (title, message, audience, sent_by, link_url)
        VALUES ('تم تصحيح نصّك الكتابي', 'راجع المعلم كتابتك في «' || COALESCE(tt, 'Schreiben') || '» — درجتك ' || t_all || ' / 100. اضغط لرؤية الملاحظات.',
                'direct', auth.uid(), 'dashboard.html?writing=' || p_id::TEXT)
        RETURNING id INTO nid;
        INSERT INTO public.notification_recipients (notification_id, user_id) VALUES (nid, ws.user_id);
    END IF;
    RETURN jsonb_build_object('id', p_id, 'overall', t_all);
END;
$$;

-- Student: my own review (the teacher's grade replaces the AI grade once reviewed)
CREATE OR REPLACE FUNCTION public.writing_my_review(p_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r JSONB;
BEGIN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    SELECT jsonb_build_object(
        'id', ws.id, 'test_title', t.title, 'prompt_name', wp.name, 'prompt', wp.prompt, 'text', ws.submission_text, 'created_at', ws.created_at,
        'ai', jsonb_build_object('overall', ws.overall_score, 'task', ws.task_fulfillment_score, 'range', ws.range_of_expression_score,
                                 'grammar', ws.grammar_score, 'feedback', ws.feedback),
        'teacher', CASE WHEN ws.reviewed_at IS NULL THEN NULL ELSE jsonb_build_object(
            'overall', ws.teacher_overall_score, 'task', ws.teacher_task_score, 'range', ws.teacher_range_score,
            'grammar', ws.teacher_grammar_score, 'feedback', ws.teacher_feedback, 'reviewed_at', ws.reviewed_at) END)
      INTO r
      FROM public.writing_submissions ws
      JOIN public.test_writing_prompts wp ON wp.id = ws.writing_prompt_id
      JOIN public.tests t ON t.id = wp.test_id
     WHERE ws.id = p_id AND ws.user_id = auth.uid();
    IF r IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
    RETURN r;
END;
$$;

REVOKE ALL ON FUNCTION public.teaches_student(UUID), public.writing_review_queue(TEXT, TEXT), public.writing_review_get(UUID),
    public.writing_review_save(UUID, JSONB, TEXT), public.writing_my_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teaches_student(UUID), public.writing_review_queue(TEXT, TEXT), public.writing_review_get(UUID),
    public.writing_review_save(UUID, JSONB, TEXT), public.writing_my_review(UUID) TO authenticated;
NOTIFY pgrst, 'reload schema';
