-- How much playable game content exists per language and level, so the UI only offers games that can actually start
-- (game_start needs >=5 words for the word games and >=3 sentences for the sentence builder).
CREATE OR REPLACE FUNCTION public.game_content_counts(p_track TEXT)
RETURNS TABLE (kind TEXT, level TEXT, n INT)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT 'words'::TEXT, w.level, COUNT(*)::INT FROM public.game_words w
     WHERE w.track = p_track AND w.is_active AND auth.uid() IS NOT NULL GROUP BY w.level
    UNION ALL
    SELECT 'sentences'::TEXT, s.level, COUNT(*)::INT FROM public.game_sentences s
     WHERE s.track = p_track AND s.is_active AND auth.uid() IS NOT NULL GROUP BY s.level;
$$;
REVOKE ALL ON FUNCTION public.game_content_counts(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.game_content_counts(TEXT) TO authenticated;
NOTIFY pgrst, 'reload schema';
