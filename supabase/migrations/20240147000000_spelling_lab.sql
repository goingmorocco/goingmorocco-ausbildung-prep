-- Spelling Lab: three spelling / dictation games (Flash Memory, Dictation, Missing Letters)
-- with easy / medium / hard modes.
--
-- ADDITIVE ONLY: widens one CHECK constraint, adds one table and new functions. Nothing is dropped
-- or deleted. Sessions live in game_sessions, so XP, streaks, daily cap and the leaderboard are shared
-- with the other games. Scoring happens on the server (spell_finish).
--
--   spell_start(game, track, level, mode, lang)  -> session + items
--   spell_check(session, item_id)                -> reveals ONE answer (Missing Letters feedback)
--   spell_finish(session, attempts)              -> score, XP, per-item review, records misses
--
-- Strictness by mode:
--   easy   : ignores capital letters and punctuation
--   medium : ignores punctuation, capital letters matter
--   hard   : exact (spaces collapsed)
-- Accents / umlauts (a o u ss, e e, n) always matter - that is the point of the game.

-- ---------------------------------------------------------------------------
-- 1. Allow the new game ids in game_sessions
-- ---------------------------------------------------------------------------
DO $$
BEGIN
    ALTER TABLE public.game_sessions DROP CONSTRAINT IF EXISTS game_sessions_game_check;
    ALTER TABLE public.game_sessions ADD CONSTRAINT game_sessions_game_check
        CHECK (game IN ('article_rush','word_match','speed_quiz','sentence_builder','word_hunt',
                        'spell_flash','spell_dictation','spell_letters'));
END $$;

-- ---------------------------------------------------------------------------
-- 2. Words / sentences each student keeps getting wrong (feeds a future "my hardest words" drill)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.spell_misses (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    track TEXT NOT NULL CHECK (track IN ('de','en','fr','es')),
    kind TEXT NOT NULL CHECK (kind IN ('word','sentence')),
    text TEXT NOT NULL,
    misses INT NOT NULL DEFAULT 1,
    last_miss_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, track, text)
);
ALTER TABLE public.spell_misses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Students read own spell misses" ON public.spell_misses;
CREATE POLICY "Students read own spell misses" ON public.spell_misses FOR SELECT TO authenticated
    USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Admins read spell misses" ON public.spell_misses;
CREATE POLICY "Admins read spell misses" ON public.spell_misses FOR SELECT TO authenticated
    USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spell_norm(t TEXT, p_mode TEXT)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE s TEXT := COALESCE(t, '');
