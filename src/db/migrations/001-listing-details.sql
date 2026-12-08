-- Apply once after schema.sql. Does not delete existing rows.
ALTER TABLE listings
  ADD COLUMN barangay VARCHAR(150) NULL,
  ADD COLUMN room_type VARCHAR(30) NULL,
  ADD COLUMN available_spaces INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN latitude DECIMAL(10,7) NULL,
  ADD COLUMN longitude DECIMAL(10,7) NULL,
  ADD COLUMN images JSON NULL,
  ADD COLUMN archived_at TIMESTAMP NULL,
  ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  ADD CONSTRAINT listings_latitude_valid CHECK (latitude BETWEEN -90 AND 90),
  ADD CONSTRAINT listings_longitude_valid CHECK (longitude BETWEEN -180 AND 180),
  ADD CONSTRAINT listings_images_array CHECK (images IS NULL OR JSON_TYPE(images) = 'ARRAY');
