-- Run on databases created before profile body metrics were added.
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS gender VARCHAR(10) NOT NULL DEFAULT 'male',
  ADD COLUMN IF NOT EXISTS height_cm DECIMAL(5,2) NOT NULL DEFAULT 175,
  ADD COLUMN IF NOT EXISTS weight_kg DECIMAL(6,2) NOT NULL DEFAULT 70;
