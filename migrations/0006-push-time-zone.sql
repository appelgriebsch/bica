ALTER TABLE push_subscriptions
  ADD COLUMN time_zone TEXT NOT NULL DEFAULT 'UTC';
