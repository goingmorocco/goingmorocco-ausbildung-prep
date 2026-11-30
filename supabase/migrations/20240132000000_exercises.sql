-- Exercises & quizzes made by teachers, answered and submitted by students, graded on the server.
--
--  * exercises            one per assignment, belongs to a class group (only enrolled students see it)
--  * exercise_questions   ordered questions; prompt_html is rich text (Quill: images, YouTube); `config` is what students see
--  * exercise_answer_keys the answers. Teacher/admin only: students never get a policy, so keys never reach the browser
--  * exercise_attempts    one row per try (retakes allowed). Objective questions are graded by exercise_submit();
--                         written answers wait for the teacher, who confirms the final mark with exercise_grade().
--
-- Question types and their JSON shapes
--   mcq        config {options:[text], multiple:bool}      key {correct:[index,...]}         answer [index,...]
--   truefalse  config {}                                    key {correct:true|false}          answer true|false
--   blank      config {blanks:n}                            key {answers:[[variant,...],...]} answer [text,...]
--   matching   config {lefts:[..], rights:[..]}             key {map:[rightIndex per left]}   answer [rightIndex per left]
--   short/long config {}                                    key {model:text}   (teacher marks)  answer text
--
-- Safe to re-run. Adds tables/functions/one storage bucket; nothing existing is changed or dropped.

CREATE TABLE IF NOT EXISTS public.exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    instructions_html TEXT,
    time_limit_minutes INT CHECK (time_limit_minutes IS NULL OR time_limit_minutes BETWEEN 1 AND 300),
    due_at TIMESTAMPTZ,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS exercises_group_idx ON public.exercises (group_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.exercise_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
    position INT NOT NULL DEFAULT 0,
    type TEXT NOT NULL CHECK (type IN ('mcq','truefalse','blank','matching','short','long')),
    prompt_html TEXT NOT NULL DEFAULT '',
    points NUMERIC(5,2) NOT NULL DEFAULT 1 CHECK (points >= 0 AND points <= 100),
    config JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS exercise_questions_ex_idx ON public.exercise_questions (exercise_id, position);

CREATE TABLE IF NOT EXISTS public.exercise_answer_keys (
    question_id UUID PRIMARY KEY REFERENCES public.exercise_questions(id) ON DELETE CASCADE,
    key JSONB NOT NULL DEFAULT '{}'::jsonb,
    explanation TEXT
);

CREATE TABLE IF NOT EXISTS public.exercise_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted','graded')),
    answers JSONB,
    results JSONB,                 -- per question: {id,type,correct,points,max,explanation,manual}
    auto_score NUMERIC(6,2) NOT NULL DEFAULT 0,
    max_score NUMERIC(6,2) NOT NULL DEFAULT 0,
    final_score NUMERIC(6,2),
    ai_suggestions JSONB,          -- written-answer suggestions; only the teacher's confirmation counts
    teacher_feedback TEXT,
    graded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    graded_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS exercise_attempts_ex_idx ON public.exercise_attempts (exercise_id, student_id, started_at DESC);

ALTER TABLE public.exercises            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_questions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercise_attempts    ENABLE ROW LEVEL SECURITY;

-- Teachers (of that class group) and admins manage content. Students get NO direct policy on any of these.
DROP POLICY IF EXISTS "Staff manage exercises" ON public.exercises;
CREATE POLICY "Staff manage exercises" ON public.exercises FOR ALL TO authenticated
    USING (public.teaches_group(group_id)) WITH CHECK (public.teaches_group(group_id));

DROP POLICY IF EXISTS "Staff manage exercise questions" ON public.exercise_questions;
CREATE POLICY "Staff manage exercise questions" ON public.exercise_questions FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.exercises e WHERE e.id = exercise_id AND public.teaches_group(e.group_id)))
    WITH CHECK (EXISTS (SELECT 1 FROM public.exercises e WHERE e.id = exercise_id AND public.teaches_group(e.group_id)));

DROP POLICY IF EXISTS "Staff manage exercise answer keys" ON public.exercise_answer_keys;
CREATE POLICY "Staff manage exercise answer keys" ON public.exercise_answer_keys FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.exercise_questions q JOIN public.exercises e ON e.id = q.exercise_id
                    WHERE q.id = question_id AND public.teaches_group(e.group_id)))
    WITH CHECK (EXISTS (SELECT 1 FROM public.exercise_questions q JOIN public.exercises e ON e.id = q.exercise_id
                         WHERE q.id = question_id AND public.teaches_group(e.group_id)));

