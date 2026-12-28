-- Part 7: the job queue (the outbox). A write inserts its follow-up jobs (refresh the
-- read side, later purge the CDN, make thumbnails) in the same transaction, so a job
-- exists if and only if the write committed. The worker claims jobs with
-- FOR UPDATE SKIP LOCKED, so several workers never take the same job.
--
-- Claiming marks the job 'running' and commits before the work starts. A write that
-- arrives while a refresh is running therefore queues a new pending job instead of
-- being folded into one that already read the old data. A worker that dies leaves its
-- job 'running'; after `locked_at` is older than the lease the job is claimed again.

CREATE TABLE jobs (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind          text   NOT NULL,             -- 'refresh_read_side', later 'purge_cdn', 'thumbnails'...
  payload       jsonb  NOT NULL DEFAULT '{}',
  dedupe_key    text,                        -- equal pending jobs collapse into one
  status        text   NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'running', 'done', 'failed')),
  run_after     timestamptz NOT NULL DEFAULT now(),
  attempts      int    NOT NULL DEFAULT 0,
  max_attempts  int    NOT NULL DEFAULT 5,
  locked_at     timestamptz,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);
CREATE UNIQUE INDEX jobs_one_pending_per_key ON jobs (kind, dedupe_key)
  WHERE status = 'pending' AND dedupe_key IS NOT NULL;
CREATE INDEX jobs_ready_idx ON jobs (run_after) WHERE status IN ('pending', 'running');

-- Wake the worker the moment a job is queued (delivered when the transaction commits).
CREATE FUNCTION jobs_notify() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('jobs', NEW.kind);
  RETURN NEW;
END
$$;
CREATE TRIGGER jobs_notify AFTER INSERT ON jobs FOR EACH ROW EXECUTE FUNCTION jobs_notify();
