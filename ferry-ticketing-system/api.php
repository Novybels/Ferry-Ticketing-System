<?php
// BEGINNER GUIDE: This is the PHP API used by the whole website.
// The browser sends requests here; PHP validates them, communicates with MySQL,
// and sends JSON data back to JavaScript. The ?action= value selects an operation.
// ============================================================
// api.php — Single-entry API for Cebu Ferry Ticketing System
// ============================================================

// Tell the browser that responses from this endpoint contain JSON, not a full HTML page.
header('Content-Type: application/json');
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// A browser may send an OPTIONS preflight request before AJAX; no database work is required for it.
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

// Start or resume the visitor's PHP session so login details can be remembered between requests.
session_start();
session_start();

// --- DATABASE CONFIG ---
// These settings identify the local MySQL server, database, and account used by this project.
$host = 'localhost';
$host = 'localhost';
$dbname = 'ferry_system';
$user = 'root';
$pass = ''; // change if needed

// PDO is PHP's database connection object. Exception mode makes failures catchable,
// and associative fetch mode returns rows as column-name/value pairs.
try {
    $pdo = new PDO
try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    echo json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]);
    exit;
}

// --- HELPERS ---
// Read JSON request data first; use ordinary form fields as a fallback.
function input() {
function input() {
    return json_decode(file_get_contents('php://input'), true) ?: $_POST;
}

// Set the HTTP status, convert the response to JSON, print it, and stop processing.
function respond($data, $code = 200) {
function respond($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

// Block actions that require a signed-in passenger or administrator.
function requireLogin() {
function requireLogin() {
    if (empty($_SESSION['user_id'])) {
        respond(['error' => 'Not authenticated'], 401);
    }
}

// Require both a valid login session and the exact admin role.
function requireAdmin() {
function requireAdmin() {
    requireLogin();
    if (($_SESSION['role'] ?? '') !== 'admin') {
        respond(['error' => 'Admin access required'], 403);
    }
}

// Decide the applicable discount percentage from the ferry operator, passenger type, and child age.
function passengerDiscountPercent($operator, $category, $childAge = null) {
function passengerDiscountPercent($operator, $category, $childAge = null) {
    $name = strtolower((string)$operator);

    // RA 11314: 20% on domestic regular fares for qualified enrolled students.
    if ($category === 'students') return 20;

    // RA 9994: 20% senior-citizen discount on the stored base fare.
    // The current routes table does not itemize VAT separately.
    if ($category === 'seniors') return 20;

    if ($category !== 'children' || !is_numeric($childAge)) return 0;
    $age = (int)$childAge;

    // Operator-published child rates. Do not infer a discount outside
    // the operator's published age band.
    if (strpos($name, 'cokaliong') !== false) {
        if ($age <= 2) return 100;
        if ($age <= 11) return 50;
    }
    if (strpos($name, 'supercat') !== false && $age >= 3 && $age <= 11) return 50;
    if (strpos($name, 'montenegro') !== false && $age >= 3 && $age <= 7) return 50;

    if (strpos($name, 'fastcat') !== false) {
        if ($age <= 3) return 100;
        if ($age >= 4 && $age <= 7) return 20;
    }

    // Other carriers publish age/height-specific, ticket-office-only,
    // or unquantified child rates. Their percentage is not guessed here.
    return 0;
}

// Apply the discount percentage to one passenger's base fare and return the amount payable.
function passengerFare($operator, $category, $baseFare, $childAge = null) {
function passengerFare($operator, $category, $baseFare, $childAge = null) {
    $discount = passengerDiscountPercent($operator, $category, $childAge);
    $fare = round((float)$baseFare * (1 - ($discount / 100)), 2);

    // SuperCat publishes a flat PHP 25 infant fee for ages 1-2.
    if ($category === 'children' && stripos((string)$operator, 'supercat') !== false &&
        (int)$childAge === 2) {
        $fare = 25.00;
    }

    return $fare;
}

// --- ROUTER ---
// Read which API action the browser requested, such as ports, routes, login, or create_booking.
$action = $_GET['action'] ?? '';
$action = $_GET['action'] ?? '';

switch ($action) {

    // ========== AUTH ==========
    // SIGN UP: validate the form, hash its password, save the user, and start a session.
    case 'signup':
    case 'signup':
        // Collect all submitted values into one associative array.
        $data = input();
        $data = input();
        $name = trim($data['name'] ?? '');
        $email = strtolower(trim($data['email'] ?? ''));
        $password = $data['password'] ?? '';

        // Reject invalid name, email, or password values before attempting to insert a user.
        if (strlen($name) < 2) respond(['error' => 'Name too short'], 400);
        if (strlen($name) < 2) respond(['error' => 'Name too short'], 400);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) respond(['error' => 'Invalid email'], 400);
        if (strlen($password) < 6 || !preg_match('/[a-zA-Z]/', $password) || !preg_match('/\d/', $password)) {
            respond(['error' => 'Password must be ≥6 chars with letter and number'], 400);
        }

        // Check for an existing email. The ? is a placeholder filled separately by execute().
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute([$email]);
        if ($stmt->fetch()) respond(['error' => 'Email already registered'], 409);

        // Store a one-way password hash rather than saving the original readable password.
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, "passenger")');
        $stmt->execute([$name, $email, $hash]);
        $userId = $pdo->lastInsertId();

        // Save the user's ID, role, name, and email in the session so the account is signed in.
        $_SESSION['user_id'] = $userId;
        $_SESSION['user_id'] = $userId;
        $_SESSION['role'] = 'passenger';
        $_SESSION['name'] = $name;
        $_SESSION['email'] = $email;
        respond(['success' => true, 'user' => ['id' => $userId, 'name' => $name, 'email' => $email, 'role' => 'passenger']]);
        break;

    // LOGIN: find the account and verify the submitted password against its saved hash.
    case 'login':
    case 'login':
        $data = input();
        $email = strtolower(trim($data['email'] ?? ''));
        $password = $data['password'] ?? '';

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ?');
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        // Reject both an unknown email and an incorrect password without revealing which one was wrong.
        if (!$user || !password_verify($password, $user['password_hash'])) {
        if (!$user || !password_verify($password, $user['password_hash'])) {
            respond(['error' => 'Invalid email or password'], 401);
        }

        $_SESSION['user_id'] = $user['id'];
        $_SESSION['role'] = $user['role'];
        $_SESSION['name'] = $user['name'];
        $_SESSION['email'] = $user['email'];
        respond(['success' => true, 'user' => [
            'id' => $user['id'], 'name' => $user['name'],
            'email' => $user['email'], 'role' => $user['role']
        ]]);
        break;

    // LOGOUT: delete the active session so the browser is no longer authenticated.
    case 'logout':
    case 'logout':
        session_destroy();
        respond(['success' => true]);
        break;

    // CURRENT USER: return the current session user for navigation and page-access checks.
    case 'me':
    case 'me':
        if (empty($_SESSION['user_id'])) respond(['user' => null]);
        respond(['user' => [
            'id' => $_SESSION['user_id'], 'name' => $_SESSION['name'],
            'email' => $_SESSION['email'], 'role' => $_SESSION['role']
        ]]);
        break;

    // ========== ROUTES & SCHEDULES ==========
    // Return ferry operators so JavaScript can create the operator filter options.
    case 'operators':
    case 'operators':
        $stmt = $pdo->query('SELECT id, name, type FROM operators ORDER BY name');
        respond($stmt->fetchAll());
        break;

    // Return ports so JavaScript can fill the origin and destination dropdowns.
    case 'ports':
    case 'ports':
        $stmt = $pdo->query('SELECT id, name, city, province, pier FROM ports ORDER BY name');
        respond($stmt->fetchAll());
        break;

    // ROUTES: return route, company, port, fare, duration, and departure-schedule information.
    case 'routes':
    case 'routes':
        $operatorId = $_GET['operator_id'] ?? null;
        $originId = $_GET['origin_port_id'] ?? null;
        $destId = $_GET['destination_port_id'] ?? null;

        // Return route and schedule rows together so the booking page can
        // render journeys from one request instead of one request per route.
        $sql = 'SELECT r.id, r.origin_port_id, r.destination_port_id,
                       r.base_fare, r.duration_hours,
                       o.name AS operator, o.type AS operator_type,
                       p1.name AS origin, p1.city AS origin_city,
                       p2.name AS destination, p2.city AS destination_city,
                       s.id AS schedule_id, s.departure_time
                FROM routes r
                JOIN operators o ON o.id = r.operator_id
                JOIN ports p1 ON p1.id = r.origin_port_id
                JOIN ports p2 ON p2.id = r.destination_port_id
                LEFT JOIN schedules s ON s.route_id = r.id
                WHERE 1=1';
        // Store query values separately from the SQL text; this keeps user input in prepared placeholders.
        $params = [];
        $params = [];
        if ($operatorId) { $sql .= ' AND r.operator_id = ?'; $params[] = $operatorId; }
        if ($originId)   { $sql .= ' AND r.origin_port_id = ?'; $params[] = $originId; }
        if ($destId)     { $sql .= ' AND r.destination_port_id = ?'; $params[] = $destId; }
        $sql .= ' ORDER BY o.name, p1.name, p2.name, s.departure_time';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        respond($stmt->fetchAll());
        break;

    // Return departure times for one route ID.
    case 'schedules':
    case 'schedules':
        $routeId = $_GET['route_id'] ?? 0;
        $stmt = $pdo->prepare('SELECT id, departure_time FROM schedules WHERE route_id = ? ORDER BY departure_time');
        $stmt->execute([$routeId]);
        respond($stmt->fetchAll());
        break;

    // ========== BOOKINGS ==========
    // CREATE BOOKING: validate the trip, travelers, child ages, departure, fares, and seats before saving.
    case 'create_booking':
    case 'create_booking':
        requireLogin();
        $data = input();

        // Read the submitted booking values. Cast ID/count fields to integers for reliable comparisons.
        $routeId       = (int)($data['route_id'] ?? 0);
        $routeId       = (int)($data['route_id'] ?? 0);
        $scheduleId    = (int)($data['schedule_id'] ?? 0);
        $departureDate = $data['departure_date'] ?? '';
        $seats         = $data['seats'] ?? [];
        $paxCount      = (int)($data['passenger_count'] ?? 0);
        $childCount    = (int)($data['child_count'] ?? 0);
        $seniorCount   = (int)($data['senior_count'] ?? 0);
        $studentCount  = (int)($data['student_count'] ?? 0);

        // Backward compatibility: older booking pages called regular passengers
        // "adults" and submitted adult_count instead of regular_count. If neither
        // key is present, infer regulars as the remaining passenger count.
        // Accept adult_count from older versions when regular_count is not supplied.
        $regularCount = (int)($data['regular_count']
        $regularCount = (int)($data['regular_count']
            ?? $data['adult_count']
            ?? max(0, $paxCount - $childCount - $seniorCount - $studentCount));
        $discountIdConfirmed = !empty($data['discount_id_confirmed']);
        $childAges     = $data['child_ages'] ?? [];
        $paxType       = $data['passenger_type'] ?? 'regular';
        $total         = (float)($data['total_amount'] ?? 0);
        $name          = trim($data['passenger_name'] ?? $_SESSION['name']);
        $email         = trim($data['passenger_email'] ?? $_SESSION['email']);

        // Stop immediately if a required trip ID, schedule ID, seat list, or passenger total is missing.
        if (!$routeId || !$scheduleId || empty($seats) || $paxCount < 1) {
        if (!$routeId || !$scheduleId || empty($seats) || $paxCount < 1) {
            respond(['error' => 'Missing booking data'], 400);
        }
        // The four category counts must be non-negative and add up exactly to passenger_count.
        if ($regularCount < 0 || $childCount < 0 || $seniorCount < 0 || $studentCount < 0 ||
        if ($regularCount < 0 || $childCount < 0 || $seniorCount < 0 || $studentCount < 0 ||
            $paxCount !== ($regularCount + $childCount + $seniorCount + $studentCount)) {
            respond([
                'error' => 'Traveler counts do not match the passenger total',
                'details' => [
                    'passenger_count' => $paxCount,
                    'regular_count' => $regularCount,
                    'child_count' => $childCount,
                    'senior_count' => $seniorCount,
                    'student_count' => $studentCount
                ]
            ], 400);
        }
        // Require confirmation that eligible Senior/Student passengers can show proof of eligibility.
        if (($seniorCount > 0 || $studentCount > 0) && !$discountIdConfirmed) {
        if (($seniorCount > 0 || $studentCount > 0) && !$discountIdConfirmed) {
            respond(['error' => 'Confirm that valid Senior/Student eligibility documents will be presented'], 400);
        }
        // Require one age entry for every child and validate each age as a whole number in the allowed range.
        if (!is_array($childAges) || count($childAges) !== $childCount) {
        if (!is_array($childAges) || count($childAges) !== $childCount) {
            respond(['error' => 'Please provide an age for every child passenger'], 400);
        }
        // Calculate every child's fare separately because their ages may change the discount.
        foreach ($childAges as $age) {
        foreach ($childAges as $age) {
            if (!is_numeric($age) || (int)$age < 2 || (int)$age > 11 || (string)(int)$age !== (string)$age) {
                respond(['error' => 'Child ages must be whole numbers from 2 to 11'], 400);
            }
        }
        if (count($seats) !== $paxCount) {
            respond(['error' => 'Seat count mismatch'], 400);
        }

        // --- NEW: Validate departure date is not in the past ---
        // Make sure the date uses the expected YYYY-MM-DD format before asking MySQL for the schedule.
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $departureDate)) {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $departureDate)) {
            respond(['error' => 'Invalid departure date format'], 400);
        }
        // Look up schedule time to build a full datetime
        // Load the selected departure time, base fare, and operator from the database.
        $stmtSched = $pdo->prepare('SELECT s.departure_time, r.base_fare, o.name AS operator
        $stmtSched = $pdo->prepare('SELECT s.departure_time, r.base_fare, o.name AS operator
            FROM schedules s
            JOIN routes r ON r.id = s.route_id
            JOIN operators o ON o.id = r.operator_id
            WHERE s.id = ? AND r.id = ?');
        $stmtSched->execute([$scheduleId, $routeId]);
        $schedRow = $stmtSched->fetch();
        if (!$schedRow) respond(['error' => 'Invalid schedule'], 400);

        // Combine the chosen date and departure time into a timestamp so past sailings can be rejected.
        $departureDateTime = strtotime($departureDate . ' ' . $schedRow['departure_time']);
        $departureDateTime = strtotime($departureDate . ' ' . $schedRow['departure_time']);
        if ($departureDateTime === false) {
            respond(['error' => 'Invalid departure date/time'], 400);
        }
        if ($departureDateTime < (time() - 60)) { // 60s grace for clock drift
            respond(['error' => 'Departure time has already passed. Please pick a later sailing.'], 400);
        }

        // The server calculates the amount independently instead of trusting the total sent by JavaScript.
        // Recalculate fares on the server so the submitted total cannot
        // Recalculate fares on the server so the submitted total cannot
        // override the operator/category discount rules.
        $baseFare = (float)$schedRow['base_fare'];
        $operator = $schedRow['operator'];
        $fareSubtotal = 0;
        $discountTotal = 0;

        // Calculate one fare for every Regular passenger.
        for ($i = 0; $i < $regularCount; $i++) {
        for ($i = 0; $i < $regularCount; $i++) {
            $fare = passengerFare($operator, 'regulars', $baseFare);
            $fareSubtotal += $fare;
            $discountTotal += round($baseFare - $fare, 2);
        }
        foreach ($childAges as $age) {
            $fare = passengerFare($operator, 'children', $baseFare, (int)$age);
            $fareSubtotal += $fare;
            $discountTotal += round($baseFare - $fare, 2);
        }
        // Calculate one fare for each Senior passenger.
        for ($i = 0; $i < $seniorCount; $i++) {
        for ($i = 0; $i < $seniorCount; $i++) {
            $fare = passengerFare($operator, 'seniors', $baseFare);
            $fareSubtotal += $fare;
            $discountTotal += round($baseFare - $fare, 2);
        }
        // Calculate one fare for each Student passenger.
        for ($i = 0; $i < $studentCount; $i++) {
        for ($i = 0; $i < $studentCount; $i++) {
            $fare = passengerFare($operator, 'students', $baseFare);
            $fareSubtotal += $fare;
            $discountTotal += round($baseFare - $fare, 2);
        }

        // Add the terminal fee per passenger, then compare the server total with the browser's submitted total.
        $terminalFeeTotal = round(25 * $paxCount, 2);
        $terminalFeeTotal = round(25 * $paxCount, 2);
        $expectedTotal = round($fareSubtotal + $terminalFeeTotal, 2);
        if (abs($total - $expectedTotal) > 0.02) {
            respond(['error' => 'The fare total changed. Please return to the trip search and review the latest fare.'], 400);
        }
        $total = $expectedTotal;

        // Check whether a requested seat is already booked for this route, schedule, and date.
        // The later transaction keeps the booking row and its seat rows consistent.
        // Check seat availability
        $placeholders = implode(',', array_fill(0, count($seats), '?'));
        $stmt = $pdo->prepare("SELECT seat_label FROM booked_seats
            WHERE route_id = ? AND schedule_id = ? AND departure_date = ? AND seat_label IN ($placeholders)");
        $stmt->execute(array_merge([$routeId, $scheduleId, $departureDate], $seats));
        if ($stmt->fetch()) respond(['error' => 'One or more seats are already taken'], 409);

        $bookingId = 'BK' . time() . rand(100, 999);

        // Start a transaction: all inserts succeed together, or they are all rolled back.
        $pdo->beginTransaction();
        $pdo->beginTransaction();
        try {
            // Insert the main booking record, including its owner, trip, traveler counts, fare, and status.
            $stmt = $pdo->prepare('INSERT INTO bookings
            $stmt = $pdo->prepare('INSERT INTO bookings
                (id, user_id, passenger_name, passenger_email, route_id, schedule_id,
                 departure_date, seats, passenger_count, regular_count, child_count, senior_count,
                 student_count, child_ages, passenger_type, discount_total, total_amount, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "Confirmed")');
            $stmt->execute([
                $bookingId, $_SESSION['user_id'], $name, $email,
                $routeId, $scheduleId, $departureDate, json_encode($seats),
                $paxCount, $regularCount, $childCount, $seniorCount, $studentCount,
                json_encode(array_map('intval', $childAges)), $paxType,
                round($discountTotal, 2), $total
            ]);

            // Insert one row for every seat selected by the passenger.
            $seatStmt = $pdo->prepare('INSERT INTO booked_seats
            $seatStmt = $pdo->prepare('INSERT INTO booked_seats
                (route_id, schedule_id, departure_date, seat_label, booking_id)
                VALUES (?, ?, ?, ?, ?)');
            foreach ($seats as $seat) {
                $seatStmt->execute([$routeId, $scheduleId, $departureDate, $seat, $bookingId]);
            }

            // Both the booking and seat inserts succeeded, so save the transaction permanently.
            $pdo->commit();
            $pdo->commit();
            respond(['success' => true, 'booking_id' => $bookingId]);
        } catch (Exception $e) {
            // If any insert failed, undo all database changes from this transaction.
            $pdo->rollBack();
            $pdo->rollBack();
            respond(['error' => 'Booking failed: ' . $e->getMessage()], 500);
        }
        break;

    // Return the seat labels already reserved for one selected sailing.
    case 'booked_seats':
    case 'booked_seats':
        $routeId = $_GET['route_id'] ?? 0;
        $scheduleId = $_GET['schedule_id'] ?? 0;
        $date = $_GET['departure_date'] ?? '';
        $stmt = $pdo->prepare('SELECT seat_label FROM booked_seats
            WHERE route_id = ? AND schedule_id = ? AND departure_date = ?');
        $stmt->execute([$routeId, $scheduleId, $date]);
        respond(array_column($stmt->fetchAll(), 'seat_label'));
        break;

    // PRIVATE BOOKING HISTORY: return only the bookings owned by the signed-in session user.
    case 'my_bookings':
    case 'my_bookings':
        requireLogin();
        $stmt = $pdo->prepare('SELECT b.*, r.base_fare, r.duration_hours,
            o.name AS operator, p1.name AS origin, p2.name AS destination,
            s.departure_time
            FROM bookings b
            JOIN routes r ON r.id = b.route_id
            JOIN operators o ON o.id = r.operator_id
            JOIN ports p1 ON p1.id = r.origin_port_id
            JOIN ports p2 ON p2.id = r.destination_port_id
            JOIN schedules s ON s.id = b.schedule_id
            WHERE b.user_id = ? ORDER BY b.created_at DESC');
        $stmt->execute([$_SESSION['user_id']]);
        respond($stmt->fetchAll());
        break;

    // PRIVATE TICKET DETAILS: return this ticket only if it belongs to the current signed-in user.
    case 'booking_detail':
    case 'booking_detail':
        requireLogin();
        $id = $_GET['id'] ?? '';
        // Ticket details are private: only the booking owner can view the ticket.
        // Admin-wide booking access remains available through admin-only endpoints.
        $stmt = $pdo->prepare('SELECT b.*, r.base_fare, r.duration_hours,
            o.name AS operator, p1.name AS origin, p2.name AS destination,
            s.departure_time
            FROM bookings b
            JOIN routes r ON r.id = b.route_id
            JOIN operators o ON o.id = r.operator_id
            JOIN ports p1 ON p1.id = r.origin_port_id
            JOIN ports p2 ON p2.id = r.destination_port_id
            JOIN schedules s ON s.id = b.schedule_id
            WHERE b.id = ? AND b.user_id = ?');
        $stmt->execute([$id, $_SESSION['user_id']]);
        $booking = $stmt->fetch();
        if (!$booking) respond(['error' => 'Booking not found'], 404);
        respond($booking);
        break;

    // ========== ADMIN ==========
    // ADMIN BOOKING LIST: this returns every user's bookings, so require the admin role first.
    case 'admin_bookings':
    case 'admin_bookings':
        requireAdmin();
        $stmt = $pdo->query('SELECT b.*, u.name AS user_name,
            o.name AS operator, p1.name AS origin, p2.name AS destination
            FROM bookings b
            LEFT JOIN users u ON u.id = b.user_id
            JOIN routes r ON r.id = b.route_id
            JOIN operators o ON o.id = r.operator_id
            JOIN ports p1 ON p1.id = r.origin_port_id
            JOIN ports p2 ON p2.id = r.destination_port_id
            ORDER BY b.created_at DESC');
        respond($stmt->fetchAll());
        break;

    // Change one booking status to Checked In after the administrator confirms check-in.
    case 'admin_checkin':
    case 'admin_checkin':
        requireAdmin();
        $data = input();
        $id = $data['booking_id'] ?? '';
        $stmt = $pdo->prepare('UPDATE bookings SET status = "Checked In" WHERE id = ?');
        $stmt->execute([$id]);
        respond(['success' => true]);
        break;

    // Remove the booking and the matching seat reservations in the same transaction.
    case 'admin_delete_booking':
    case 'admin_delete_booking':
        requireAdmin();
        $data = input();
        $id = $data['booking_id'] ?? '';
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('DELETE FROM booked_seats WHERE booking_id = ?');
            $stmt->execute([$id]);
            $stmt = $pdo->prepare('DELETE FROM bookings WHERE id = ?');
            $stmt->execute([$id]);
            $pdo->commit();
            respond(['success' => true]);
        } catch (Exception $e) {
            $pdo->rollBack();
            respond(['error' => $e->getMessage()], 500);
        }
        break;

    default:
        respond(['error' => 'Unknown action'], 404);
}