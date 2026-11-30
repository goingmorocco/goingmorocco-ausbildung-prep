-- Language isolation.
--   * A student only SEES content of the languages they enrolled in (user_tracks / paid track_access).
--     Staff, admins and logged-out visitors (marketing site) are unaffected.
--   * Using a class's content (live session, homework, exercises) needs a PAID, active subscription for that language.
--   * Games can only be started in an enrolled language.
-- Events and the blog stay shared across languages.

-- ---------------------------------------------------------------------------
-- 1. Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.my_tracks()
RETURNS TEXT[]
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT COALESCE(array_agg(DISTINCT t), ARRAY[]::TEXT[]) FROM (
        SELECT track AS t FROM public.user_tracks WHERE user_id = auth.uid()
        UNION
        SELECT track FROM public.track_access WHERE user_id = auth.uid() AND status = 'active'
    ) x;
$$;

-- true for: logged-out visitors, staff, and students enrolled in that language. (A NULL track = shared content.)
CREATE OR REPLACE FUNCTION public.can_see_track(p_track TEXT)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT auth.uid() IS NULL OR p_track IS NULL OR public.is_staff() OR p_track = ANY (public.my_tracks());
$$;

-- paid + active subscription for the language of a class group (admins/teachers of the group always pass)
CREATE OR REPLACE FUNCTION public.group_unlocked(p_group UUID)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT public.teaches_group(p_group)
        OR public.has_track_access((SELECT track FROM public.class_groups WHERE id = p_group));
$$;

