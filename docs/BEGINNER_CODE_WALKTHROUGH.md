# Sail Visayas — Beginner Code Walkthrough

This guide explains how the project files connect. Explanatory comments have also been added directly to the PHP, JavaScript, HTML, CSS, and SQL source files.

> Comments focus on meaningful statements and groups of related lines. Blank lines, braces, closing tags, and punctuation are not repeated in comments because doing so would clutter the code without explaining another operation. The third-party minified QRCode library is intentionally left unchanged.

## 1. The application in one picture

1. **HTML** provides the page structure: forms, buttons, navigation, and empty containers.
2. **CSS** controls appearance: spacing, colors, responsive layout, active buttons, seats, and ticket styling.
3. **JavaScript** responds to user actions, updates the page, and sends requests to the backend.
4. **PHP (`api.php`)** validates requests, manages login sessions, applies fare rules, and runs database queries.
5. **MySQL** stores accounts, ferry operators, ports, routes, schedules, bookings, and reserved seats.

The browser does not connect directly to MySQL. It sends a request to PHP. PHP checks the request, runs the necessary SQL query, and returns JSON. JavaScript uses that JSON to update the page.

## 2. Follow one booking through the system

### Step A — Search for a trip
- `book.html` contains the origin, destination, date, traveler counters, filters, sorting buttons, and an empty results container.
- `js/booking.js` requests port and route data using `api.php?action=ports` and `api.php?action=routes`.
- PHP returns JSON arrays. JavaScript uses those arrays to fill the dropdowns and create trip cards.
- `js/fare-rules.js` calculates the fare for each traveler category and the terminal fee.
- The Recommended, Cheapest, and Fastest buttons reorder the trip cards.

### Step B — Select passengers and seats
- The traveler counters keep separate values for Regulars, Children, Seniors, and Students.
- Each child needs an age because some configured operator rules depend on age.
- When Book Now is selected, `booking.js` saves the chosen trip and passenger details as JSON in the browser's `sessionStorage`, using the key `ferryDraft`.
- `seat-selection.html` loads `js/fare-rules.js` before `js/seat.js`, so the seat page can use the same fare calculator.
- `seat.js` restores `ferryDraft`, checks the counts, recalculates fares, asks PHP which seats are already reserved, and draws the seat map.

### Step C — Confirm and save
- When Confirm is clicked, `seat.js` sends a JSON request to `api.php?action=create_booking`.
- PHP checks login, passenger counts, child ages, departure date/time, fare total, and seat availability.
- PHP uses a database transaction. It inserts the booking and the seat rows together; if a write fails, it rolls back the transaction.
- The browser is redirected to `confirmation.html?id=...`.

### Step D — Show the ticket
- `js/qr.js` reads the booking ID from the URL and requests `api.php?action=booking_detail&id=...`.
- PHP only returns ticket details if the booking belongs to the signed-in user.
- `qr.js` renders the boarding pass, creates a QR code using the local QRCode.js library, and supports printing or PNG export.

## 3. PHP backend — `api.php`

This is the server entry point for account, route, schedule, booking, ticket, and administrator actions.

### Connection and helper functions
- The `header(...)` calls tell the browser that the response is JSON and specify the allowed request methods/headers.
- The OPTIONS check handles a browser preflight request without running a database operation.
- `session_start()` restores the visitor's PHP session. The session holds the current user ID, role, name, and email.
- The database settings identify the local MySQL server, database, and account.
- `new PDO(...)` creates the database connection. Exception mode makes failures catchable; associative fetch mode returns each database row as column-name/value pairs.
- `input()` reads JSON request data, with a normal form-data fallback.
- `respond($data, $code)` sets the HTTP status, converts the data to JSON, prints it, and stops the PHP script.
- `requireLogin()` blocks requests without a signed-in user.
- `requireAdmin()` first checks login, then requires the session role to be `admin`.
- `passengerDiscountPercent()` selects a configured percentage from operator, category, and child age.
- `passengerFare()` applies the percentage to one passenger's base fare and handles the configured flat child fare.

### API actions inside the switch statement

| Action | Purpose |
|---|---|
| `signup` | Validates a new account, hashes its password, inserts the user, and starts a session. |
| `login` | Finds the account, verifies the password hash, and stores the account details in the session. |
| `logout` | Destroys the current session. |
| `me` | Returns the current session user, or `user: null` for a guest. |
| `operators` | Returns ferry operators for the search interface. |
| `ports` | Returns ports for the origin and destination dropdowns. |
| `routes` | Returns route, operator, port, fare, duration, and schedule information. |
| `schedules` | Returns departure times for one route. |
| `create_booking` | Validates and stores the booking and its seats. |
| `booked_seats` | Returns occupied seats for a selected sailing date. |
| `my_bookings` | Returns only the signed-in user's booking history. |
| `booking_detail` | Returns a ticket only to its booking owner. |
| `admin_bookings` | Returns all bookings after the admin-role check. |
| `admin_checkin` | Changes a booking status to Checked In. |
| `admin_delete_booking` | Deletes one booking and its seat records together. |

