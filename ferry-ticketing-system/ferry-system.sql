-- ============================================================
-- Cebu Ferry Ticketing System — MySQL Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS ferry_system
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ferry_system;

-- OPERATORS
-- OPERATORS: one row for each ferry company. Routes connect to this table through operator_id.
CREATE TABLE operators (
CREATE TABLE operators (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    type ENUM('fastcraft','roro','overnight','mixed') NOT NULL,
    website VARCHAR(255) DEFAULT NULL
);

-- PORTS
-- PORTS: one row for each port and its city/province/pier location details.
CREATE TABLE ports (
CREATE TABLE ports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    province VARCHAR(100) NOT NULL,
    pier VARCHAR(50) DEFAULT NULL
);

-- ROUTES (origin → destination, operator, base fare, duration)
-- ROUTES: connects an origin port to a destination port and stores fare/duration/operator IDs.
CREATE TABLE routes (
CREATE TABLE routes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    operator_id INT NOT NULL,
    origin_port_id INT NOT NULL,
    destination_port_id INT NOT NULL,
    base_fare DECIMAL(10,2) NOT NULL,
    duration_hours DECIMAL(4,1) NOT NULL,
    FOREIGN KEY (operator_id) REFERENCES operators(id),
    FOREIGN KEY (origin_port_id) REFERENCES ports(id),
    FOREIGN KEY (destination_port_id) REFERENCES ports(id),
    UNIQUE KEY unique_route (operator_id, origin_port_id, destination_port_id)
);

-- SCHEDULES (departure times per route)
-- SCHEDULES: stores departure times; each schedule row belongs to one route.
CREATE TABLE schedules (
CREATE TABLE schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    route_id INT NOT NULL,
    departure_time TIME NOT NULL,
    FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE
);

-- USERS
-- USERS: stores login information and role. password_hash is a hash, not the readable password.
CREATE TABLE users (
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('passenger','admin') DEFAULT 'passenger',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- BOOKINGS
-- BOOKINGS: stores the customer's chosen trip, traveler counts, prices, and booking status.
CREATE TABLE bookings (
CREATE TABLE bookings (
    id VARCHAR(20) PRIMARY KEY,  -- e.g. BK1712345678901
    user_id INT DEFAULT NULL,
    passenger_name VARCHAR(100) NOT NULL,
    passenger_email VARCHAR(150) NOT NULL,
    route_id INT NOT NULL,
    schedule_id INT NOT NULL,
    departure_date DATE NOT NULL,
    seats JSON NOT NULL,          -- e.g. ["A1","A2"]
    passenger_count INT NOT NULL,
    regular_count INT UNSIGNED NOT NULL DEFAULT 1,
    child_count INT UNSIGNED NOT NULL DEFAULT 0,
    senior_count INT UNSIGNED NOT NULL DEFAULT 0,
    student_count INT UNSIGNED NOT NULL DEFAULT 0,
    child_ages JSON DEFAULT NULL,
    passenger_type ENUM('regular','student','senior') DEFAULT 'regular',
    discount_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(10,2) NOT NULL,
    status ENUM('Pending','Confirmed','Checked In') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (route_id) REFERENCES routes(id),
    FOREIGN KEY (schedule_id) REFERENCES schedules(id)
);

-- BOOKED SEATS (to prevent double-booking per route + date)
-- BOOKED_SEATS: one row reserves one seat for a route, schedule, date, and booking ID.
CREATE TABLE booked_seats (
CREATE TABLE booked_seats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    route_id INT NOT NULL,
    schedule_id INT NOT NULL,
    departure_date DATE NOT NULL,
    seat_label VARCHAR(10) NOT NULL,
    booking_id VARCHAR(20) NOT NULL,
    FOREIGN KEY (route_id) REFERENCES routes(id),
    FOREIGN KEY (schedule_id) REFERENCES schedules(id),
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    UNIQUE KEY unique_seat (route_id, schedule_id, departure_date, seat_label)
);

-- ============================================================
-- SEED DATA: the INSERT statements after this heading add starter/demo operators, ports, routes, and schedules.
-- SEED DATA
-- ============================================================

-- Operators
INSERT INTO operators (name, type, website) VALUES
('2GO Travel', 'overnight', 'https://travel.2go.com.ph'),
('Aleson Shipping Lines', 'mixed', 'https://alesonshipping.com'),
('Montenegro Shipping Lines', 'roro', NULL),
('Starlite Ferries', 'roro', 'https://starliteferries.com'),
('OceanJet', 'fastcraft', 'https://oceanjetonlinebooking.ph'),
('SuperCat', 'fastcraft', 'https://supercat.ph'),
('FastCat', 'roro', 'https://fastcat.ph'),
('Lite Ferries', 'roro', 'https://liteferries.com.ph'),
('Cokaliong Shipping Lines', 'roro', NULL),
('Trans-Asia Shipping Lines', 'roro', NULL),
('Weesam Express', 'fastcraft', NULL);

-- Ports (major hubs)
INSERT INTO ports (name, city, province, pier) VALUES
('Cebu Pier 1', 'Cebu City', 'Cebu', 'Pier 1'),
('Cebu Pier 3', 'Cebu City', 'Cebu', 'Pier 3'),
('Cebu Pier 4', 'Cebu City', 'Cebu', 'Pier 4'),
('Manila North Harbor', 'Manila', 'Metro Manila', 'North Harbor'),
('Batangas Port', 'Batangas City', 'Batangas', 'Sta. Clara'),
('Tagbilaran Port', 'Tagbilaran', 'Bohol', 'City Port'),
('Tubigon Port', 'Tubigon', 'Bohol', 'Municipal Port'),
('Dumaguete Port', 'Dumaguete', 'Negros Oriental', 'City Port'),
('Ormoc Port', 'Ormoc', 'Leyte', 'City Port'),
('Siquijor Port', 'Siquijor', 'Siquijor', 'Municipal Port'),
('Cagayan de Oro Port', 'Cagayan de Oro', 'Misamis Oriental', 'Macabalan'),
('Zamboanga Port', 'Zamboanga City', 'Zamboanga del Sur', 'City Port'),
('Isabela Port', 'Isabela', 'Basilan', 'City Port'),
('Bongao Port', 'Bongao', 'Tawi-Tawi', 'Municipal Port'),
('Surigao Port', 'Surigao City', 'Surigao del Norte', 'City Port'),
('Dapitan Port', 'Dapitan', 'Zamboanga del Norte', 'City Port'),
('Iloilo Port', 'Iloilo City', 'Iloilo', 'City Port'),
('Bacolod Port', 'Bacolod', 'Negros Occidental', 'BREDCO'),
('Caticlan Jetty', 'Malay', 'Aklan', 'Caticlan'),
('Calapan Port', 'Calapan', 'Oriental Mindoro', 'City Port'),
('Roxas Port', 'Roxas', 'Oriental Mindoro', 'Dangay'),
('Romblon Port', 'Romblon', 'Romblon', 'Municipal Port'),
('Matnog Port', 'Matnog', 'Sorsogon', 'Municipal Port'),
('Allen Port', 'Allen', 'Northern Samar', 'Municipal Port'),
('Liloan Port', 'Liloan', 'Southern Leyte', 'Municipal Port'),
('Lipata Port', 'Surigao City', 'Surigao del Norte', 'Lipata'),
('Maasin Port', 'Maasin', 'Southern Leyte', 'City Port'),
('Siargao Port', 'Dapa', 'Surigao del Norte', 'Dapa'),
('Nasipit Port', 'Nasipit', 'Agusan del Norte', 'Municipal Port'),
('Ozamiz Port', 'Ozamiz', 'Misamis Occidental', 'City Port'),
('Iligan Port', 'Iligan', 'Lanao del Norte', 'City Port'),
('Muelle Osmeña Wharf', 'Lapu-Lapu City', 'Cebu', 'Muelle Osmeña Wharf');

-- Routes (sample of 30+ routes)
-- 2GO Travel
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(1, 4, 1, 1650.00, 24.0),   -- Manila → Cebu
(1, 1, 4, 1650.00, 24.0),   -- Cebu → Manila
(1, 4, 11, 2200.00, 36.0),  -- Manila → Cagayan de Oro
(1, 4, 12, 2400.00, 42.0),  -- Manila → Zamboanga
(1, 4, 28, 2000.00, 28.0),  -- Manila → Siargao
(1, 1, 11, 1800.00, 11.0),  -- Cebu → Cagayan de Oro
(1, 1, 12, 2100.00, 16.0);  -- Cebu → Zamboanga

-- Aleson Shipping
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(2, 12, 13, 180.00, 1.5),   -- Zamboanga → Isabela
(2, 12, 14, 450.00, 6.0),   -- Zamboanga → Bongao
(2, 8, 16, 350.00, 3.0),    -- Dumaguete → Dapitan
(2, 8, 10, 200.00, 1.0);    -- Dumaguete → Siquijor

-- Montenegro Shipping
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(3, 8, 10, 180.00, 1.0),    -- Dumaguete → Siquijor
(3, 23, 24, 180.00, 1.5),   -- Matnog → Allen
(3, 25, 26, 350.00, 3.5),   -- Liloan → Lipata
(3, 12, 13, 170.00, 1.5);   -- Zamboanga → Lamitan (approx)

-- Starlite Ferries
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(4, 5, 20, 420.00, 2.5),    -- Batangas → Calapan
(4, 5, 19, 1300.00, 8.0),   -- Batangas → Caticlan
(4, 5, 21, 1300.00, 7.0),   -- Batangas → Roxas
(4, 21, 19, 690.00, 4.0),   -- Roxas → Caticlan
(4, 1, 15, 1400.00, 11.0),  -- Cebu → Surigao
(4, 1, 16, 1200.00, 9.0);   -- Cebu → Dapitan

-- OceanJet (fastcraft)
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(5, 1, 6, 1000.00, 2.0),    -- Cebu → Tagbilaran
(5, 1, 8, 1200.00, 4.5),    -- Cebu → Dumaguete
(5, 1, 9, 740.00, 3.0),     -- Cebu → Ormoc
(5, 8, 10, 300.00, 1.0);    -- Dumaguete → Siquijor

-- SuperCat
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(6, 1, 6, 650.00, 2.0),     -- Cebu → Tagbilaran
(6, 1, 9, 700.00, 3.0),     -- Cebu → Ormoc
(6, 5, 20, 380.00, 2.0);    -- Batangas → Calapan

-- FastCat
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(7, 1, 7, 438.00, 1.5),     -- Cebu → Tubigon
(7, 12, 13, 180.00, 1.5),   -- Zamboanga → Basilan
(7, 25, 26, 300.00, 3.0),   -- Liloan → Surigao
(7, 27, 15, 280.00, 2.5);   -- Maasin → Surigao

-- Lite Ferries
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(8, 1, 7, 380.00, 2.0),     -- Cebu → Tubigon
(8, 1, 6, 800.00, 2.5),     -- Cebu → Tagbilaran
(8, 5, 19, 1100.00, 8.0);   -- Batangas → Caticlan

-- Cokaliong
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(9, 1, 15, 900.00, 8.0),    -- Cebu → Surigao
(9, 1, 11, 1000.00, 10.0),  -- Cebu → Cagayan de Oro
(9, 1, 17, 850.00, 7.0),    -- Cebu → Iloilo
(9, 1, 8, 700.00, 5.0);     -- Cebu → Dumaguete

-- Trans-Asia
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(10, 1, 11, 950.00, 11.0),  -- Cebu → Cagayan de Oro
(10, 4, 1, 1500.00, 22.0);  -- Manila → Cebu (cargo/passenger)

-- Weesam Express
INSERT INTO routes (operator_id, origin_port_id, destination_port_id, base_fare, duration_hours) VALUES
(11, 1, 9, 680.00, 2.5),    -- Cebu → Ormoc
(11, 1, 8, 1100.00, 4.0),   -- Cebu → Dumaguete
(11, 12, 13, 160.00, 1.5),  -- Zamboanga → Isabela
(11, 18, 17, 450.00, 2.0);  -- Bacolod → Iloilo

-- Schedules (a few sample departure times per route)
INSERT INTO schedules (route_id, departure_time) VALUES
(1, '18:00:00'), (1, '20:00:00'),   -- 2GO Manila→Cebu
(2, '19:00:00'),                     -- 2GO Cebu→Manila
(7, '05:30:00'), (7, '08:00:00'), (7, '11:30:00'), (7, '14:00:00'), (7, '17:30:00'), -- OceanJet Cebu→Tagbilaran
(13, '05:10:00'), (13, '08:30:00'), (13, '13:00:00'), (13, '16:00:00'), -- FastCat Cebu→Tubigon
(14, '09:45:00'), (14, '15:00:00'), -- Aleson Zamboanga→Isabela
(15, '06:00:00'), (15, '08:30:00'), (15, '11:00:00'), (15, '13:30:00'); -- Montenegro Dumaguete→Siquijor

-- Default admin user (password: admin123, hashed with PHP password_hash)
INSERT INTO users (name, email, password_hash, role) VALUES
('Port Administrator', 'admin@sailvisayas.ph', '$2y$12$nqYVhSL3k1BMoN/hvPFLMOMwbsEkepR/YVQQMLLqOzbqmQV7nqopS', 'admin');
-- Demo login: admin@sailvisayas.ph / admin123. Change this password before hosting publicly.