REVOKE ALL ON FUNCTION public.my_tracks(), public.group_unlocked(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_tracks(), public.group_unlocked(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.can_see_track(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_see_track(TEXT) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Row-level security: only enrolled languages are visible
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view active tests" ON public.tests;
CREATE POLICY "Anyone can view active tests" ON public.tests FOR SELECT
    USING (is_active = true AND public.can_see_track(track));

DROP POLICY IF EXISTS "Anyone can view questions for active tests" ON public.test_questions;
CREATE POLICY "Anyone can view questions for active tests" ON public.test_questions FOR SELECT
    USING (EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_questions.test_id AND t.is_active = true AND public.can_see_track(t.track)));

DROP POLICY IF EXISTS "Anyone can view writing prompts for active tests" ON public.test_writing_prompts;
CREATE POLICY "Anyone can view writing prompts for active tests" ON public.test_writing_prompts FOR SELECT
    USING (EXISTS (SELECT 1 FROM public.tests t WHERE t.id = test_writing_prompts.test_id AND t.is_active = true AND public.can_see_track(t.track)));

DROP POLICY IF EXISTS "Students read active game embeds" ON public.game_embeds;
CREATE POLICY "Students read active game embeds" ON public.game_embeds FOR SELECT TO authenticated
    USING (is_active AND public.can_see_track(track));

DROP POLICY IF EXISTS "View resources" ON public.resources;
CREATE POLICY "View resources" ON public.resources FOR SELECT
    USING (public.is_admin() OR uploaded_by = auth.uid()
           OR (public.can_see_track(track) AND (public.has_track_access(track) OR is_free)));

-- ---------------------------------------------------------------------------
-- 3. Games: enrolled languages only
-- ---------------------------------------------------------------------------
DO $$
DECLARE src TEXT;
BEGIN
    SELECT pg_get_functiondef(p.oid) INTO src FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
     WHERE s.nspname = 'public' AND p.proname = 'game_start';
    IF src NOT LIKE '%track_not_enrolled%' THEN
        src := replace(src,
            E'    IF p_game = ''article_rush'' AND p_track <> ''de'' THEN RAISE EXCEPTION ''game_not_for_track''; END IF;',
            E'    IF p_game = ''article_rush'' AND p_track <> ''de'' THEN RAISE EXCEPTION ''game_not_for_track''; END IF;\n    IF NOT (p_track = ANY (public.my_tracks())) THEN RAISE EXCEPTION ''track_not_enrolled''; END IF;');
        EXECUTE src;
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Class content needs a paid language (exercises). Lists get a `locked` flag so the UI can say why.
-- ---------------------------------------------------------------------------
DO $$
DECLARE src TEXT;
BEGIN
    SELECT pg_get_functiondef(p.oid) INTO src FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
     WHERE s.nspname = 'public' AND p.proname = 'exercise_start';
    IF src NOT LIKE '%subscription_required%' THEN
        src := replace(src,
            E'    IF NOT FOUND THEN RAISE EXCEPTION ''exercise_not_found''; END IF;',
            E'    IF NOT FOUND THEN RAISE EXCEPTION ''exercise_not_found''; END IF;\n    IF NOT public.group_unlocked(ex.group_id) THEN RAISE EXCEPTION ''subscription_required''; END IF;');
        EXECUTE src;
    END IF;
END $$;

DROP FUNCTION IF EXISTS public.exercise_my_list();
CREATE FUNCTION public.exercise_my_list()
RETURNS TABLE (
    id UUID, group_name TEXT, title TEXT, due_at TIMESTAMPTZ, time_limit_minutes INT,
    question_count INT, attempts INT, best_score NUMERIC, max_score NUMERIC,
    pending_review BOOLEAN, last_attempt_id UUID, track TEXT, locked BOOLEAN
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT e.id, g.name, e.title, e.due_at, e.time_limit_minutes,
           (SELECT COUNT(*)::INT FROM public.exercise_questions q WHERE q.exercise_id = e.id),
           COALESCE(a.n, 0)::INT, a.best, a.mx, COALESCE(a.pending, FALSE), a.last_id,
           g.track, NOT public.group_unlocked(g.id)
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

DROP FUNCTION IF EXISTS public.my_homework();
CREATE FUNCTION public.my_homework()
RETURNS TABLE (
    id UUID, group_name TEXT, title TEXT, instructions TEXT, kind TEXT, test_id UUID,
    game TEXT, track TEXT, level TEXT, target_count INT, due_at TIMESTAMPTZ,
    progress INT, done BOOLEAN, completed_at TIMESTAMPTZ, group_track TEXT, locked BOOLEAN
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT h.id, g.name, h.title, h.instructions, h.kind, h.test_id, h.game, h.track, h.level,
           h.target_count, h.due_at,
           LEAST(p.n, h.target_count), p.n >= h.target_count,
           CASE WHEN p.n >= h.target_count THEN p.last_at END,
           g.track, NOT public.group_unlocked(g.id)
      FROM public.homework h
      JOIN public.class_groups g ON g.id = h.group_id
      JOIN public.class_enrollments e ON e.group_id = h.group_id AND e.student_id = auth.uid()
      CROSS JOIN LATERAL public.hw_progress(h, auth.uid()) p
     WHERE h.is_active AND g.is_active
     ORDER BY (p.n >= h.target_count), h.due_at NULLS LAST, h.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.my_homework() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_homework() TO authenticated;

DROP FUNCTION IF EXISTS public.get_my_class_sessions();
CREATE FUNCTION public.get_my_class_sessions()
RETURNS TABLE (
    session_id UUID, group_id UUID, group_name TEXT, level TEXT, title TEXT,
    starts_at TIMESTAMPTZ, duration_minutes INT, platform TEXT, notes TEXT,
    recording_url TEXT, joinable BOOLEAN, attended BOOLEAN, track TEXT, locked BOOLEAN
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT s.id, g.id, g.name, g.level, s.title, s.starts_at, s.duration_minutes,
           s.platform, s.notes,
           CASE WHEN public.group_unlocked(g.id) THEN s.recording_url END,
           (NOW() BETWEEN s.starts_at - INTERVAL '15 minutes'
                      AND s.starts_at + make_interval(mins => s.duration_minutes) + INTERVAL '30 minutes') AS joinable,
           EXISTS (SELECT 1 FROM public.class_attendance a
                   WHERE a.session_id = s.id AND a.student_id = auth.uid()) AS attended,
           g.track, NOT public.group_unlocked(g.id)
    FROM public.class_sessions s
    JOIN public.class_groups g ON g.id = s.group_id AND g.is_active
    JOIN public.class_enrollments e ON e.group_id = g.id AND e.student_id = auth.uid()
    WHERE s.starts_at > NOW() - INTERVAL '30 days'
      AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.membership_status = 'active')
    ORDER BY s.starts_at;
$$;
REVOKE ALL ON FUNCTION public.get_my_class_sessions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_class_sessions() TO authenticated;

NOTIFY pgrst, 'reload schema';
