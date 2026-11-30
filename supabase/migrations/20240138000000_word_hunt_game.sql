-- "Wortjagd / Word Hunt": a 2D action game whose gates are language puzzles.
-- Reuses the anti-cheat model of the other games: game_start() hands out the puzzles WITHOUT answers and keeps the key in
-- game_sessions.secret; game_finish() scores the attempts. The new game_check() answers "right or wrong?" for one puzzle
-- so the game can open a gate right away, without ever revealing the key.
-- German only for now. Additive: nothing is dropped.

-- 1. allow the new game id
DO $$
DECLARE c TEXT;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
              WHERE conrelid = 'public.game_sessions'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%article_rush%' LOOP
        EXECUTE format('ALTER TABLE public.game_sessions DROP CONSTRAINT %I', c);
    END LOOP;
    ALTER TABLE public.game_sessions ADD CONSTRAINT game_sessions_game_check
        CHECK (game IN ('article_rush','word_match','speed_quiz','sentence_builder','word_hunt'));
END $$;

-- 2. game_start: build the puzzles of a Word Hunt run (up to 8 word gates + up to 2 sentence bosses)
DO $$
DECLARE src TEXT;
BEGIN
    SELECT pg_get_functiondef(p.oid) INTO src FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
     WHERE s.nspname = 'public' AND p.proname = 'game_start';
    IF src NOT LIKE '%word_hunt%' THEN
        src := replace(src, '''speed_quiz'',''sentence_builder'') THEN RAISE EXCEPTION ''bad_game''', '''speed_quiz'',''sentence_builder'',''word_hunt'') THEN RAISE EXCEPTION ''bad_game''');
        src := replace(src, 'IF p_game = ''article_rush'' AND p_track <> ''de''', 'IF p_game IN (''article_rush'',''word_hunt'') AND p_track <> ''de''');
        src := replace(src, 'ELSIF p_game = ''sentence_builder'' THEN',
$hunt$ELSIF p_game = 'word_hunt' THEN
        FOR r IN SELECT * FROM public.game_words
                  WHERE track = p_track AND level = p_level AND is_active
                    AND public.game_gloss(game_words, p_lang) IS NOT NULL
                  ORDER BY random() LIMIT 8 LOOP
            IF r.article IS NOT NULL AND n % 2 = 0 THEN
                client := client || jsonb_build_array(jsonb_build_object('id', r.id, 'kind', 'article', 'word', r.word));
                secret := secret || jsonb_build_array(jsonb_build_object('id', r.id, 'answer', r.article));
                n := n + 1;
            ELSE
                opts := ARRAY[public.game_gloss(r, p_lang)] || ARRAY(
                    SELECT DISTINCT g FROM (
                        SELECT public.game_gloss(d, p_lang) AS g FROM public.game_words d
                         WHERE d.track = p_track AND d.is_active AND d.id <> r.id
                           AND public.game_gloss(d, p_lang) IS NOT NULL
                           AND public.game_gloss(d, p_lang) <> public.game_gloss(r, p_lang)
                         ORDER BY random() LIMIT 8) x
                     LIMIT 2);
                IF array_length(opts, 1) < 3 THEN CONTINUE; END IF;
                client := client || jsonb_build_array(jsonb_build_object(
                    'id', r.id, 'kind', 'quiz', 'prompt', public.game_label(r),
                    'options', to_jsonb(ARRAY(SELECT o FROM unnest(opts) o ORDER BY random()))));
                secret := secret || jsonb_build_array(jsonb_build_object('id', r.id, 'answer', public.game_gloss(r, p_lang)));
                n := n + 1;
            END IF;
        END LOOP;
        FOR sr IN SELECT * FROM public.game_sentences
                  WHERE track = p_track AND level = p_level AND is_active
                  ORDER BY random() LIMIT 2 LOOP
            client := client || jsonb_build_array(jsonb_build_object(
                'id', sr.id, 'kind', 'sentence',
                'tokens', (SELECT jsonb_agg(t ORDER BY random()) FROM jsonb_array_elements(sr.words) t),
                'hint', CASE p_lang WHEN 'fr' THEN COALESCE(sr.gloss_fr, sr.gloss_en) WHEN 'ar' THEN COALESCE(sr.gloss_ar, sr.gloss_en) ELSE COALESCE(sr.gloss_en, sr.gloss_fr) END));
            secret := secret || jsonb_build_array(jsonb_build_object(
                'id', sr.id, 'answers', jsonb_build_array(sr.words) || sr.variants));
            n := n + 1;
        END LOOP;

    ELSIF p_game = 'sentence_builder' THEN$hunt$);
        IF src NOT LIKE '%word_hunt%' OR src NOT LIKE '%''kind'', ''sentence''%' THEN RAISE EXCEPTION 'game_start patch did not apply'; END IF;
        EXECUTE src;
    END IF;
END $$;

-- 3. game_finish: any puzzle with a list of accepted answers is judged as a sentence (was: only sentence_builder)
DO $$
DECLARE src TEXT;
BEGIN
    SELECT pg_get_functiondef(p.oid) INTO src FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
     WHERE s.nspname = 'public' AND p.proname = 'game_finish';
    IF src NOT LIKE '%jsonb_exists(item, ''answers'')%' THEN
        src := replace(src, 'IF s.game = ''sentence_builder'' THEN', 'IF jsonb_exists(item, ''answers'') THEN');
        IF src NOT LIKE '%jsonb_exists(item, ''answers'')%' THEN RAISE EXCEPTION 'game_finish patch did not apply'; END IF;
        EXECUTE src;
    END IF;
END $$;

-- 4. game_check: is this answer right for this puzzle? (own, unfinished Word Hunt session only; never returns the key)
CREATE OR REPLACE FUNCTION public.game_check(p_session UUID, p_id TEXT, p_answer JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.game_sessions%ROWTYPE; item JSONB;
BEGIN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    SELECT * INTO s FROM public.game_sessions WHERE id = p_session AND user_id = auth.uid();
    IF NOT FOUND OR s.finished_at IS NOT NULL OR s.game <> 'word_hunt' THEN RAISE EXCEPTION 'session_not_found'; END IF;
    IF NOW() - s.started_at > INTERVAL '30 minutes' THEN RAISE EXCEPTION 'session_expired'; END IF;
    SELECT e INTO item FROM jsonb_array_elements(s.secret) e WHERE e->>'id' = p_id LIMIT 1;
    IF item IS NULL THEN RETURN FALSE; END IF;
    IF jsonb_exists(item, 'answers') THEN
        RETURN EXISTS (SELECT 1 FROM jsonb_array_elements(item->'answers') v WHERE v = p_answer);
    END IF;
    RETURN (item->>'answer') = (p_answer #>> '{}');
END;
$$;
REVOKE ALL ON FUNCTION public.game_check(UUID, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.game_check(UUID, TEXT, JSONB) TO authenticated;

NOTIFY pgrst, 'reload schema';
