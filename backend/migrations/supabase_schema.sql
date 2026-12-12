-- ============================================================================
-- EventAble Database Schema
-- Production-grade PostgreSQL schema for event accessibility management
-- ============================================================================

-- Enable UUID extension for generating unique identifiers
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pgcrypto for password hashing (if needed)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- PROFILES TABLE
-- Additional user data beyond Supabase Auth
-- ============================================================================

CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    role TEXT NOT NULL CHECK (role IN ('ADMIN', 'VOLUNTEER', 'PUBLIC')),
    organization_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_organization ON profiles(organization_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

COMMENT ON TABLE profiles IS 'User profiles with roles and organization membership';
COMMENT ON COLUMN profiles.role IS 'User role: ADMIN (full access), VOLUNTEER (task execution), PUBLIC (view only)';

-- ============================================================================
-- EVENTS TABLE
-- Core event management
-- ============================================================================

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL,
    timezone TEXT DEFAULT 'UTC',
    status TEXT NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED')) DEFAULT 'DRAFT',
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_dates CHECK (end_date >= start_date)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_events_organization ON events(organization_id);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);
CREATE INDEX IF NOT EXISTS idx_events_start_date ON events(start_date);

COMMENT ON TABLE events IS 'Events managed by organizations';
COMMENT ON COLUMN events.status IS 'Event lifecycle: DRAFT → PUBLISHED → COMPLETED/CANCELLED';

-- ============================================================================
-- ZONES TABLE
-- Hierarchical spatial organization of event venues
-- ============================================================================

CREATE TABLE IF NOT EXISTS zones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    parent_zone_id UUID REFERENCES zones(id) ON DELETE CASCADE,
    zone_type TEXT NOT NULL CHECK (zone_type IN ('VENUE', 'BUILDING', 'FLOOR', 'ROOM', 'AREA')),
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for hierarchy queries
CREATE INDEX IF NOT EXISTS idx_zones_event ON zones(event_id);
CREATE INDEX IF NOT EXISTS idx_zones_parent ON zones(parent_zone_id);
CREATE INDEX IF NOT EXISTS idx_zones_display_order ON zones(event_id, display_order);

COMMENT ON TABLE zones IS 'Hierarchical zones within events (e.g., Venue → Building → Floor → Room)';
COMMENT ON COLUMN zones.parent_zone_id IS 'Parent zone for hierarchical structure (NULL for root zones)';

-- ============================================================================
-- REQUIREMENTS TABLE
-- Accessibility requirements based on 4-pillar framework
-- ============================================================================

CREATE TABLE IF NOT EXISTS requirements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    zone_id UUID NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    pillar TEXT NOT NULL CHECK (pillar IN ('VENUE', 'COMMUNICATION', 'SEATING', 'FACILITIES')),
    requirement_type TEXT NOT NULL,
    target_value JSONB NOT NULL,
    criticality TEXT NOT NULL CHECK (criticality IN ('REQUIRED', 'IMPORTANT', 'RECOMMENDED')),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'VERIFIED', 'FAILED', 'NOT_APPLICABLE')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for filtering and aggregation
CREATE INDEX IF NOT EXISTS idx_requirements_event ON requirements(event_id);
CREATE INDEX IF NOT EXISTS idx_requirements_zone ON requirements(zone_id);
CREATE INDEX IF NOT EXISTS idx_requirements_pillar ON requirements(pillar);
CREATE INDEX IF NOT EXISTS idx_requirements_status ON requirements(status);
CREATE INDEX IF NOT EXISTS idx_requirements_criticality ON requirements(criticality);

COMMENT ON TABLE requirements IS 'Accessibility requirements organized by 4 pillars';
COMMENT ON COLUMN requirements.pillar IS 'VENUE (physical), COMMUNICATION (info), SEATING (spaces), FACILITIES (amenities)';
COMMENT ON COLUMN requirements.target_value IS 'JSON: {type: "boolean/number", value: true/50}';

-- ============================================================================
-- ASSIGNMENTS TABLE
-- Volunteer task assignments
-- ============================================================================

CREATE TABLE IF NOT EXISTS assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requirement_id UUID NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
    volunteer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for volunteer dashboard and requirement tracking
