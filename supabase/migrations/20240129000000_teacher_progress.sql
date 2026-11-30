-- Teacher progress view.
-- One SECURITY DEFINER function so a teacher sees ONLY the students enrolled in groups they teach
-- (admins see every group). Students and anonymous users get nothing.
--
-- Safe to re-run. Creates a function only; no tables are changed or dropped.

CREATE OR REPLACE FUNCTION public.teacher_progress(p_group UUID DEFAULT NULL)
RETURNS TABLE (
    group_id UUID, group_name TEXT, student_id UUID, full_name TEXT, email TEXT,
    tests_30d BIGINT, avg_score_30d NUMERIC, last_test_at TIMESTAMPTZ,
    games_30d BIGINT, xp_30d BIGINT, streak_days INT, last_game_at TIMESTAMPTZ,
    sessions_total BIGINT, sessions_attended BIGINT,
    last_activity TIMESTAMPTZ
)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT g.id, g.name, u.id, u.full_name, u.email,
           COALESCE(t.n, 0), t.avg_score, t.last_at,
           COALESCE(gm.n, 0), COALESCE(gm.xp, 0),
           CASE WHEN ps.last_play_date >= CURRENT_DATE - 1 THEN COALESCE(ps.streak_days, 0) ELSE 0 END,
           gm.last_at,
           (SELECT COUNT(*) FROM public.class_sessions cs WHERE cs.group_id = g.id AND cs.starts_at <= NOW()),
           (SELECT COUNT(*) FROM public.class_attendance ca
              JOIN public.class_sessions cs ON cs.id = ca.session_id
             WHERE cs.group_id = g.id AND ca.student_id = u.id AND cs.starts_at <= NOW()),
           GREATEST(t.last_at, gm.last_at, att.last_at)
      FROM public.class_groups g
      JOIN public.class_enrollments e ON e.group_id = g.id
      JOIN public.users u ON u.id = e.student_id
      LEFT JOIN LATERAL (
            SELECT COUNT(*) AS n, ROUND(AVG(a.score), 0) AS avg_score, MAX(a.completed_at) AS last_at
              FROM public.user_test_attempts a
             WHERE a.user_id = u.id AND a.completed_at IS NOT NULL
               AND a.completed_at >= NOW() - INTERVAL '30 days') t ON TRUE
      LEFT JOIN LATERAL (
            SELECT COUNT(*) AS n, COALESCE(SUM(s.xp_earned), 0) AS xp, MAX(s.finished_at) AS last_at
              FROM public.game_sessions s
             WHERE s.user_id = u.id AND s.finished_at IS NOT NULL
               AND s.finished_at >= NOW() - INTERVAL '30 days') gm ON TRUE
      LEFT JOIN LATERAL (
            SELECT MAX(ca.last_joined_at) AS last_at FROM public.class_attendance ca WHERE ca.student_id = u.id) att ON TRUE
      LEFT JOIN public.player_stats ps ON ps.user_id = u.id
     WHERE g.is_active
       AND (p_group IS NULL OR g.id = p_group)
       AND (public.is_admin() OR g.teacher_id = auth.uid())
     ORDER BY g.name, u.full_name;
$$;

REVOKE ALL ON FUNCTION public.teacher_progress(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_progress(UUID) TO authenticated;
