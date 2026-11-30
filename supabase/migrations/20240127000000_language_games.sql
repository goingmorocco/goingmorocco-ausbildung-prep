-- Language games: word bank, server-scored game sessions, XP/streaks, leaderboard, embedded extras.
--
-- ADDITIVE ONLY: creates new tables/functions, never drops or alters existing data.
--
-- Anti-cheat: students never read the word bank directly. game_start() hands out the
-- questions (without answers) and keeps the answer key in game_sessions.secret;
-- game_finish() scores the submitted attempts on the server. Scores/XP are written only there.
--
-- Access: students who paid for a language (has_track_access) get every level, unlimited plays.
-- Everybody else gets a free sample: level A1 only, 3 finished plays per day.

-- ---------------------------------------------------------------------------
-- 1. Content tables (admin-managed)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.game_words (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track TEXT NOT NULL CHECK (track IN ('de','en','fr','es')),
    level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1')),
    word TEXT NOT NULL,
    article TEXT CHECK (article IN ('der','die','das')),   -- German nouns only
    kind TEXT NOT NULL DEFAULT 'noun' CHECK (kind IN ('noun','verb','adjective','other')),
    gloss_en TEXT, gloss_fr TEXT, gloss_ar TEXT,
    example TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (track, level, word)
);
CREATE INDEX IF NOT EXISTS game_words_track_level_idx ON public.game_words (track, level) WHERE is_active;

CREATE TABLE IF NOT EXISTS public.game_sentences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track TEXT NOT NULL CHECK (track IN ('de','en','fr','es')),
    level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1')),
    words JSONB NOT NULL,                 -- correct order, e.g. ["Ich","wohne","in","Marokko"]
    variants JSONB NOT NULL DEFAULT '[]', -- other accepted orders (array of arrays)
    gloss_en TEXT, gloss_fr TEXT, gloss_ar TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS game_sentences_unique_idx ON public.game_sentences (track, md5(words::text));
CREATE INDEX IF NOT EXISTS game_sentences_track_level_idx ON public.game_sentences (track, level) WHERE is_active;

