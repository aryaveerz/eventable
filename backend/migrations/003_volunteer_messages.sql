-- Migration: Direct Organizer-to-Volunteer Instructions
CREATE TABLE IF NOT EXISTS volunteer_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL,
    sender_id UUID NOT NULL,
    volunteer_id UUID NOT NULL,
    zone_label TEXT,
    priority TEXT NOT NULL CHECK (priority IN ('NORMAL', 'URGENT')) DEFAULT 'NORMAL',
    message TEXT NOT NULL,
    volunteer_reply TEXT,
    status TEXT NOT NULL CHECK (status IN ('UNREAD', 'ACKNOWLEDGED', 'DONE')) DEFAULT 'UNREAD',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_volunteer_messages_event_id
    ON volunteer_messages(event_id);

CREATE INDEX IF NOT EXISTS idx_volunteer_messages_volunteer_id
    ON volunteer_messages(volunteer_id);
