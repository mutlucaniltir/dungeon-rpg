-- schema_v19.sql — Advanced lighting model (F2)
-- Adds dim-light radius and animated flicker to placed light sources.

ALTER TABLE lights ADD COLUMN IF NOT EXISTS dim_radius REAL;
ALTER TABLE lights ADD COLUMN IF NOT EXISTS flicker BOOLEAN DEFAULT false;