### Important database patterns
- `$pdo->prepare('... WHERE id = ?')` creates a prepared statement. The question mark is a placeholder; the real value is supplied separately using `execute([...])`.
- Prepared statements keep user-provided values separate from SQL code.
- `fetch()` reads one matching row; `fetchAll()` reads all matching rows.
- `beginTransaction()`, `commit()`, and `rollBack()` make the booking insert and seat inserts an all-or-nothing operation.
- `$_SESSION['user_id']` identifies the signed-in account. The private booking-history and ticket queries use it to limit which rows the account can read.

## 4. JavaScript files and their main functions

### `js/main.js` — shared site behaviour
- Defines `window.API`, the URL other scripts use to contact PHP.
- Removes old Manifest navigation markup.
- `loadUserMenu()` calls the `me` action and displays Login/Sign Up or the signed-in account menu.
- The Admin link is created only when the server reports the user's role as `admin`.
- The logout listener calls the logout action.
- The pier-guide listener opens and closes the guide.
- `renderVesselStatus()` builds the demonstration status panel. Those names/statuses are sample display data, not a live tracking connection.
- The final navigation loop highlights the link for the current HTML file.

### `js/auth.js` — login and registration
- Checks whether the browser already has a valid session and redirects signed-in users.
- `showError()` and `showSuccess()` display form feedback.
- `redirectAfterAuth()` returns the visitor to the requested page or the home page.
- The tab listener switches between Login and Sign Up.
- The login submit handler checks basic fields, then sends credentials to the PHP login action.
- The sign-up submit handler checks name, email, password length, letters, numbers, and confirmation before calling the PHP signup action.
- PHP repeats the important checks. Browser validation is for convenience, not security.

### `js/booking.js` — trip search and booking preparation
- Keeps route data, port data, traveler counts, child ages, date, sort mode, and active filters in variables.
- `getLocalDateString()` formats a date as year-month-day using the local calendar.
- `formatTime12hr()` changes a 24-hour time into AM/PM display.
- `loadPorts()` fills the origin and destination dropdowns.
- `updateLapuLapuRouteNote()` shows a note for the Lapu-Lapu/Pier 3 pairing.
- `loadRoutes()` loads route data. It supports the current joined route/schedule response and older APIs that need separate schedule requests.
- `generateDateTabs()` creates date shortcut buttons.
- Traveler counter handlers update each category and the child-age list.
- `getTotalTravelers()` adds the four categories to get the seat count.
- `formatTravelerSummary()` creates a readable passenger description.
- `renderChildAgeInputs()` creates an age selector for each child.
- `syncActiveFilters()` reads the checked time, operator, and price filters.
- `updateSortPresentation()` highlights the selected sort button and updates its status text.
- `sortVisibleJourneyCards()` reorders cards already present in the page.
- `renderResults()` filters route data, applies time filtering, calculates fare totals, sorts matching trips, and renders the cards.
- The Book Now handler checks traveler information, calculates prices, saves the temporary draft, and opens seat selection.

### `js/fare-rules.js` — shared fare calculation
- `roundMoney()` rounds a number to two decimal places.
- `getDiscount()` selects a configured discount percentage using operator, passenger category, and child age.
- `calculate()` creates a fare entry per passenger, totals discounted fares, adds terminal fees, and returns a summary object.
- `window.FerryFareRules` makes these functions available to other JavaScript files.

### `js/seat.js` — seat selection
- Restores the draft saved by the trip-search page.
- `readCount()` safely parses passenger counts.
- Reconciles older or incomplete drafts so the four category counts match the passenger total.
- Checks saved child ages and the base fare.
- Recalculates prices using `FerryFareRules`; a local fallback exists if the shared fare script failed to load.
- `renderSeatMap()` creates the seat grid and marks server-reported occupied seats.
- The seat click handler adds/removes selections and prevents selecting more seats than passengers.
- `renderSelected()` displays selected seats and the amount for the selected seats.
- Cancel clears the temporary draft.
- Confirm checks seat counts and eligibility confirmation, then posts the booking payload to PHP.

### `js/qr.js` — ticket, QR, print, and PNG
- Reads the booking ID from the URL query string.
- Requests the ticket from PHP and parses seat/child-age fields stored as JSON.
- Builds the passenger-category summary and boarding-pass HTML.
- Creates QR text and asks the local QRCode.js library to draw it.
- If the full QR payload cannot be drawn, it retries with the shorter booking reference.
- Print uses the browser print dialog.
- PNG export uses html2canvas to create a downloadable image of the ticket.

### `js/booking-history.js` — private user history
- Converts database JSON fields into arrays.
- Formats departure dates and 24-hour times for display.
- Chooses the CSS class for the booking-status badge.
- Builds the passenger-category summary.
- Creates one card for each booking returned by the private `my_bookings` API action.
- Redirects to login when the API reports that the session has expired.

### `js/admin.js` — administrator dashboard
- `loadBookings()` requests all booking rows through the admin-only API.
- `renderTable()` calculates total bookings, checked-in count, displayed revenue, and table rows.
- The Check In button updates a booking status and reloads the table.
- The Delete button asks for confirmation, deletes that booking, and reloads the table.
- Export CSV converts booking rows to comma-separated text and creates a browser download.
- Clear All is intentionally disabled in this demo.

