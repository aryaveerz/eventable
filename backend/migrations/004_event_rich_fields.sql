-- Migration: Event Rich Fields (state, poster_url, terms_and_conditions, accept_reviews, map_url, lat/lng)
ALTER TABLE events
ADD COLUMN IF NOT EXISTS state TEXT,
ADD COLUMN IF NOT EXISTS poster_url TEXT,
ADD COLUMN IF NOT EXISTS terms_and_conditions TEXT,
ADD COLUMN IF NOT EXISTS accept_reviews BOOLEAN NOT NULL DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS map_url TEXT,
ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
