-- Optional: auto-clean sessions older than 30 days (run as a cron or one-off)
-- Supabase has pg_cron available on Pro plans. Add this as a scheduled job.

-- Clean up inactive sessions older than 30 days
DELETE FROM public.user_sessions
WHERE is_active = false
  AND invalidated_at < NOW() - INTERVAL '30 days';

-- Clean up active sessions with no heartbeat for more than 2 days (zombie sessions)
UPDATE public.user_sessions
SET
  is_active = false,
  invalidated_at = NOW(),
  invalidation_reason = 'expired'
WHERE is_active = true
  AND last_seen_at < NOW() - INTERVAL '2 days';

-- If you have pg_cron, schedule the above as:
-- SELECT cron.schedule('cleanup-user-sessions', '0 3 * * *', $$
--   DELETE FROM public.user_sessions WHERE is_active = false AND invalidated_at < NOW() - INTERVAL '30 days';
--   UPDATE public.user_sessions SET is_active = false, invalidated_at = NOW(), invalidation_reason = 'expired'
--     WHERE is_active = true AND last_seen_at < NOW() - INTERVAL '2 days';
-- $$);
