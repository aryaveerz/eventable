-- Migration: Volunteer Application Form Window & Applications
ALTER TABLE events
ADD COLUMN IF NOT EXISTS volunteer_form_open BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS volunteer_form_closes_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS volunteer_applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    availability_notes TEXT,
    status TEXT NOT NULL CHECK (status IN ('PENDING', 'SELECTED', 'REJECTED')) DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_volunteer_applications_event_id
    ON volunteer_applications(event_id);
