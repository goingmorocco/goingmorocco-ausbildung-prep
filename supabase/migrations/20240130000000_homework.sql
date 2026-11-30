-- Homework: a teacher assigns a practice test or a game round (game + level, N rounds) to a class group
-- with a deadline. Completion is computed from what the student actually did after the assignment
-- (finished test attempts / finished game sessions), so there is nothing for students to "tick".
--
-- Safe to re-run. Adds one table and two functions; nothing is dropped or changed.

CREATE TABLE IF NOT EXISTS public.homework (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    instructions TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('test', 'game')),
    test_id UUID REFERENCES public.tests(id) ON DELETE SET NULL,
    game TEXT CHECK (game IN ('article_rush', 'word_match', 'speed_quiz', 'sentence_builder')),
    track TEXT CHECK (track IN ('de', 'en', 'fr', 'es')),
    level TEXT CHECK (level IN ('A1', 'A2', 'B1', 'B2', 'C1')),
    target_count INT NOT NULL DEFAULT 1 CHECK (target_count BETWEEN 1 AND 20),
    due_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((kind = 'test' AND test_id IS NOT NULL) OR (kind = 'game' AND game IS NOT NULL AND track IS NOT NULL AND level IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS homework_group_idx ON public.homework (group_id, created_at DESC);

ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage homework" ON public.homework;
CREATE POLICY "Admins manage homework" ON public.homework FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Teachers manage own homework" ON public.homework;
CREATE POLICY "Teachers manage own homework" ON public.homework FOR ALL TO authenticated
    USING (public.teaches_group(group_id)) WITH CHECK (public.teaches_group(group_id));
DROP POLICY IF EXISTS "Students read their homework" ON public.homework;
CREATE POLICY "Students read their homework" ON public.homework FOR SELECT TO authenticated
    USING (is_active AND public.is_enrolled(group_id));

-- How far has this student got on this homework? (count of qualifying things done since it was assigned)
CREATE OR REPLACE FUNCTION public.hw_progress(h public.homework, uid UUID)
RETURNS TABLE (n INT, last_at TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT COUNT(*)::INT, MAX(t) FROM (
        SELECT a.completed_at AS t FROM public.user_test_attempts a
         WHERE h.kind = 'test' AND a.user_id = uid AND a.test_id = h.test_id
           AND a.completed_at IS NOT NULL AND a.completed_at >= h.created_at
        UNION ALL
        SELECT s.finished_at FROM public.game_sessions s
         WHERE h.kind = 'game' AND s.user_id = uid AND s.game = h.game AND s.track = h.track
           AND s.level = h.level AND s.finished_at IS NOT NULL AND s.finished_at >= h.created_at
    ) x;
$$;
REVOKE ALL ON FUNCTION public.hw_progress(public.homework, UUID) FROM PUBLIC, anon, authenticated;

-- Student: my homework across all my class groups, newest first.
CREATE OR REPLACE FUNCTION public.my_homework()
RETURNS TABLE (
    id UUID, group_name TEXT, title TEXT, instructions TEXT, kind TEXT, test_id UUID,
    game TEXT, track TEXT, level TEXT, target_count INT, due_at TIMESTAMPTZ,
    progress INT, done BOOLEAN, completed_at TIMESTAMPTZ
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT h.id, g.name, h.title, h.instructions, h.kind, h.test_id, h.game, h.track, h.level,
           h.target_count, h.due_at,
           LEAST(p.n, h.target_count), p.n >= h.target_count,
           CASE WHEN p.n >= h.target_count THEN p.last_at END
      FROM public.homework h
      JOIN public.class_groups g ON g.id = h.group_id
      JOIN public.class_enrollments e ON e.group_id = h.group_id AND e.student_id = auth.uid()
      CROSS JOIN LATERAL public.hw_progress(h, auth.uid()) p
     WHERE h.is_active AND g.is_active
     ORDER BY (p.n >= h.target_count), h.due_at NULLS LAST, h.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.my_homework() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_homework() TO authenticated;

-- Teacher: who has / hasn't done one homework (only for groups the caller teaches; admins: any).
CREATE OR REPLACE FUNCTION public.homework_status(p_homework UUID)
RETURNS TABLE (student_id UUID, full_name TEXT, progress INT, target_count INT, done BOOLEAN, last_at TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT u.id, u.full_name, LEAST(p.n, h.target_count), h.target_count, p.n >= h.target_count, p.last_at
      FROM public.homework h
      JOIN public.class_enrollments e ON e.group_id = h.group_id
      JOIN public.users u ON u.id = e.student_id
      CROSS JOIN LATERAL public.hw_progress(h, u.id) p
     WHERE h.id = p_homework AND public.teaches_group(h.group_id)
     ORDER BY (p.n >= h.target_count), u.full_name;
$$;
REVOKE ALL ON FUNCTION public.homework_status(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.homework_status(UUID) TO authenticated;
