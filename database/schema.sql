-- ============================================================================
-- BarberBook — MySQL 8 InnoDB Database Schema (LAMP Stack)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS barberbook
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE barberbook;

-- ----------------------------------------------------------------------------
-- users: stores shop owner accounts (and future optional customer accounts)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(20) DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('CUSTOMER', 'SHOP_OWNER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- shops: each barber shop belongs to one shop owner user
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shops (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  area VARCHAR(100) NOT NULL,
  address VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  hours VARCHAR(80) NOT NULL DEFAULT '10:00 AM – 08:00 PM',
  chairs TINYINT UNSIGNED NOT NULL DEFAULT 3,
  phone VARCHAR(20) DEFAULT NULL,
  description TEXT NOT NULL,
  services_json JSON DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  approval_status ENUM('PENDING', 'APPROVED', 'SUSPENDED') NOT NULL DEFAULT 'APPROVED',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_shops_owner (owner_user_id),
  KEY idx_shops_active_city (is_active, city),
  KEY idx_shops_approval (approval_status),
  KEY idx_shops_name (name),
  CONSTRAINT fk_shops_owner
    FOREIGN KEY (owner_user_id) REFERENCES users (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- appointments: prevents double booking at the DB level via active_slot_key.
-- MySQL allows multiple NULL values in a UNIQUE index:
--   - PENDING / CONFIRMED rows have a unique "shop_id|date|time" key.
--   - CANCELLED rows automatically become NULL, freeing that slot immediately.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_code VARCHAR(20) NOT NULL,
  shop_id INT UNSIGNED NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(15) NOT NULL,
  appointment_date DATE NOT NULL,
  start_time TIME NOT NULL,
  status ENUM('PENDING', 'CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  active_slot_key VARCHAR(64)
    GENERATED ALWAYS AS (
      IF(
        status <> 'CANCELLED',
        CONCAT(shop_id, '|', appointment_date, '|', start_time),
        NULL
      )
    ) VIRTUAL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_appointments_booking_code (booking_code),
  UNIQUE KEY uq_active_shop_slot (active_slot_key),
  KEY idx_appointments_shop_date (shop_id, appointment_date),
  KEY idx_appointments_status (status),
  CONSTRAINT fk_appointments_shop
    FOREIGN KEY (shop_id) REFERENCES shops (id)
    ON DELETE RESTRICT
    ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
