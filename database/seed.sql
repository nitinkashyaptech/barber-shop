-- ============================================================================
-- BarberBook — Sample Shop & Appointment Seed Data (Development / MVP)
-- Run database/seed_owners.php FIRST so owner accounts exist with real
-- bcrypt password hashes generated via PHP password_hash().
-- ============================================================================

USE barberbook;

-- 1. Seed the 3 sample Aligarh shops (linked by owner email)
INSERT IGNORE INTO shops (
  id, owner_user_id, name, area, address, city, hours, chairs, phone,
  description, services_json, image_url, is_active
)
SELECT
  1, u.id,
  'Royal Hair Studio',
  'Civil Lines',
  'Opposite Abdullah College Road, Civil Lines',
  'Aligarh',
  '10:00 AM – 08:00 PM',
  4,
  '+91 98000 11201',
  'Refined haircuts, hot-towel straight-razor shaves, and beard sculpting in a calm walnut-and-brass grooming lounge.',
  JSON_ARRAY('Precision Haircut', 'Skin Fade', 'Hot-Towel Shave', 'Beard Sculpting'),
  './assets/royal-hair-studio.jpg',
  1
FROM users u WHERE u.email = 'owner.royal@barberbook.local'
LIMIT 1;

INSERT IGNORE INTO shops (
  id, owner_user_id, name, area, address, city, hours, chairs, phone,
  description, services_json, image_url, is_active
)
SELECT
  2, u.id,
  'Classic Cuts',
  'Ramghat Road',
  'Near Kishanpur Tiraha, Ramghat Road',
  'Aligarh',
  '10:00 AM – 08:00 PM',
  3,
  '+91 98000 11202',
  'Traditional scissor cuts and clean modern tapers delivered by experienced neighborhood barbers with punctual slot timing.',
  JSON_ARRAY('Classic Scissor Cut', 'Buzz & Taper', 'Clean Shave', 'Head Massage'),
  './assets/classic-cuts.jpg',
  1
FROM users u WHERE u.email = 'owner.classic@barberbook.local'
LIMIT 1;

INSERT IGNORE INTO shops (
  id, owner_user_id, name, area, address, city, hours, chairs, phone,
  description, services_json, image_url, is_active
)
SELECT
  3, u.id,
  'Style Hub',
  'Center Point',
  'First Floor, Marris Road Crossing, Center Point',
  'Aligarh',
  '10:00 AM – 08:00 PM',
  5,
  '+91 98000 11203',
  'Minimalist contemporary studio focused on structured fades, texture styling, and crisp beard line-ups without waiting room delays.',
  JSON_ARRAY('Textured Crop', 'Mid & Low Fade', 'Beard Line-Up', 'Wash & Style'),
  './assets/style-hub.jpg',
  1
FROM users u WHERE u.email = 'owner.stylehub@barberbook.local'
LIMIT 1;

-- 2. Sample appointments (relative to current date so dashboard looks active)
INSERT IGNORE INTO appointments (booking_code, shop_id, customer_name, customer_phone, appointment_date, start_time, status)
VALUES
  ('BB-1001', 1, 'Siddharth Tiwari', '9876543210', CURDATE(), '12:00:00', 'CONFIRMED'),
  ('BB-1002', 1, 'Faizan Khan', '9811223344', CURDATE(), '16:00:00', 'PENDING'),
  ('BB-1003', 1, 'Ankit Sharma', '9897012345', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '11:00:00', 'CONFIRMED'),
  ('BB-1004', 1, 'Mohit Garg', '9756443322', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '15:00:00', 'PENDING'),
  ('BB-1005', 1, 'Deepak Yadav', '9927112299', DATE_ADD(CURDATE(), INTERVAL 2 DAY), '17:00:00', 'CANCELLED'),
  ('BB-2001', 2, 'Zeeshan Ali', '9837001122', CURDATE(), '14:00:00', 'CONFIRMED'),
  ('BB-2002', 2, 'Harsh Chauhan', '9719223311', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00', 'PENDING'),
  ('BB-3001', 3, 'Kabir Mehta', '9897887766', CURDATE(), '18:00:00', 'CONFIRMED'),
  ('BB-3002', 3, 'Tarun Bansal', '9917334455', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '13:00:00', 'PENDING');
