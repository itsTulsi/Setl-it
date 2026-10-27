-- V5: Profile tokens table and unique constraint for group budgets
CREATE TABLE IF NOT EXISTS profile_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(128) NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    revoked_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_profile_tokens_user ON profile_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_profile_tokens_hash ON profile_tokens(token_hash);

CREATE UNIQUE INDEX IF NOT EXISTS uq_group_budgets_group_period ON group_budgets(group_id, period);
