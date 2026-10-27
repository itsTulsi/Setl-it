-- Stage 6 migration: prevent duplicate pending invitations to the same group for the same user
CREATE UNIQUE INDEX IF NOT EXISTS idx_group_invitations_unique_pending 
ON group_invitations(group_id, invitee_id) 
WHERE status = 'PENDING';
