-- Data for the teacher home dashboard: this week's sessions, work waiting for grading, students who went quiet,
-- and one insight row per group (counted in the group's own language only).
CREATE OR REPLACE FUNCTION public.teacher_home()
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    WITH my_groups AS (
        SELECT g.* FROM public.class_groups g
         WHERE g.is_active AND (public.is_admin() OR g.teacher_id = auth.uid())
    ), prog AS (
        SELECT * FROM public.teacher_progress(NULL)
    )
    SELECT jsonb_build_object(
        'week', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('id', s.id, 'group_id', g.id, 'group_name', g.name, 'track', g.track,
                   'level', g.level, 'title', s.title, 'starts_at', s.starts_at, 'duration', s.duration_minutes,
                   'join_url', s.join_url) ORDER BY s.starts_at)
              FROM public.class_sessions s JOIN my_groups g ON g.id = s.group_id
             WHERE s.starts_at >= NOW() - INTERVAL '2 hours' AND s.starts_at < NOW() + INTERVAL '8 days'), '[]'::jsonb),
        'to_grade', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('exercise_id', e.id, 'title', e.title, 'group_name', g.name,
                   'group_id', g.id, 'n', x.n) ORDER BY x.oldest)
              FROM public.exercises e JOIN my_groups g ON g.id = e.group_id
              JOIN LATERAL (SELECT COUNT(*) n, MIN(a.submitted_at) oldest FROM public.exercise_attempts a
                             WHERE a.exercise_id = e.id AND a.status = 'submitted') x ON x.n > 0), '[]'::jsonb),
        'quiet', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('student_id', p.student_id, 'name', COALESCE(NULLIF(p.full_name, ''), p.email),
                   'group_id', p.group_id, 'group_name', p.group_name, 'last_activity', p.last_activity)
                   ORDER BY p.last_activity NULLS FIRST)
              FROM prog p WHERE p.last_activity IS NULL OR p.last_activity < NOW() - INTERVAL '7 days'), '[]'::jsonb),
        'groups', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'track', g.track, 'level', g.level,
                   'students', COALESCE(s.students, 0), 'active_7d', COALESCE(s.active_7d, 0),
                   'avg_score', s.avg_score, 'attendance_pct', s.att_pct) ORDER BY g.name)
              FROM my_groups g
              LEFT JOIN LATERAL (
                  SELECT COUNT(*) students,
                         COUNT(*) FILTER (WHERE p.last_activity >= NOW() - INTERVAL '7 days') active_7d,
                         ROUND(AVG(p.avg_score_30d) FILTER (WHERE p.tests_30d > 0)) avg_score,
                         CASE WHEN SUM(p.sessions_total) > 0 THEN ROUND(100.0 * SUM(p.sessions_attended) / SUM(p.sessions_total)) END att_pct
                    FROM prog p WHERE p.group_id = g.id) s ON TRUE), '[]'::jsonb)
    );
$$;
REVOKE ALL ON FUNCTION public.teacher_home() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_home() TO authenticated;
NOTIFY pgrst, 'reload schema';