-- Unscored extras (Wordwall, Quizlet, ...) a teacher can paste in.
CREATE TABLE IF NOT EXISTS public.game_embeds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track TEXT CHECK (track IN ('de','en','fr','es')),    -- NULL = every language
    title TEXT NOT NULL,
    description TEXT,
    url TEXT NOT NULL CHECK (url ~* '^https://'),
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. Player data
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.game_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    game TEXT NOT NULL CHECK (game IN ('article_rush','word_match','speed_quiz','sentence_builder')),
    track TEXT NOT NULL CHECK (track IN ('de','en','fr','es')),
    level TEXT NOT NULL CHECK (level IN ('A1','A2','B1','B2','C1')),
    lang TEXT NOT NULL DEFAULT 'en' CHECK (lang IN ('en','fr','ar')),
    secret JSONB NOT NULL,                 -- answer key, never exposed to the client
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    score INT, correct INT, total INT, xp_earned INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS game_sessions_user_idx ON public.game_sessions (user_id, finished_at DESC);
CREATE INDEX IF NOT EXISTS game_sessions_board_idx ON public.game_sessions (track, finished_at) WHERE finished_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.player_stats (
    user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    xp INT NOT NULL DEFAULT 0,
    streak_days INT NOT NULL DEFAULT 0,
    last_play_date DATE,
    hide_from_leaderboard BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.game_words     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sentences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_embeds    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_stats   ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage game words" ON public.game_words;
CREATE POLICY "Admins manage game words" ON public.game_words FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins manage game sentences" ON public.game_sentences;
CREATE POLICY "Admins manage game sentences" ON public.game_sentences FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins manage game embeds" ON public.game_embeds;
CREATE POLICY "Admins manage game embeds" ON public.game_embeds FOR ALL TO authenticated
    USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Students read active game embeds" ON public.game_embeds;
CREATE POLICY "Students read active game embeds" ON public.game_embeds FOR SELECT TO authenticated
    USING (is_active);

-- No student policy on game_sessions: the answer key lives there. Students get results through the RPCs.
DROP POLICY IF EXISTS "Admins read game sessions" ON public.game_sessions;
CREATE POLICY "Admins read game sessions" ON public.game_sessions FOR SELECT TO authenticated
    USING (public.is_admin());
DROP POLICY IF EXISTS "Students read own player stats" ON public.player_stats;
CREATE POLICY "Students read own player stats" ON public.player_stats FOR SELECT TO authenticated
    USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Admins read player stats" ON public.player_stats;
CREATE POLICY "Admins read player stats" ON public.player_stats FOR SELECT TO authenticated
    USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.game_gloss(w public.game_words, p_lang TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(
        CASE p_lang WHEN 'fr' THEN w.gloss_fr WHEN 'ar' THEN w.gloss_ar ELSE w.gloss_en END,
        w.gloss_en, w.gloss_fr, w.gloss_ar);
$$;

CREATE OR REPLACE FUNCTION public.game_label(w public.game_words)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN w.article IS NOT NULL THEN w.article || ' ' || w.word ELSE w.word END;
$$;

-- ---------------------------------------------------------------------------
-- 5. game_start: pick questions, store the answer key, return the questions only
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.game_start(p_game TEXT, p_track TEXT, p_level TEXT, p_lang TEXT DEFAULT 'en')
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    uid UUID := auth.uid();
    plays_today INT;
    sid UUID;
    client JSONB := '[]'::jsonb;
    secret JSONB := '[]'::jsonb;
    glosses JSONB := '[]'::jsonb;
    r public.game_words%ROWTYPE;
    sr public.game_sentences%ROWTYPE;
    opts TEXT[];
    tok TEXT;
    n INT := 0;
    tokmap JSONB := '{}'::jsonb;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    IF p_game NOT IN ('article_rush','word_match','speed_quiz','sentence_builder') THEN RAISE EXCEPTION 'bad_game'; END IF;
    IF p_track NOT IN ('de','en','fr','es') THEN RAISE EXCEPTION 'bad_track'; END IF;
    IF p_level NOT IN ('A1','A2','B1','B2','C1') THEN RAISE EXCEPTION 'bad_level'; END IF;
    IF p_lang NOT IN ('en','fr','ar') THEN p_lang := 'en'; END IF;
    IF p_game = 'article_rush' AND p_track <> 'de' THEN RAISE EXCEPTION 'game_not_for_track'; END IF;

    IF NOT public.has_track_access(p_track) THEN
        IF p_level <> 'A1' THEN RAISE EXCEPTION 'level_locked'; END IF;
        SELECT COUNT(*) INTO plays_today FROM public.game_sessions
         WHERE user_id = uid AND finished_at IS NOT NULL AND finished_at >= date_trunc('day', NOW());
        IF plays_today >= 3 THEN RAISE EXCEPTION 'free_limit'; END IF;
    END IF;

    IF p_game = 'article_rush' THEN
        FOR r IN SELECT * FROM public.game_words
                  WHERE track = p_track AND level = p_level AND article IS NOT NULL AND is_active
                  ORDER BY random() LIMIT 15 LOOP
            client := client || jsonb_build_array(jsonb_build_object('id', r.id, 'word', r.word));
            secret := secret || jsonb_build_array(jsonb_build_object('id', r.id, 'answer', r.article));
            n := n + 1;
        END LOOP;

    ELSIF p_game = 'speed_quiz' THEN
        FOR r IN SELECT * FROM public.game_words
                  WHERE track = p_track AND level = p_level AND is_active
                  ORDER BY random() LIMIT 12 LOOP
            opts := ARRAY[public.game_gloss(r, p_lang)] || ARRAY(
                SELECT DISTINCT g FROM (
                    SELECT public.game_gloss(d, p_lang) AS g FROM public.game_words d
                     WHERE d.track = p_track AND d.is_active AND d.id <> r.id
                       AND public.game_gloss(d, p_lang) IS NOT NULL
                       AND public.game_gloss(d, p_lang) <> public.game_gloss(r, p_lang)
                     ORDER BY random() LIMIT 12) x
                 LIMIT 3);
            IF array_length(opts, 1) < 4 THEN CONTINUE; END IF;
            client := client || jsonb_build_array(jsonb_build_object(
                'id', r.id, 'prompt', public.game_label(r),
                'options', to_jsonb(ARRAY(SELECT o FROM unnest(opts) o ORDER BY random()))));
            secret := secret || jsonb_build_array(jsonb_build_object('id', r.id, 'answer', public.game_gloss(r, p_lang)));
            n := n + 1;
        END LOOP;

    ELSIF p_game = 'word_match' THEN
        -- Each gloss gets a random token, so the client cannot read the pairing from ids.
        FOR r IN SELECT * FROM public.game_words
                  WHERE track = p_track AND level = p_level AND is_active
                    AND public.game_gloss(game_words, p_lang) IS NOT NULL
                  ORDER BY random() LIMIT 8 LOOP
            tok := substr(md5(random()::text || r.id::text), 1, 8);
            client  := client  || jsonb_build_array(jsonb_build_object('id', r.id, 'word', public.game_label(r)));
            glosses := glosses || jsonb_build_array(jsonb_build_object('token', tok, 'gloss', public.game_gloss(r, p_lang)));
            tokmap  := tokmap || jsonb_build_object(tok, r.id);
            n := n + 1;
        END LOOP;
        secret := jsonb_build_object('tokens', tokmap);
        glosses := (SELECT COALESCE(jsonb_agg(e ORDER BY random()), '[]'::jsonb) FROM jsonb_array_elements(glosses) e);

    ELSIF p_game = 'sentence_builder' THEN
        FOR sr IN SELECT * FROM public.game_sentences
                  WHERE track = p_track AND level = p_level AND is_active
                  ORDER BY random() LIMIT 8 LOOP
            client := client || jsonb_build_array(jsonb_build_object(
                'id', sr.id,
                'tokens', (SELECT jsonb_agg(t ORDER BY random()) FROM jsonb_array_elements(sr.words) t),
                'hint', CASE p_lang WHEN 'fr' THEN COALESCE(sr.gloss_fr, sr.gloss_en) WHEN 'ar' THEN COALESCE(sr.gloss_ar, sr.gloss_en) ELSE COALESCE(sr.gloss_en, sr.gloss_fr) END));
            secret := secret || jsonb_build_array(jsonb_build_object(
                'id', sr.id, 'answers', jsonb_build_array(sr.words) || sr.variants));
            n := n + 1;
        END LOOP;
    END IF;

    IF n < 5 AND p_game <> 'sentence_builder' THEN RAISE EXCEPTION 'not_enough_content'; END IF;
    IF n < 3 THEN RAISE EXCEPTION 'not_enough_content'; END IF;

    INSERT INTO public.game_sessions (user_id, game, track, level, lang, secret, total)
    VALUES (uid, p_game, p_track, p_level, p_lang, secret, n)
    RETURNING id INTO sid;

    RETURN jsonb_build_object('session_id', sid, 'game', p_game, 'items', client, 'glosses', glosses);
END;
$$;
GRANT EXECUTE ON FUNCTION public.game_start(TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. game_finish: score on the server
--    p_attempts: [{"id": <item id>, "a": <answer>, "ms": <thinking time>}, ...] in the order played
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.game_finish(p_session UUID, p_attempts JSONB)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    uid UUID := auth.uid();
    s public.game_sessions%ROWTYPE;
    a JSONB;
    item JSONB;
    seen TEXT[] := ARRAY[]::TEXT[];
    v_streak INT := 0;
    v_score INT := 0;
    right_n INT := 0;
    v_ms INT;
    pts NUMERIC;
    ok BOOLEAN;
    n_att INT;
    elapsed_ms BIGINT;
    sum_ms BIGINT := 0;
    v_xp INT;
    xp_today INT;
    prev_best INT;
    ps public.player_stats%ROWTYPE;
    new_streak INT;
    DAILY_XP_CAP CONSTANT INT := 600;
BEGIN
    IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
    SELECT * INTO s FROM public.game_sessions WHERE id = p_session AND user_id = uid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'session_not_found'; END IF;
    IF s.finished_at IS NOT NULL THEN RAISE EXCEPTION 'already_finished'; END IF;
    IF NOW() - s.started_at > INTERVAL '30 minutes' THEN RAISE EXCEPTION 'session_expired'; END IF;
    IF jsonb_typeof(p_attempts) <> 'array' THEN RAISE EXCEPTION 'bad_attempts'; END IF;

    n_att := jsonb_array_length(p_attempts);
    IF n_att > s.total * 6 THEN RAISE EXCEPTION 'too_many_attempts'; END IF;
    elapsed_ms := (EXTRACT(EPOCH FROM (NOW() - s.started_at)) * 1000)::BIGINT;

    -- Reported times cannot add up to more than the real elapsed time (+3 s tolerance).
    FOR a IN SELECT * FROM jsonb_array_elements(p_attempts) LOOP
        sum_ms := sum_ms + LEAST(GREATEST(COALESCE((a->>'ms')::INT, 30000), 300), 30000);
    END LOOP;

    FOR a IN SELECT * FROM jsonb_array_elements(p_attempts) LOOP
        v_ms := LEAST(GREATEST(COALESCE((a->>'ms')::INT, 30000), 300), 30000);
        IF sum_ms > elapsed_ms + 3000 AND n_att > 0 THEN v_ms := GREATEST(300, (elapsed_ms / n_att)::INT); END IF;
        ok := FALSE; item := NULL;

        IF s.game = 'word_match' THEN
            -- a->>'a' is the gloss token the player picked for word a->>'id'
            IF (s.secret->'tokens'->>(a->>'a')) IS NOT NULL
               AND (s.secret->'tokens'->>(a->>'a')) = (a->>'id') THEN ok := TRUE; END IF;
        ELSE
            SELECT e INTO item FROM jsonb_array_elements(s.secret) e WHERE e->>'id' = a->>'id' LIMIT 1;
            IF item IS NOT NULL THEN
                IF s.game = 'sentence_builder' THEN
                    ok := EXISTS (SELECT 1 FROM jsonb_array_elements(item->'answers') v WHERE v = a->'a');
                ELSE
                    ok := (item->>'answer') = (a->>'a');
                END IF;
            END IF;
        END IF;

        IF ok AND NOT ((a->>'id') = ANY(seen)) THEN
            seen := seen || (a->>'id');
            pts := (100 + GREATEST(0, 50 - v_ms / 200)) * (1 + LEAST(v_streak, 5) * 0.2);
            v_score := v_score + ROUND(pts)::INT;
            right_n := right_n + 1;
            v_streak := v_streak + 1;
        ELSIF NOT ok THEN
            v_streak := 0;
            v_score := GREATEST(0, v_score - 10);
        END IF;
    END LOOP;

    -- XP: score/10, max 200 per game, and a daily cap per language.
    SELECT COALESCE(SUM(gx.xp_earned), 0) INTO xp_today FROM public.game_sessions gx
     WHERE gx.user_id = uid AND gx.track = s.track AND gx.finished_at >= date_trunc('day', NOW());
    v_xp := LEAST(v_score / 10, 200);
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
        'score', v_score, 'correct', right_n, 'total', s.total, 'xp_earned', v_xp,
        'personal_best', v_score > prev_best, 'streak_days', new_streak,
        'total_xp', COALESCE(ps.xp, 0) + v_xp);
END;
$$;
GRANT EXECUTE ON FUNCTION public.game_finish(UUID, JSONB) TO authenticated;

-- ---------------------------------------------------------------------------
-- 7. Stats, privacy, leaderboard
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.game_my_stats(p_track TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    SELECT jsonb_build_object(
        'xp', COALESCE((SELECT xp FROM public.player_stats WHERE user_id = auth.uid()), 0),
        'streak_days', COALESCE((SELECT CASE WHEN last_play_date >= CURRENT_DATE - 1 THEN streak_days ELSE 0 END
                                   FROM public.player_stats WHERE user_id = auth.uid()), 0),
        'hide_from_leaderboard', COALESCE((SELECT hide_from_leaderboard FROM public.player_stats WHERE user_id = auth.uid()), FALSE),
        'plays_today', (SELECT COUNT(*) FROM public.game_sessions
                         WHERE user_id = auth.uid() AND finished_at >= date_trunc('day', NOW())),
        'paid', CASE WHEN p_track IS NULL THEN FALSE ELSE public.has_track_access(p_track) END,
        'best', COALESCE((SELECT jsonb_object_agg(g || ':' || l, b) FROM (
                    SELECT game AS g, level AS l, MAX(score) AS b FROM public.game_sessions
                     WHERE user_id = auth.uid() AND finished_at IS NOT NULL
                       AND (p_track IS NULL OR track = p_track) GROUP BY game, level) t), '{}'::jsonb));
$$;
GRANT EXECUTE ON FUNCTION public.game_my_stats(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.game_set_privacy(p_hide BOOLEAN)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
    INSERT INTO public.player_stats (user_id, hide_from_leaderboard) VALUES (auth.uid(), p_hide)
    ON CONFLICT (user_id) DO UPDATE SET hide_from_leaderboard = p_hide, updated_at = NOW();
$$;
GRANT EXECUTE ON FUNCTION public.game_set_privacy(BOOLEAN) TO authenticated;

-- Top 20 + the caller's own row. Names are shown as "First L." only.
CREATE OR REPLACE FUNCTION public.game_leaderboard(p_track TEXT, p_period TEXT DEFAULT 'week')
RETURNS TABLE (rank BIGINT, display_name TEXT, xp BIGINT, plays BIGINT, is_me BOOLEAN)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
    WITH totals AS (
        SELECT s.user_id, SUM(s.xp_earned) AS xp, COUNT(*) AS plays
          FROM public.game_sessions s
          LEFT JOIN public.player_stats ps ON ps.user_id = s.user_id
         WHERE s.track = p_track AND s.finished_at IS NOT NULL
           AND COALESCE(ps.hide_from_leaderboard, FALSE) = FALSE
           AND (p_period = 'all' OR s.finished_at >= date_trunc('week', NOW()))
         GROUP BY s.user_id HAVING SUM(s.xp_earned) > 0
    ), ranked AS (
        SELECT t.*, RANK() OVER (ORDER BY t.xp DESC) AS rnk FROM totals t
    )
    SELECT r.rnk, 
           split_part(u.full_name, ' ', 1) ||
             CASE WHEN split_part(u.full_name, ' ', 2) <> '' THEN ' ' || left(split_part(u.full_name, ' ', 2), 1) || '.' ELSE '' END,
           r.xp, r.plays, (r.user_id = auth.uid())
      FROM ranked r JOIN public.users u ON u.id = r.user_id
     WHERE r.rnk <= 20 OR r.user_id = auth.uid()
     ORDER BY r.rnk, 2;
$$;
GRANT EXECUTE ON FUNCTION public.game_leaderboard(TEXT, TEXT) TO authenticated;

-- Only signed-in students may call these.
REVOKE ALL ON FUNCTION public.game_start(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.game_finish(UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.game_my_stats(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.game_set_privacy(BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.game_leaderboard(TEXT, TEXT) FROM PUBLIC, anon;