BEGIN
    s := replace(replace(s, '’', ''''), '‘', '''');
    s := btrim(regexp_replace(s, '\s+', ' ', 'g'));
    IF p_mode IN ('easy', 'medium') THEN
        s := btrim(regexp_replace(regexp_replace(s, '[.,;:!?¿¡"“”«»()–—-]', '', 'g'), '\s+', ' ', 'g'));
    END IF;
    IF p_mode = 'easy' THEN s := lower(s); END IF;
    RETURN s;
END $$;

CREATE OR REPLACE FUNCTION public.spell_lev(a TEXT, b TEXT)
RETURNS INT LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    la INT := char_length(a); lb INT := char_length(b);
    prev INT[]; cur INT[]; i INT; j INT; cost INT;
BEGIN
    IF la = 0 THEN RETURN lb; END IF;
    IF lb = 0 THEN RETURN la; END IF;
    prev := ARRAY(SELECT generate_series(0, lb));
    FOR i IN 1..la LOOP
        cur := ARRAY[i];
        FOR j IN 1..lb LOOP
            cost := CASE WHEN substr(a, i, 1) = substr(b, j, 1) THEN 0 ELSE 1 END;
            cur := cur || LEAST(prev[j + 1] + 1, cur[j] + 1, prev[j] + cost);
        END LOOP;
        prev := cur;
    END LOOP;
    RETURN prev[lb + 1];
END $$;

-- ---------------------------------------------------------------------------
-- 4. spell_start
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spell_start(p_game TEXT, p_track TEXT, p_level TEXT, p_mode TEXT, p_lang TEXT DEFAULT 'en')
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    uid UUID := auth.uid();
    plays_today INT;
    sid UUID;
    client JSONB := '[]'::jsonb;
    secret JSONB := '[]'::jsonb;
    r public.game_words%ROWTYPE;
    sr public.game_sentences%ROWTYPE;
    n INT := 0;
    txt TEXT;
    w TEXT; len INT; cand INT[]; pos INT[]; k INT; pat JSONB; gl TEXT;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    IF p_game NOT IN ('spell_flash','spell_dictation','spell_letters') THEN RAISE EXCEPTION 'bad_game'; END IF;
    IF p_track NOT IN ('de','en','fr','es') THEN RAISE EXCEPTION 'bad_track'; END IF;
    IF p_level NOT IN ('A1','A2','B1','B2','C1') THEN RAISE EXCEPTION 'bad_level'; END IF;
    IF p_mode NOT IN ('easy','medium','hard') THEN RAISE EXCEPTION 'bad_mode'; END IF;
    IF p_lang NOT IN ('en','fr','ar') THEN p_lang := 'en'; END IF;
    IF NOT (p_track = ANY (public.my_tracks())) THEN RAISE EXCEPTION 'track_not_enrolled'; END IF;

    IF NOT public.has_track_access(p_track) THEN
        IF p_level <> 'A1' THEN RAISE EXCEPTION 'level_locked'; END IF;
        SELECT COUNT(*) INTO plays_today FROM public.game_sessions
         WHERE user_id = uid AND finished_at IS NOT NULL AND finished_at >= date_trunc('day', NOW());
        IF plays_today >= 3 THEN RAISE EXCEPTION 'free_limit'; END IF;
    END IF;

    IF p_game = 'spell_flash' THEN
        FOR sr IN SELECT * FROM public.game_sentences
                   WHERE track = p_track AND level = p_level AND is_active
                   ORDER BY random() LIMIT 8 LOOP
            txt := (SELECT string_agg(t, ' ' ORDER BY ord) FROM jsonb_array_elements_text(sr.words) WITH ORDINALITY AS x(t, ord));
            client := client || jsonb_build_array(jsonb_build_object('id', sr.id, 'text', txt, 'kind', 'sentence'));
            secret := secret || jsonb_build_array(jsonb_build_object('id', sr.id, 'answer', txt, 'kind', 'sentence'));
            n := n + 1;
        END LOOP;

    ELSIF p_game = 'spell_dictation' THEN
        IF p_mode = 'easy' THEN
            FOR r IN SELECT * FROM public.game_words
                      WHERE track = p_track AND level = p_level AND is_active
                      ORDER BY random() LIMIT 10 LOOP
                client := client || jsonb_build_array(jsonb_build_object('id', r.id, 'text', r.word, 'kind', 'word'));
                secret := secret || jsonb_build_array(jsonb_build_object('id', r.id, 'answer', r.word, 'kind', 'word'));
                n := n + 1;
            END LOOP;
        ELSE
            -- medium prefers short sentences, hard prefers long ones (falls back to any sentence)
            FOR sr IN SELECT * FROM public.game_sentences
                       WHERE track = p_track AND level = p_level AND is_active
                       ORDER BY (CASE WHEN p_mode = 'medium' THEN jsonb_array_length(words) <= 6
                                      ELSE jsonb_array_length(words) >= 6 END) DESC, random() LIMIT 8 LOOP
                txt := (SELECT string_agg(t, ' ' ORDER BY ord) FROM jsonb_array_elements_text(sr.words) WITH ORDINALITY AS x(t, ord));
                client := client || jsonb_build_array(jsonb_build_object('id', sr.id, 'text', txt, 'kind', 'sentence'));
                secret := secret || jsonb_build_array(jsonb_build_object('id', sr.id, 'answer', txt, 'kind', 'sentence'));
                n := n + 1;
            END LOOP;
        END IF;

    ELSIF p_game = 'spell_letters' THEN
        FOR r IN SELECT * FROM public.game_words
                  WHERE track = p_track AND level = p_level AND is_active
                    AND char_length(word) >= CASE WHEN p_mode = 'easy' THEN 3 ELSE 4 END
                  ORDER BY random() LIMIT 10 LOOP
            w := r.word; len := char_length(w);
            cand := ARRAY(SELECT i FROM generate_series(2, len) i WHERE substr(w, i, 1) NOT IN (' ', '-', '''', '.'));
            IF COALESCE(array_length(cand, 1), 0) < 1 THEN CONTINUE; END IF;
            k := CASE p_mode WHEN 'easy' THEN 1
                             WHEN 'medium' THEN GREATEST(1, CEIL(len * 0.35)::INT)
                             ELSE GREATEST(2, CEIL(len * 0.6)::INT) END;
            k := LEAST(k, array_length(cand, 1));
            pos := ARRAY(SELECT p FROM unnest(cand) p ORDER BY random() LIMIT k);
            pat := (SELECT jsonb_agg(CASE WHEN i = ANY (pos) THEN 'null'::jsonb ELSE to_jsonb(substr(w, i, 1)) END ORDER BY i)
                      FROM generate_series(1, len) i);
            gl := public.game_gloss(r, p_lang);
            client := client || jsonb_build_array(jsonb_build_object(
                'id', r.id, 'pattern', pat, 'hint', gl, 'art', r.article, 'kind', 'word'));
            secret := secret || jsonb_build_array(jsonb_build_object('id', r.id, 'answer', w, 'kind', 'word'));
            n := n + 1;
        END LOOP;
    END IF;

    IF n < 3 THEN RAISE EXCEPTION 'not_enough_content'; END IF;

    INSERT INTO public.game_sessions (user_id, game, track, level, lang, secret, total)
    VALUES (uid, p_game, p_track, p_level, p_lang, jsonb_build_object('mode', p_mode, 'items', secret), n)
    RETURNING id INTO sid;

    RETURN jsonb_build_object('session_id', sid, 'game', p_game, 'mode', p_mode, 'items', client);
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. spell_check: reveal the answer of one item (used by Missing Letters for instant feedback)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spell_check(p_session UUID, p_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.game_sessions%ROWTYPE; ans TEXT;
BEGIN
    SELECT * INTO s FROM public.game_sessions WHERE id = p_session AND user_id = auth.uid();
    IF NOT FOUND OR s.finished_at IS NOT NULL OR s.game <> 'spell_letters' THEN RAISE EXCEPTION 'session_not_found'; END IF;
    SELECT e->>'answer' INTO ans FROM jsonb_array_elements(s.secret->'items') e WHERE e->>'id' = p_id LIMIT 1;
    RETURN ans;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. spell_finish: score on the server
--    p_attempts: [{"id": <item id>, "a": <typed text>, "h": <hints/replays used>}, ...]
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.spell_finish(p_session UUID, p_attempts JSONB)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    uid UUID := auth.uid();
    s public.game_sessions%ROWTYPE;
    p_mode TEXT;
    mult NUMERIC;
    a JSONB; item JSONB;
    seen TEXT[] := ARRAY[]::TEXT[];
    v_streak INT := 0; v_score INT := 0; right_n INT := 0;
    typed TEXT; n_ans TEXT; n_typ TEXT; dist INT; sim NUMERIC; pts NUMERIC; hints INT; exact BOOLEAN;
    details JSONB := '[]'::jsonb;
    elapsed_ms BIGINT;
    v_xp INT; xp_today INT; prev_best INT;
    ps public.player_stats%ROWTYPE; new_streak INT;
    DAILY_XP_CAP CONSTANT INT := 600;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    SELECT * INTO s FROM public.game_sessions WHERE id = p_session AND user_id = uid FOR UPDATE;
    IF NOT FOUND OR s.game NOT IN ('spell_flash','spell_dictation','spell_letters') THEN RAISE EXCEPTION 'session_not_found'; END IF;
    IF s.finished_at IS NOT NULL THEN RAISE EXCEPTION 'already_finished'; END IF;
    IF NOW() - s.started_at > INTERVAL '60 minutes' THEN RAISE EXCEPTION 'session_expired'; END IF;
    IF jsonb_typeof(p_attempts) <> 'array' OR jsonb_array_length(p_attempts) > s.total * 4 THEN RAISE EXCEPTION 'bad_attempts'; END IF;

    p_mode := s.secret->>'mode';
    mult := CASE p_mode WHEN 'easy' THEN 0.6 WHEN 'hard' THEN 1.5 ELSE 1.0 END;
    elapsed_ms := (EXTRACT(EPOCH FROM (NOW() - s.started_at)) * 1000)::BIGINT;

    FOR a IN SELECT * FROM jsonb_array_elements(p_attempts) LOOP
        IF (a->>'id') = ANY (seen) THEN CONTINUE; END IF;          -- only the first attempt per item counts
        SELECT e INTO item FROM jsonb_array_elements(s.secret->'items') e WHERE e->>'id' = a->>'id' LIMIT 1;
        IF item IS NULL THEN CONTINUE; END IF;
        seen := seen || (a->>'id');

        typed := left(COALESCE(a->>'a', ''), 300);
        n_ans := public.spell_norm(item->>'answer', p_mode);
        n_typ := public.spell_norm(typed, p_mode);
        hints := LEAST(GREATEST(COALESCE((a->>'h')::INT, 0), 0), 4);
        exact := (n_ans = n_typ);

        IF exact THEN
            pts := (100 - hints * 10) * (1 + LEAST(v_streak, 5) * 0.1) * mult;
            v_streak := v_streak + 1; right_n := right_n + 1;
        ELSE
            dist := public.spell_lev(n_typ, n_ans);
            sim := GREATEST(0, 1 - dist::NUMERIC / GREATEST(char_length(n_ans), 1));
            pts := ROUND(35 * sim) * mult;                            -- partial credit for a close attempt
            v_streak := 0;
            INSERT INTO public.spell_misses (user_id, track, kind, text)
            VALUES (uid, s.track, COALESCE(item->>'kind', 'word'), left(item->>'answer', 300))
            ON CONFLICT (user_id, track, text) DO UPDATE SET misses = public.spell_misses.misses + 1, last_miss_at = NOW();
        END IF;
        v_score := v_score + ROUND(pts)::INT;
        details := details || jsonb_build_array(jsonb_build_object(
            'id', item->>'id', 'ok', exact, 'answer', item->>'answer', 'typed', typed));
    END LOOP;

    SELECT COALESCE(SUM(gx.xp_earned), 0) INTO xp_today FROM public.game_sessions gx
     WHERE gx.user_id = uid AND gx.track = s.track AND gx.finished_at >= date_trunc('day', NOW());
    v_xp := LEAST(v_score / 10, 200);
    -- nobody types a whole round in under ~2 s per item: no XP for scripted instant submits
    IF elapsed_ms < s.total * 2000 THEN v_xp := 0; END IF;
    v_xp := GREATEST(0, LEAST(v_xp, DAILY_XP_CAP - xp_today));

    SELECT COALESCE(MAX(gs.score), 0) INTO prev_best FROM public.game_sessions gs
     WHERE gs.user_id = uid AND gs.game = s.game AND gs.track = s.track AND gs.level = s.level AND gs.finished_at IS NOT NULL;

    UPDATE public.game_sessions
       SET finished_at = NOW(), score = v_score, correct = right_n, xp_earned = v_xp
     WHERE id = s.id;

    SELECT * INTO ps FROM public.player_stats WHERE user_id = uid;
    IF NOT FOUND THEN
        new_streak := 1;
        INSERT INTO public.player_stats (user_id, xp, streak_days, last_play_date) VALUES (uid, v_xp, 1, CURRENT_DATE);
    ELSE
        new_streak := CASE
            WHEN ps.last_play_date = CURRENT_DATE THEN ps.streak_days
            WHEN ps.last_play_date = CURRENT_DATE - 1 THEN ps.streak_days + 1
            ELSE 1 END;
        UPDATE public.player_stats
           SET xp = ps.xp + v_xp, streak_days = new_streak, last_play_date = CURRENT_DATE, updated_at = NOW()
         WHERE user_id = uid;
    END IF;

    RETURN jsonb_build_object(
        'score', v_score, 'correct', right_n, 'total', s.total, 'xp_earned', v_xp, 'mode', p_mode,
        'personal_best', v_score > prev_best, 'streak_days', new_streak,
        'total_xp', COALESCE(ps.xp, 0) + v_xp, 'details', details);
END;
$$;

REVOKE ALL ON FUNCTION public.spell_start(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.spell_check(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.spell_finish(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spell_start(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.spell_check(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.spell_finish(UUID, JSONB) TO authenticated;
NOTIFY pgrst, 'reload schema';
