CREATE TABLE IF NOT EXISTS listing_images (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  landlord_id BIGINT UNSIGNED NOT NULL,
  image_data MEDIUMBLOB NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY listing_images_owner (landlord_id),
  CONSTRAINT listing_images_landlord_fk FOREIGN KEY (landlord_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE listings ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT FALSE;