DROP POLICY IF EXISTS "Staff read exercise attempts" ON public.exercise_attempts;
CREATE POLICY "Staff read exercise attempts" ON public.exercise_attempts FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.exercises e WHERE e.id = exercise_id AND public.teaches_group(e.group_id)));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ex_norm(t TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT lower(regexp_replace(btrim(COALESCE(t, '')), '\s+', ' ', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.ex_sorted_ints(j JSONB) RETURNS INT[] LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(array_agg(x::INT ORDER BY x::INT), '{}') FROM jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(j) = 'array' THEN j ELSE '[]'::jsonb END) x;
$$;

-- ---------------------------------------------------------------------------
-- Student: list my exercises (for the dashboard carousel)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exercise_my_list()
RETURNS TABLE (
    id UUID, group_name TEXT, title TEXT, due_at TIMESTAMPTZ, time_limit_minutes INT,
    question_count INT, attempts INT, best_score NUMERIC, max_score NUMERIC,
    pending_review BOOLEAN, last_attempt_id UUID
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT e.id, g.name, e.title, e.due_at, e.time_limit_minutes,
           (SELECT COUNT(*)::INT FROM public.exercise_questions q WHERE q.exercise_id = e.id),
           COALESCE(a.n, 0)::INT, a.best, a.mx, COALESCE(a.pending, FALSE), a.last_id
      FROM public.exercises e
      JOIN public.class_groups g ON g.id = e.group_id AND g.is_active
      JOIN public.class_enrollments en ON en.group_id = e.group_id AND en.student_id = auth.uid()
      LEFT JOIN LATERAL (
            SELECT COUNT(*) FILTER (WHERE x.status <> 'in_progress') AS n,
                   MAX(COALESCE(x.final_score, CASE WHEN x.status = 'graded' THEN x.auto_score END)) AS best,
                   MAX(x.max_score) FILTER (WHERE x.status <> 'in_progress') AS mx,
                   BOOL_OR(x.status = 'submitted') AS pending,
                   (ARRAY_AGG(x.id ORDER BY x.started_at DESC) FILTER (WHERE x.status <> 'in_progress'))[1] AS last_id
              FROM public.exercise_attempts x WHERE x.exercise_id = e.id AND x.student_id = auth.uid()) a ON TRUE
     WHERE e.is_published
     ORDER BY e.due_at NULLS LAST, e.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.exercise_my_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exercise_my_list() TO authenticated;

-- ---------------------------------------------------------------------------
-- Student: start (or resume) an attempt. Returns the questions WITHOUT answer keys.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exercise_start(p_exercise UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    uid UUID := auth.uid();
    ex public.exercises%ROWTYPE;
    att public.exercise_attempts%ROWTYPE;
    qs JSONB;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    SELECT e.* INTO ex FROM public.exercises e
      JOIN public.class_enrollments en ON en.group_id = e.group_id AND en.student_id = uid
     WHERE e.id = p_exercise AND e.is_published;
    IF NOT FOUND THEN RAISE EXCEPTION 'exercise_not_found'; END IF;

    -- Resume an unfinished attempt unless its time ran out.
    SELECT * INTO att FROM public.exercise_attempts
     WHERE exercise_id = p_exercise AND student_id = uid AND status = 'in_progress'
     ORDER BY started_at DESC LIMIT 1;
    IF FOUND AND ex.time_limit_minutes IS NOT NULL
       AND NOW() > att.started_at + make_interval(mins => ex.time_limit_minutes) + INTERVAL '2 minutes' THEN
        DELETE FROM public.exercise_attempts WHERE id = att.id;
        att := NULL;
    END IF;
    IF att.id IS NULL THEN
        INSERT INTO public.exercise_attempts (exercise_id, student_id) VALUES (p_exercise, uid) RETURNING * INTO att;
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
               'id', q.id, 'type', q.type, 'prompt_html', q.prompt_html, 'points', q.points, 'config', q.config)
               ORDER BY q.position), '[]'::jsonb)
      INTO qs FROM public.exercise_questions q WHERE q.exercise_id = p_exercise;

    RETURN jsonb_build_object(
        'attempt_id', att.id, 'title', ex.title, 'instructions_html', ex.instructions_html,
        'time_limit_minutes', ex.time_limit_minutes, 'started_at', att.started_at, 'questions', qs);
END;
$$;
REVOKE ALL ON FUNCTION public.exercise_start(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exercise_start(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- Student: submit. p_answers is an object keyed by question id.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exercise_submit(p_attempt UUID, p_answers JSONB)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    uid UUID := auth.uid();
    att public.exercise_attempts%ROWTYPE;
    ex public.exercises%ROWTYPE;
    q RECORD;
    ans JSONB;
    k JSONB;
    v_results JSONB := '[]'::jsonb;
    v_auto NUMERIC := 0;
    v_max NUMERIC := 0;
    v_pts NUMERIC;
    v_ok BOOLEAN;
    v_manual BOOLEAN;
    needs_review BOOLEAN := FALSE;
    n INT; hit INT; i INT;
    variants JSONB;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'object' THEN RAISE EXCEPTION 'bad_answers'; END IF;
    SELECT * INTO att FROM public.exercise_attempts WHERE id = p_attempt AND student_id = uid;
    IF NOT FOUND THEN RAISE EXCEPTION 'attempt_not_found'; END IF;
    IF att.status <> 'in_progress' THEN RAISE EXCEPTION 'already_submitted'; END IF;
    SELECT * INTO ex FROM public.exercises WHERE id = att.exercise_id;
    IF ex.time_limit_minutes IS NOT NULL
       AND NOW() > att.started_at + make_interval(mins => ex.time_limit_minutes) + INTERVAL '2 minutes' THEN
        RAISE EXCEPTION 'time_expired';
    END IF;

    FOR q IN SELECT q2.*, ak.key AS akey, ak.explanation AS expl
               FROM public.exercise_questions q2
               LEFT JOIN public.exercise_answer_keys ak ON ak.question_id = q2.id
              WHERE q2.exercise_id = att.exercise_id ORDER BY q2.position LOOP
        ans := p_answers -> q.id::text;
        k := COALESCE(q.akey, '{}'::jsonb);
        v_ok := NULL; v_pts := 0; v_manual := FALSE;
        v_max := v_max + q.points;

        IF q.type = 'mcq' THEN
            v_ok := ans IS NOT NULL AND public.ex_sorted_ints(ans) = public.ex_sorted_ints(k->'correct')
                    AND cardinality(public.ex_sorted_ints(k->'correct')) > 0;
            v_pts := CASE WHEN v_ok THEN q.points ELSE 0 END;

        ELSIF q.type = 'truefalse' THEN
            v_ok := ans IS NOT NULL AND jsonb_typeof(ans) = 'boolean' AND ans = k->'correct';
            v_pts := CASE WHEN v_ok THEN q.points ELSE 0 END;

        ELSIF q.type = 'blank' THEN
            n := COALESCE(jsonb_array_length(k->'answers'), 0); hit := 0;
            FOR i IN 0 .. n - 1 LOOP
                variants := (k->'answers')->i;
                IF ans IS NOT NULL AND jsonb_typeof(ans) = 'array' AND jsonb_typeof(ans->i) = 'string'
                   AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(
                                  CASE WHEN jsonb_typeof(variants) = 'array' THEN variants ELSE jsonb_build_array(variants) END) v
                                WHERE public.ex_norm(v) = public.ex_norm(ans->>i)) THEN
                    hit := hit + 1;
                END IF;
            END LOOP;
            v_ok := n > 0 AND hit = n;
            v_pts := CASE WHEN n > 0 THEN round(q.points * hit / n, 2) ELSE 0 END;

        ELSIF q.type = 'matching' THEN
            n := COALESCE(jsonb_array_length(k->'map'), 0); hit := 0;
            FOR i IN 0 .. n - 1 LOOP
                IF ans IS NOT NULL AND jsonb_typeof(ans) = 'array' AND (ans->i) = (k->'map')->i THEN hit := hit + 1; END IF;
            END LOOP;
            v_ok := n > 0 AND hit = n;
            v_pts := CASE WHEN n > 0 THEN round(q.points * hit / n, 2) ELSE 0 END;

        ELSE  -- short / long: the teacher marks these
            v_manual := TRUE; needs_review := TRUE; v_ok := NULL; v_pts := 0;
        END IF;

        v_auto := v_auto + v_pts;
        v_results := v_results || jsonb_build_array(jsonb_build_object(
            'id', q.id, 'type', q.type, 'correct', v_ok, 'points', v_pts, 'max', q.points,
            'explanation', q.expl, 'manual', v_manual));
    END LOOP;

    UPDATE public.exercise_attempts
       SET submitted_at = NOW(), answers = p_answers, results = v_results,
           auto_score = v_auto, max_score = v_max,
           status = CASE WHEN needs_review THEN 'submitted' ELSE 'graded' END,
           final_score = CASE WHEN needs_review THEN NULL ELSE v_auto END
     WHERE id = att.id;

    RETURN jsonb_build_object('attempt_id', att.id, 'status', CASE WHEN needs_review THEN 'submitted' ELSE 'graded' END,
                              'auto_score', v_auto, 'max_score', v_max, 'needs_review', needs_review, 'results', v_results);
END;
$$;
REVOKE ALL ON FUNCTION public.exercise_submit(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exercise_submit(UUID, JSONB) TO authenticated;

-- ---------------------------------------------------------------------------
-- Student: view the result of one of my attempts
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exercise_attempt_result(p_attempt UUID)
RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT jsonb_build_object('attempt_id', a.id, 'title', e.title, 'status', a.status, 'submitted_at', a.submitted_at,
               'auto_score', a.auto_score, 'final_score', a.final_score, 'max_score', a.max_score,
               'results', a.results, 'teacher_feedback', a.teacher_feedback)
      FROM public.exercise_attempts a JOIN public.exercises e ON e.id = a.exercise_id
     WHERE a.id = p_attempt AND a.student_id = auth.uid() AND a.status <> 'in_progress';
$$;
REVOKE ALL ON FUNCTION public.exercise_attempt_result(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exercise_attempt_result(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- Teacher: submitted attempts of one exercise (with student names)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exercise_attempts_for_teacher(p_exercise UUID)
RETURNS TABLE (
    attempt_id UUID, student_id UUID, full_name TEXT, submitted_at TIMESTAMPTZ, status TEXT,
    auto_score NUMERIC, final_score NUMERIC, max_score NUMERIC, answers JSONB, results JSONB,
    ai_suggestions JSONB, teacher_feedback TEXT
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT a.id, a.student_id, u.full_name, a.submitted_at, a.status, a.auto_score, a.final_score, a.max_score,
           a.answers, a.results, a.ai_suggestions, a.teacher_feedback
      FROM public.exercise_attempts a
      JOIN public.exercises e ON e.id = a.exercise_id
      JOIN public.users u ON u.id = a.student_id
     WHERE a.exercise_id = p_exercise AND a.status <> 'in_progress' AND public.teaches_group(e.group_id)
     ORDER BY (a.status = 'submitted') DESC, a.submitted_at DESC;
$$;
REVOKE ALL ON FUNCTION public.exercise_attempts_for_teacher(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exercise_attempts_for_teacher(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- Teacher: confirm the final mark. p_scores = {questionId: points} for the written questions.
-- (AI may fill ai_suggestions, but only this call makes a mark count.)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exercise_grade(p_attempt UUID, p_scores JSONB, p_feedback TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    a public.exercise_attempts%ROWTYPE;
    e public.exercises%ROWTYPE;
    r JSONB;
    newres JSONB := '[]'::jsonb;
    given NUMERIC;
    total NUMERIC := 0;
BEGIN
    SELECT * INTO a FROM public.exercise_attempts WHERE id = p_attempt;
    IF NOT FOUND OR a.status = 'in_progress' THEN RAISE EXCEPTION 'attempt_not_found'; END IF;
    SELECT * INTO e FROM public.exercises WHERE id = a.exercise_id;
    IF NOT public.teaches_group(e.group_id) THEN RAISE EXCEPTION 'forbidden'; END IF;
    IF p_scores IS NULL OR jsonb_typeof(p_scores) <> 'object' THEN RAISE EXCEPTION 'bad_scores'; END IF;

    FOR r IN SELECT x FROM jsonb_array_elements(a.results) x LOOP
        IF (r->>'manual')::BOOLEAN THEN
            given := LEAST((r->>'max')::NUMERIC, GREATEST(0, COALESCE((p_scores->>(r->>'id'))::NUMERIC, 0)));
            r := r || jsonb_build_object('points', given, 'correct', given >= (r->>'max')::NUMERIC);
        END IF;
        total := total + (r->>'points')::NUMERIC;
        newres := newres || jsonb_build_array(r);
    END LOOP;

    UPDATE public.exercise_attempts
       SET results = newres, final_score = total, status = 'graded', teacher_feedback = NULLIF(btrim(p_feedback), ''),
           graded_by = auth.uid(), graded_at = NOW()
     WHERE id = p_attempt;
    RETURN jsonb_build_object('attempt_id', p_attempt, 'final_score', total, 'max_score', a.max_score);
END;
$$;
REVOKE ALL ON FUNCTION public.exercise_grade(UUID, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exercise_grade(UUID, JSONB, TEXT) TO authenticated;

-- ---------------------------------------------------------------------------
-- Storage: public bucket for images used inside questions (same pattern as blog-images).
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public) VALUES ('exercise-images', 'exercise-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Staff upload exercise images" ON storage.objects;
CREATE POLICY "Staff upload exercise images" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'exercise-images' AND public.is_staff());
DROP POLICY IF EXISTS "Staff delete exercise images" ON storage.objects;
CREATE POLICY "Staff delete exercise images" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'exercise-images' AND public.is_staff());
