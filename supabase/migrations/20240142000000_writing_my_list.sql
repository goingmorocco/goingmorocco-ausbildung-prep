-- Student: list of my own Schreiben submissions (newest first) with AI / teacher grades.
CREATE OR REPLACE FUNCTION public.writing_my_list()
RETURNS TABLE (id UUID, test_title TEXT, track TEXT, prompt_name TEXT, created_at TIMESTAMPTZ, words INT,
               ai_score INT, teacher_score INT, reviewed_at TIMESTAMPTZ, preview TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    RETURN QUERY
    SELECT ws.id, t.title::TEXT, t.track::TEXT, wp.name::TEXT, ws.created_at,
           COALESCE(array_length(regexp_split_to_array(btrim(ws.submission_text), '\s+'), 1), 0),
           ws.overall_score, ws.teacher_overall_score, ws.reviewed_at,
           left(regexp_replace(ws.submission_text, '\s+', ' ', 'g'), 140)
      FROM public.writing_submissions ws
      JOIN public.test_writing_prompts wp ON wp.id = ws.writing_prompt_id
      JOIN public.tests t ON t.id = wp.test_id
     WHERE ws.user_id = auth.uid()
     ORDER BY ws.created_at DESC
     LIMIT 100;
END;
$$;
REVOKE ALL ON FUNCTION public.writing_my_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.writing_my_list() TO authenticated;
NOTIFY pgrst, 'reload schema';
