-- Stage 11: Audit Enhancements (optional UPI on signup, BY_SHARES split, expense extras/comments/payers, settlement confirmation, invite links & reminders)

ALTER TABLE users ALTER COLUMN upi_id DROP NOT NULL;

ALTER TABLE expense_shares ADD COLUMN share_units INTEGER;

ALTER TABLE expenses
    ADD COLUMN recurrence_interval VARCHAR(20),
    ADD COLUMN bill_note VARCHAR(500),
    ADD COLUMN bill_image_data TEXT;

ALTER TABLE settlements
    ADD COLUMN payment_method VARCHAR(30) DEFAULT 'UPI',
    ADD COLUMN confirmed_by_receiver BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN confirmed_at TIMESTAMPTZ;

CREATE TABLE expense_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    author_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_expense_comments_expense ON expense_comments(expense_id, created_at);

CREATE TABLE expense_payers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_id UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES group_members(id) ON DELETE CASCADE,
    amount_paise BIGINT NOT NULL
);
CREATE INDEX idx_expense_payers_expense ON expense_payers(expense_id);

CREATE TABLE group_invite_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL UNIQUE,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ
);
CREATE INDEX idx_group_invite_links_group ON group_invite_links(group_id);

CREATE TABLE payment_reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    to_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount_paise BIGINT NOT NULL,
    message VARCHAR(300) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMPTZ
);
CREATE INDEX idx_payment_reminders_to ON payment_reminders(to_user_id, created_at DESC);
