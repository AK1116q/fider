CREATE SCHEMA IF NOT EXISTS hub;

CREATE TABLE IF NOT EXISTS hub.users (
  board text NOT NULL,
  user_id bigint NOT NULL CHECK (user_id > 0),
  PRIMARY KEY (board, user_id)
);

CREATE TABLE IF NOT EXISTS hub.seasons (
  board text NOT NULL,
  season text NOT NULL CHECK (season ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  PRIMARY KEY (board, season)
);

CREATE TABLE IF NOT EXISTS hub.idea_meta (
  board text NOT NULL,
  post_number bigint NOT NULL CHECK (post_number > 0),
  author_id bigint NOT NULL,
  facts jsonb NOT NULL,
  PRIMARY KEY (board, post_number),
  FOREIGN KEY (board, author_id) REFERENCES hub.users
);

CREATE TABLE IF NOT EXISTS hub.receipts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  board text NOT NULL,
  post_number bigint NOT NULL,
  channel text NOT NULL CHECK (channel IN ('review', 'webhook')),
  body jsonb NOT NULL,
  received_at timestamptz NOT NULL,
  FOREIGN KEY (board, post_number) REFERENCES hub.idea_meta
);

CREATE TABLE IF NOT EXISTS hub.point_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  board text NOT NULL,
  post_number bigint NOT NULL,
  user_id bigint NOT NULL,
  season text NOT NULL,
  business_day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('submit','adopted','published_author','published_executor','reversal')),
  points integer NOT NULL,
  receipt_id bigint NOT NULL REFERENCES hub.receipts,
  reverses bigint UNIQUE REFERENCES hub.point_events,
  CHECK ((kind = 'reversal' AND points < 0 AND reverses IS NOT NULL) OR
         (kind <> 'reversal' AND points > 0 AND reverses IS NULL)),
  FOREIGN KEY (board, user_id) REFERENCES hub.users,
  FOREIGN KEY (board, season) REFERENCES hub.seasons,
  FOREIGN KEY (board, post_number) REFERENCES hub.idea_meta
);

-- Each post can earn a given award only once, including after a month boundary.
CREATE UNIQUE INDEX IF NOT EXISTS award_once ON hub.point_events(board, post_number, kind)
  WHERE kind <> 'reversal';
CREATE INDEX IF NOT EXISTS daily_submissions ON hub.point_events(board, user_id, business_day)
  WHERE kind = 'submit';
CREATE INDEX IF NOT EXISTS receipts_by_post ON hub.receipts(board, post_number);
CREATE INDEX IF NOT EXISTS season_points ON hub.point_events(board, season, user_id);

CREATE OR REPLACE FUNCTION hub.block_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only ledger';
END;
$$;
CREATE OR REPLACE TRIGGER ledger_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON hub.point_events
  FOR EACH STATEMENT EXECUTE FUNCTION hub.block_change();
CREATE OR REPLACE TRIGGER receipts_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON hub.receipts
  FOR EACH STATEMENT EXECUTE FUNCTION hub.block_change();
