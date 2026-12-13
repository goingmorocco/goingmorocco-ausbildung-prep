-- Yahya Runs: open-play endless English runner with a weekly leaderboard.
--
-- Players are NOT auth users (open play: name + WhatsApp number), so these
-- tables are locked down completely: RLS on, no policies, no grants to
-- anon/authenticated. All reads/writes go through the `yahya-run` edge
-- function (service role), which also computes every score server-side so
-- a client can never submit its own number.
-- Additive only: nothing existing is touched.

CREATE TABLE IF NOT EXISTS public.yahya_players (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 40),
  phone       TEXT NOT NULL UNIQUE,
  token_hash  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.yahya_runs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id    UUID NOT NULL REFERENCES public.yahya_players(id) ON DELETE CASCADE,
  week_start   DATE NOT NULL,
  score        INTEGER NOT NULL DEFAULT 0,
  answered     INTEGER NOT NULL DEFAULT 0,
  correct      INTEGER NOT NULL DEFAULT 0,
  best_streak  INTEGER NOT NULL DEFAULT 0,
  stage        INTEGER NOT NULL DEFAULT 1,
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','finished')),
  state        JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  score_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS yahya_runs_week_score_idx ON public.yahya_runs (week_start, score DESC, score_at);
CREATE INDEX IF NOT EXISTS yahya_runs_player_idx     ON public.yahya_runs (player_id, started_at DESC);

ALTER TABLE public.yahya_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yahya_runs    ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.yahya_players FROM anon, authenticated;
REVOKE ALL ON public.yahya_runs    FROM anon, authenticated;

-- Week starts Monday 00:00 Morocco time. Morocco moved to permanent UTC+0 on
-- 2026-09-20 and the database's tz data predates that (it still says UTC+1 for
-- Africa/Casablanca), so the boundary is defined on UTC, which equals Morocco
-- local time today. If Morocco's offset changes again, change it here and in
-- yahya-runs.html (nextMonday) and admin.html (yMonday).
CREATE OR REPLACE FUNCTION public.yahya_week_start(p_ts TIMESTAMPTZ DEFAULT now())
RETURNS DATE
LANGUAGE sql STABLE
AS $$ SELECT (date_trunc('week', p_ts AT TIME ZONE 'UTC'))::date $$;

-- Public leaderboard: best single run per player, ties go to whoever reached
-- the score first. Returns a display name only (first name + initial) and,
-- when p_player is given, that player's own row even if outside the top N.
CREATE OR REPLACE FUNCTION public.yahya_board(p_week DATE, p_limit INT, p_player UUID DEFAULT NULL)
RETURNS TABLE(rank BIGINT, display_name TEXT, score INT, correct INT, best_streak INT, stage INT, is_me BOOLEAN)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE
AS $$
  WITH best AS (
    SELECT DISTINCT ON (r.player_id) r.player_id, r.score, r.correct, r.best_streak, r.stage, r.score_at
    FROM public.yahya_runs r
    WHERE r.week_start = p_week AND r.score > 0
    ORDER BY r.player_id, r.score DESC, r.score_at ASC
  ), ranked AS (
    SELECT row_number() OVER (ORDER BY b.score DESC, b.score_at ASC) AS rank,
           b.player_id, b.score, b.correct, b.best_streak, b.stage,
           initcap(split_part(trim(p.name), ' ', 1))
             || CASE WHEN position(' ' IN trim(p.name)) > 0
                     THEN ' ' || upper(left(split_part(trim(p.name), ' ', 2), 1)) || '.'
                     ELSE '' END AS display_name
    FROM best b JOIN public.yahya_players p ON p.id = b.player_id
  )
  SELECT ranked.rank, ranked.display_name, ranked.score, ranked.correct, ranked.best_streak, ranked.stage,
         (ranked.player_id = p_player) AS is_me
  FROM ranked
  WHERE ranked.rank <= p_limit OR ranked.player_id = p_player
  ORDER BY ranked.rank
$$;
REVOKE EXECUTE ON FUNCTION public.yahya_board(DATE, INT, UUID) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.yahya_board(DATE, INT, UUID) TO service_role;

-- Admin view (full name + phone) for announcing the weekly winner.
CREATE OR REPLACE FUNCTION public.yahya_admin_top(p_week DATE DEFAULT NULL, p_limit INT DEFAULT 20)
RETURNS TABLE(rank BIGINT, name TEXT, phone TEXT, score INT, correct INT, best_streak INT, stage INT,
              runs BIGINT, score_at TIMESTAMPTZ, joined_at TIMESTAMPTZ, week_start DATE, players_total BIGINT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public STABLE
AS $$
DECLARE wk DATE := COALESCE(p_week, public.yahya_week_start());
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'admin only'; END IF;
  RETURN QUERY
  WITH best AS (
    SELECT DISTINCT ON (r.player_id) r.player_id, r.score, r.correct, r.best_streak, r.stage, r.score_at
    FROM public.yahya_runs r
    WHERE r.week_start = wk AND r.score > 0
    ORDER BY r.player_id, r.score DESC, r.score_at ASC
  ), cnt AS (
    SELECT r.player_id, count(*) AS runs FROM public.yahya_runs r WHERE r.week_start = wk GROUP BY r.player_id
  ), ranked AS (
    SELECT row_number() OVER (ORDER BY b.score DESC, b.score_at ASC) AS rank, b.*, p.name, p.phone, p.created_at, c.runs
    FROM best b JOIN public.yahya_players p ON p.id = b.player_id JOIN cnt c ON c.player_id = b.player_id
  )
  SELECT ranked.rank, ranked.name, ranked.phone, ranked.score, ranked.correct, ranked.best_streak, ranked.stage,
         ranked.runs, ranked.score_at, ranked.created_at, wk, (SELECT count(*) FROM public.yahya_players)
  FROM ranked WHERE ranked.rank <= p_limit ORDER BY ranked.rank;
END $$;
REVOKE EXECUTE ON FUNCTION public.yahya_admin_top(DATE, INT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.yahya_admin_top(DATE, INT) TO authenticated, service_role;
