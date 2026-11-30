-- Student exercise list also reports the latest attempt's status + grading time (drives the 'your exercise was graded' notification).
DROP FUNCTION IF EXISTS public.exercise_my_list();
CREATE FUNCTION public.exercise_my_list()
RETURNS TABLE (
    id UUID, group_name TEXT, title TEXT, due_at TIMESTAMPTZ, time_limit_minutes INT,
    question_count INT, attempts INT, best_score NUMERIC, max_score NUMERIC,
    pending_review BOOLEAN, last_attempt_id UUID, track TEXT, locked BOOLEAN,
    last_status TEXT, graded_at TIMESTAMPTZ
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT e.id, g.name, e.title, e.due_at, e.time_limit_minutes,
           (SELECT COUNT(*)::INT FROM public.exercise_questions q WHERE q.exercise_id = e.id),
           COALESCE(a.n, 0)::INT, a.best, a.mx, COALESCE(a.pending, FALSE), a.last_id,
           g.track, NOT public.group_unlocked(g.id), a.last_status, a.graded_at
      FROM public.exercises e
      JOIN public.class_groups g ON g.id = e.group_id AND g.is_active
      JOIN public.class_enrollments en ON en.group_id = e.group_id AND en.student_id = auth.uid()
      LEFT JOIN LATERAL (
            SELECT COUNT(*) FILTER (WHERE x.status <> 'in_progress') AS n,
                   MAX(COALESCE(x.final_score, CASE WHEN x.status = 'graded' THEN x.auto_score END)) AS best,
                   MAX(x.max_score) FILTER (WHERE x.status <> 'in_progress') AS mx,
                   BOOL_OR(x.status = 'submitted') AS pending,
                   (ARRAY_AGG(x.id ORDER BY x.started_at DESC) FILTER (WHERE x.status <> 'in_progress'))[1] AS last_id,
                   (ARRAY_AGG(x.status ORDER BY x.started_at DESC) FILTER (WHERE x.status <> 'in_progress'))[1] AS last_status,
                   (ARRAY_AGG(x.graded_at ORDER BY x.started_at DESC) FILTER (WHERE x.status <> 'in_progress'))[1] AS graded_at
              FROM public.exercise_attempts x WHERE x.exercise_id = e.id AND x.student_id = auth.uid()) a ON TRUE
     WHERE e.is_published
     ORDER BY e.due_at NULLS LAST, e.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.exercise_my_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exercise_my_list() TO authenticated;

NOTIFY pgrst, 'reload schema';