### Small helper files
- `js/schedule.js`: `filterPier()` shows all schedule cards, then hides cards whose `data-pier` does not match the selected pier.
- `js/validation.js`: contains simple reusable passenger-count and legacy terminal-fee calculations. The active multi-category flow uses `fare-rules.js`.

## 5. HTML page files

| File | What it contains | Main JavaScript |
|---|---|---|
| `index.html` | Public home page, hero, pier guide, sample vessel panel | `main.js` |
| `auth.html` | Login and Sign Up forms | `main.js`, `auth.js` |
| `book.html` | Trip search, traveler controls, filters, sorting buttons, results container | `main.js`, `fare-rules.js`, `booking.js` |
| `seat-selection.html` | Fare summary and seat-selection containers | `main.js`, `fare-rules.js`, `seat.js` |
| `confirmation.html` | Ticket container and Print/PNG controls | `main.js`, `qr.js` |
| `booking-history.html` | Private booking-history container | `main.js`, `booking-history.js` |
| `admin.html` | Admin dashboard statistics and bookings table | `main.js`, `admin.js` |
| `schedule.html` | Sample schedule cards and pier filters | `schedule.js` |

A `<script src="...">` line loads a JavaScript file. Order matters: a file that uses a shared function must load after the file that defines it.

## 6. CSS — `css/style.css`

CSS selectors choose the elements to style; declarations set their appearance. The existing section headings group the stylesheet into:
- Navbar and user menu
- Trip search and traveler popup
- Date tabs, sidebar filters, and result sorting
- Journey cards and booking button
- Home-page hero and shared buttons
- Forms, result panels, seat map, and ticket
- Booking-history and admin-dashboard components
- Responsive rules for smaller screens

Example: `.sort-btn.active { ... }` targets only the selected sort button. `.seat-unavailable` styles occupied seats. A media query applies its rules only when the browser matches the stated screen condition.

## 7. MySQL setup — `ferry-system.sql`

The setup SQL creates these main tables:
- `operators`: ferry-company names and types.
- `ports`: port names and location details.
- `routes`: origin, destination, operator, base fare, and duration.
- `schedules`: departure times linked to routes.
- `users`: account information and role.
- `bookings`: customer, trip, traveler counts, fare totals, and booking status.
- `booked_seats`: one row for each reserved seat.

The later `INSERT` statements add starter/demo data after the tables have been created.

## 8. Database migrations

A migration changes a database that already exists. It is different from the full setup SQL.
- `2026_12_04_add_traveler_counts.sql`: adds/migrates passenger-category fields for the booking table.
- `2026_12_04_add_lapu_lapu_ctu_reference_route.sql`: adds a reference/demo route and sample departures.
- `2026_12_04_repair_demo_admin_login.sql`: repairs the local demonstration administrator record.
- `2026_12_05_add_five_demo_trips_per_port.sql`: adds clearly labelled demonstration routes and sample departure times.

Back up the database before running a migration. Run only the migration that matches the current database state. Do not import the full setup SQL over a database that already contains bookings.

## 9. Common syntax explained

| Syntax | Meaning |
|---|---|
| `$name` in PHP | A PHP variable. |
| `$pdo->query(...)` | Call a method on the PDO database connection. |
| `$_GET['action']` | Read a value from the URL query string. |
| `$_SESSION['user_id']` | Read the signed-in user's ID from the PHP session. |
| `??` | Use the value on the left unless it is missing/null; otherwise use the fallback on the right. |
| `===` | Strict comparison: the value and its type must both match. |
| `function (...) { }` | Define a reusable block of code. |
| `if (...) { }` | Run a block only when its condition is true. |
| `for` / `forEach` | Repeat work a set number of times or once for each array item. |
| `$.get(...)` | jQuery helper for an HTTP GET request. |
| `$.ajax(...)` | jQuery function for configuring an HTTP request. |
| `.text(...)` | Insert plain text into an HTML element. |
| `.html(...)` | Insert HTML markup into an element; handle untrusted text carefully. |
| `JSON.stringify(...)` | Convert a JavaScript object into JSON text. |
| `JSON.parse(...)` | Convert JSON text back into a JavaScript value. |

## 10. Recommended study order

1. `index.html` and `css/style.css` — learn page structure and styling.
2. `js/main.js` — learn shared JavaScript and the user menu.
3. `auth.html`, `js/auth.js`, and the signup/login cases in `api.php` — learn form submission and sessions.
4. `book.html` and `js/booking.js` — learn trip search, filters, sorting, and traveler controls.
5. `js/fare-rules.js` — learn fare calculation.
6. `seat-selection.html`, `js/seat.js`, and `create_booking` in `api.php` — learn seat selection and saving bookings.
7. `confirmation.html` and `js/qr.js` — learn ticket and QR generation.
8. `booking-history.html`, `js/booking-history.js`, `admin.html`, and `js/admin.js` — learn private history and admin tools.
