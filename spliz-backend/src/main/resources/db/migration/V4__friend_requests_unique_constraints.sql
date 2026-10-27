-- V4: Prevent duplicate pending friend requests and duplicate accepted friendships between the same pair of users
CREATE UNIQUE INDEX IF NOT EXISTS uq_friend_requests_pending_pair
ON friend_requests (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id))
WHERE status = 'PENDING';

CREATE UNIQUE INDEX IF NOT EXISTS uq_friend_requests_accepted_pair
ON friend_requests (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id))
WHERE status = 'ACCEPTED';