CREATE INDEX IF NOT EXISTS idx_assignments_volunteer ON assignments(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_assignments_requirement ON assignments(requirement_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON assignments(status);

COMMENT ON TABLE assignments IS 'Volunteer assignments for requirement verification';
COMMENT ON COLUMN assignments.status IS 'Assignment lifecycle: AVAILABLE → ASSIGNED → IN_PROGRESS → COMPLETED';

-- ============================================================================
-- VERIFICATIONS TABLE
-- Check results submitted by volunteers
-- ============================================================================

CREATE TABLE IF NOT EXISTS verifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    volunteer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    result TEXT NOT NULL CHECK (result IN ('PASS', 'FAIL', 'PARTIAL', 'NOT_APPLICABLE')),
    notes TEXT,
    photo_url TEXT,
    verified_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for history and reporting
CREATE INDEX IF NOT EXISTS idx_verifications_assignment ON verifications(assignment_id);
CREATE INDEX IF NOT EXISTS idx_verifications_volunteer ON verifications(volunteer_id);
CREATE INDEX IF NOT EXISTS idx_verifications_result ON verifications(result);
CREATE INDEX IF NOT EXISTS idx_verifications_verified_at ON verifications(verified_at);

COMMENT ON TABLE verifications IS 'Volunteer check results with photo evidence';
COMMENT ON COLUMN verifications.result IS 'PASS (met), FAIL (not met), PARTIAL (partially met), NOT_APPLICABLE';

-- ============================================================================
-- ISSUES TABLE
-- Issues created from FAIL/PARTIAL verifications
-- ============================================================================

CREATE TABLE IF NOT EXISTS issues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    verification_id UUID NOT NULL REFERENCES verifications(id) ON DELETE CASCADE,
    requirement_id UUID NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for issue tracking
CREATE INDEX IF NOT EXISTS idx_issues_verification ON issues(verification_id);
CREATE INDEX IF NOT EXISTS idx_issues_requirement ON issues(requirement_id);
CREATE INDEX IF NOT EXISTS idx_issues_severity ON issues(severity);
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);

COMMENT ON TABLE issues IS 'Accessibility issues identified during verification';
COMMENT ON COLUMN issues.severity IS 'CRITICAL (immediate), HIGH (urgent), MEDIUM (important), LOW (minor)';

-- ============================================================================
-- FEEDBACK TABLE
-- Public feedback and reviews
-- ============================================================================

CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    attendee_name TEXT,
    attendee_email TEXT,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    ai_category TEXT CHECK (ai_category IN ('VENUE', 'COMMUNICATION', 'SEATING', 'FACILITIES', 'UNCATEGORIZED')),
    ai_sentiment TEXT CHECK (ai_sentiment IN ('POSITIVE', 'NEUTRAL', 'NEGATIVE')),
    ai_confidence DECIMAL(3,2),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for filtering and analytics
CREATE INDEX IF NOT EXISTS idx_feedback_event ON feedback(event_id);
CREATE INDEX IF NOT EXISTS idx_feedback_rating ON feedback(rating);
CREATE INDEX IF NOT EXISTS idx_feedback_category ON feedback(ai_category);
CREATE INDEX IF NOT EXISTS idx_feedback_sentiment ON feedback(ai_sentiment);
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at);

COMMENT ON TABLE feedback IS 'Public feedback with AI categorization and sentiment analysis';
COMMENT ON COLUMN feedback.ai_category IS 'AI-detected category (Gemini API)';
COMMENT ON COLUMN feedback.ai_sentiment IS 'AI-detected sentiment (Gemini API)';
COMMENT ON COLUMN feedback.ai_confidence IS 'AI confidence score (0.00 to 1.00)';

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Multi-tenant data isolation at database level
-- ============================================================================

-- Enable RLS on all tables (except profiles, managed by Supabase Auth)
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

-- Policy: Admins can manage all data in their organization
CREATE POLICY admin_events_policy ON events
    FOR ALL
    USING (
        organization_id IN (
            SELECT organization_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Policy: Volunteers can view events in their organization
CREATE POLICY volunteer_events_policy ON events
    FOR SELECT
    USING (
        organization_id IN (
            SELECT organization_id FROM profiles WHERE id = auth.uid()
        )
    );

-- Policy: Public can view published events
CREATE POLICY public_events_policy ON events
    FOR SELECT
    USING (status = 'PUBLISHED');

-- Policy: Volunteers can view their own assignments
CREATE POLICY volunteer_assignments_policy ON assignments
    FOR SELECT
    USING (volunteer_id = auth.uid());

-- Policy: Public can submit feedback for published events
CREATE POLICY public_feedback_policy ON feedback
    FOR INSERT
    WITH CHECK (
        event_id IN (SELECT id FROM events WHERE status = 'PUBLISHED')
    );

-- ============================================================================
-- TRIGGERS FOR AUTOMATIC TIMESTAMPS
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at column
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_zones_updated_at BEFORE UPDATE ON zones
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_requirements_updated_at BEFORE UPDATE ON requirements
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_issues_updated_at BEFORE UPDATE ON issues
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- SCHEMA COMPLETE
-- ============================================================================

-- Grant usage on schema to authenticated users
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
