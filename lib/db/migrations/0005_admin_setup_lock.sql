-- The marker survives deletion of administrator accounts, preventing setup from reopening.
CREATE TABLE IF NOT EXISTS admin_setup_lock (
  id integer PRIMARY KEY CHECK (id = 1),
  completed_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
INSERT INTO admin_setup_lock (id)
SELECT 1 WHERE EXISTS (SELECT 1 FROM admin_users)
ON CONFLICT (id) DO NOTHING;
