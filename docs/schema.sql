-- SQLite schema generated from the Signal Clone models. No account or message data.
PRAGMA foreign_keys=ON;

CREATE TABLE contacts (
	id VARCHAR(36) NOT NULL, 
	owner_id VARCHAR(36) NOT NULL, 
	contact_user_id VARCHAR(36) NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (owner_id, contact_user_id), 
	CHECK (owner_id != contact_user_id), 
	FOREIGN KEY(owner_id) REFERENCES users (id), 
	FOREIGN KEY(contact_user_id) REFERENCES users (id)
);

CREATE TABLE conversation_participants (
	id VARCHAR(36) NOT NULL, 
	conversation_id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36) NOT NULL, 
	role VARCHAR NOT NULL, 
	joined_at DATETIME NOT NULL, 
	left_at DATETIME, 
	left_sequence INTEGER, 
	departure JSON, 
	last_read_at DATETIME, 
	last_read_sequence INTEGER NOT NULL, 
	marked_unread BOOLEAN NOT NULL, 
	pinned_at DATETIME, 
	muted_until DATETIME, 
	archived_at DATETIME, 
	deleted_at DATETIME, 
	cleared_before_sequence INTEGER NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (conversation_id, user_id), 
	CHECK (role IN ('ADMIN','MEMBER')), 
	CHECK (last_read_sequence >= 0), 
	CHECK (cleared_before_sequence >= 0), 
	FOREIGN KEY(conversation_id) REFERENCES conversations (id) ON DELETE CASCADE, 
	FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE TABLE conversations (
	id VARCHAR(36) NOT NULL, 
	type VARCHAR NOT NULL, 
	direct_key VARCHAR, 
	created_by VARCHAR(36) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	last_message_at DATETIME, 
	PRIMARY KEY (id), 
	CHECK ((type='DIRECT' AND direct_key IS NOT NULL) OR (type='GROUP' AND direct_key IS NULL)), 
	UNIQUE (direct_key), 
	FOREIGN KEY(created_by) REFERENCES users (id)
);

CREATE TABLE group_details (
	conversation_id VARCHAR(36) NOT NULL, 
	name VARCHAR NOT NULL, 
	description VARCHAR, 
	avatar_url VARCHAR, 
	timer INTEGER NOT NULL, 
	join_key VARCHAR, 
	allow_add BOOLEAN NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (conversation_id), 
	CHECK (length(name) BETWEEN 1 AND 80 AND trim(name) = name), 
	CHECK (length(description) <= 200), 
	FOREIGN KEY(conversation_id) REFERENCES conversations (id) ON DELETE CASCADE
);

CREATE TABLE group_invitations (
	conversation_id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36) NOT NULL, 
	inviter_id VARCHAR(36), 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (conversation_id, user_id), 
	FOREIGN KEY(conversation_id) REFERENCES group_details (conversation_id) ON DELETE CASCADE, 
	FOREIGN KEY(user_id) REFERENCES users (id), 
	FOREIGN KEY(inviter_id) REFERENCES users (id)
);

CREATE TABLE hidden_messages (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    message_id VARCHAR(36) NOT NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE (user_id, message_id),
    FOREIGN KEY(user_id) REFERENCES users (id),
    FOREIGN KEY(message_id) REFERENCES messages (id) ON DELETE CASCADE
);

CREATE TABLE message_receipts (
	id VARCHAR(36) NOT NULL, 
	message_id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36) NOT NULL, 
	delivered_at DATETIME, 
	read_at DATETIME, 
	PRIMARY KEY (id), 
	UNIQUE (message_id, user_id), 
	CHECK (read_at IS NULL OR delivered_at IS NOT NULL), 
	FOREIGN KEY(message_id) REFERENCES messages (id) ON DELETE CASCADE, 
	FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE TABLE messages (
    reply_to_id VARCHAR(36),
    reactions JSON NOT NULL,
    attachment JSON,
	sequence INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT, 
	id VARCHAR(36) NOT NULL, 
	conversation_id VARCHAR(36) NOT NULL, 
	sender_id VARCHAR(36) NOT NULL, 
	content TEXT NOT NULL, 
	message_type VARCHAR NOT NULL, 
	client_message_id VARCHAR(36) NOT NULL, 
	created_at DATETIME NOT NULL, 
	edited_at DATETIME, 
	timer INTEGER NOT NULL, 
	expires_at DATETIME, 
	deleted_at DATETIME, 
	UNIQUE (sender_id, client_message_id), 
	CHECK (message_type = 'TEXT'), 
	CHECK (length(content) BETWEEN 1 AND 4000 AND trim(content) = content), 
	UNIQUE (id), 
	FOREIGN KEY(conversation_id) REFERENCES conversations (id) ON DELETE CASCADE, 
	FOREIGN KEY(sender_id) REFERENCES users (id)
);

CREATE TABLE otp_verifications (
	id VARCHAR(36) NOT NULL, 
	phone_number VARCHAR NOT NULL, 
	purpose VARCHAR NOT NULL, 
	otp_hash VARCHAR NOT NULL, 
	expires_at DATETIME NOT NULL, 
	verified_at DATETIME, 
	attempts INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CHECK (purpose IN ('REGISTER','LOGIN')), 
	CHECK (attempts BETWEEN 0 AND 5)
);

CREATE TABLE user_sessions (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36) NOT NULL, 
	refresh_token_hash VARCHAR NOT NULL, 
	expires_at DATETIME NOT NULL, 
	revoked_at DATETIME, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id), 
	UNIQUE (refresh_token_hash)
);

CREATE TABLE users (
	id VARCHAR(36) NOT NULL, 
	phone_number VARCHAR NOT NULL, 
	display_name VARCHAR NOT NULL, 
	avatar_url VARCHAR, 
	about VARCHAR, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	last_seen_at DATETIME, 
	PRIMARY KEY (id), 
	CHECK (length(display_name) <= 80 AND trim(display_name) = display_name), 
	CHECK (length(about) <= 200)
);

CREATE INDEX ix_active_user ON conversation_participants (user_id, left_at);

CREATE INDEX ix_conversations_last_message_at ON conversations (last_message_at);

CREATE INDEX ix_expiring ON messages(expires_at);

CREATE INDEX ix_history ON messages (conversation_id, sequence);

CREATE INDEX ix_messages_sender_id ON messages (sender_id);

CREATE INDEX ix_otp_verifications_phone_number ON otp_verifications (phone_number);

CREATE INDEX ix_user_sessions_user_id ON user_sessions (user_id);

CREATE UNIQUE INDEX ix_users_phone_number ON users (phone_number);
