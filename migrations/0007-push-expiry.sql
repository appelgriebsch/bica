CREATE INDEX IF NOT EXISTS idx_push_subscriptions_unused_expiry
  ON push_subscriptions (last_sent_date, created_at);
