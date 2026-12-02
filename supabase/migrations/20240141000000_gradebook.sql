-- Gradebook: one call returns everything a teacher needs to see a group's marks in a table.
-- Read-only; only for the teacher of the group (or an admin).
CREATE OR REPLACE FUNCTION public.gradebook(p_group UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.class_groups%ROWTYPE; exs JSONB; studs JSONB; sess_total INT; hw_total INT;
BEGIN
    IF NOT public.teaches_group(p_group) THEN RAISE EXCEPTION 'forbidden'; END IF;
    SELECT * INTO g FROM public.class_groups WHERE id = p_group;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'due_at', x.due_at) ORDER BY x.created_at), '[]'::jsonb) INTO exs
      FROM (SELECT id, title, due_at, created_at FROM public.exercises
             WHERE group_id = p_group AND is_published ORDER BY created_at DESC LIMIT 30) x;

    SELECT COUNT(*) INTO sess_total FROM public.class_sessions WHERE group_id = p_group AND starts_at <= NOW();
    SELECT COUNT(*) INTO hw_total FROM public.homework WHERE group_id = p_group AND is_active;

    SELECT COALESCE(jsonb_agg(row_to_json(s)::jsonb ORDER BY s.name), '[]'::jsonb) INTO studs FROM (
        SELECT u.id, COALESCE(NULLIF(btrim(u.full_name), ''), u.email) AS name, u.email,
               -- exercises: best attempt per exercise
               COALESCE((SELECT jsonb_object_agg(b.exercise_id::TEXT, jsonb_build_object('s', b.score, 'm', b.max_score, 'st', b.st))
                   FROM (SELECT DISTINCT ON (a.exercise_id) a.exercise_id,
                                COALESCE(a.final_score, a.auto_score) AS score, a.max_score,
                                CASE WHEN a.status = 'graded' THEN 'graded' ELSE 'pending' END AS st
                           FROM public.exercise_attempts a JOIN public.exercises e ON e.id = a.exercise_id
                          WHERE a.student_id = u.id AND e.group_id = p_group AND e.is_published AND a.status IN ('submitted', 'graded')
                          ORDER BY a.exercise_id, (a.status = 'graded') DESC, COALESCE(a.final_score, a.auto_score) DESC) b), '{}'::jsonb) AS ex,
               (SELECT COUNT(*) FROM public.homework h, LATERAL public.hw_progress(h, u.id) p
                 WHERE h.group_id = p_group AND h.is_active AND p.n >= h.target_count) AS hw_done,
               (SELECT COUNT(*) FROM public.user_test_attempts a JOIN public.tests t ON t.id = a.test_id
                 WHERE a.user_id = u.id AND a.completed_at IS NOT NULL AND t.track = g.track) AS tests_n,
               (SELECT ROUND(AVG(a.score), 0) FROM public.user_test_attempts a JOIN public.tests t ON t.id = a.test_id
                 WHERE a.user_id = u.id AND a.completed_at IS NOT NULL AND t.track = g.track) AS tests_avg,
               (SELECT COUNT(*) FROM public.writing_submissions w JOIN public.test_writing_prompts wp ON wp.id = w.writing_prompt_id
                  JOIN public.tests t ON t.id = wp.test_id WHERE w.user_id = u.id AND t.track = g.track) AS writing_n,
               (SELECT ROUND(AVG(COALESCE(w.teacher_overall_score, w.overall_score)), 0) FROM public.writing_submissions w
                  JOIN public.test_writing_prompts wp ON wp.id = w.writing_prompt_id JOIN public.tests t ON t.id = wp.test_id
                 WHERE w.user_id = u.id AND t.track = g.track) AS writing_avg,
               (SELECT COUNT(*) FROM public.writing_submissions w JOIN public.test_writing_prompts wp ON wp.id = w.writing_prompt_id
                  JOIN public.tests t ON t.id = wp.test_id WHERE w.user_id = u.id AND t.track = g.track AND w.reviewed_at IS NULL) AS writing_pending,
               (SELECT COUNT(*) FROM public.class_attendance ca JOIN public.class_sessions cs ON cs.id = ca.session_id
                 WHERE cs.group_id = p_group AND ca.student_id = u.id AND cs.starts_at <= NOW()) AS att
          FROM public.class_enrollments e JOIN public.users u ON u.id = e.student_id
         WHERE e.group_id = p_group) s;

    RETURN jsonb_build_object('group', jsonb_build_object('id', g.id, 'name', g.name, 'track', g.track, 'level', g.level),
                              'exercises', exs, 'students', studs, 'sessions_total', sess_total, 'hw_total', hw_total);
END;
$$;
REVOKE ALL ON FUNCTION public.gradebook(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gradebook(UUID) TO authenticated;
NOTIFY pgrst, 'reload schema';
