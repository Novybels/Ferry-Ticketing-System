// BEGINNER GUIDE: This script creates the private Booking History page.
// It formats the booking data returned by PHP and builds one card per booking.
// api.php still checks ownership on the server; a hidden link is not the security check.
// ============================================================
// ============================================================
// js/booking-history.js — Private history for the signed-in user
// ============================================================

$(document).ready(function () {
    const $message = $('#booking-history-message');
    const $list = $('#booking-history-list');

    // Database JSON may arrive as already-parsed data or as text; return a safe array either way.
    function parseJsonArray(value) {
        if (Array.isArray(value)) return value;
        if (!value) return [];
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    // Convert a YYYY-MM-DD database date into a date that is easier to read.
    function formatDate(value) {
        if (!value) return '—';
        const date = new Date(value + 'T00:00:00');
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleDateString('en-PH', {
            year: 'numeric', month: 'short', day: 'numeric'
        });
    }

    // Convert a 24-hour time such as 14:30 into 2:30 PM.
    function formatTime(value) {
        if (!value) return '—';
        const parts = String(value).split(':');
        if (parts.length < 2) return String(value);
        let hour = Number(parts[0]);
        if (!Number.isInteger(hour)) return String(value);
        const suffix = hour >= 12 ? 'PM' : 'AM';
        hour = hour % 12 || 12;
        return hour + ':' + parts[1] + ' ' + suffix;
    }

    // Pick the CSS class that gives the booking status its matching badge appearance.
    function statusClass(status) {
        if (status === 'Checked In') return 'status-checkedin';
        if (status === 'Confirmed') return 'status-confirmed';
        return 'status-pending';
    }

    // Build a passenger summary and support older bookings with missing category columns.
    function travelerBreakdown(booking) {
        const children = Number(booking.child_count || 0);
        const seniors = Number(booking.senior_count || 0);
        const students = Number(booking.student_count || 0);
        const regulars = Number(booking.regular_count ??
            Math.max(0, Number(booking.passenger_count || 0) - children - seniors - students));
        return [
            regulars ? regulars + (regulars === 1 ? ' Regular' : ' Regulars') : '',
            children ? children + (children === 1 ? ' Child' : ' Children') : '',
            seniors ? seniors + (seniors === 1 ? ' Senior' : ' Seniors') : '',
            students ? students + (students === 1 ? ' Student' : ' Students') : ''
        ].filter(Boolean).join(', ') || '—';
    }

    // Clear the list, show an empty message when needed, or create a card for each booking.
    function render(bookings) {
        $list.empty();
        if (!Array.isArray(bookings) || bookings.length === 0) {
            $message.text('You do not have any bookings yet.');
            return;
        }

        $message.text(bookings.length + (bookings.length === 1 ? ' booking found.' : ' bookings found.'));

        // Build one booking-card template, then fill it with values from this booking.
        bookings.forEach(function (booking) {
            const seats = parseJsonArray(booking.seats).join(', ') || '—';
            const id = String(booking.id || '');
            const status = String(booking.status || 'Pending');
            const route = String(booking.origin || '') + ' → ' + String(booking.destination || '');

            const $card = $(`
                <article class="booking-history-card">
                    <div class="booking-history-card-header">
                        <div>
                            <span class="booking-history-reference">Reference: <strong class="history-ref"></strong></span>
                            <h2 class="history-route"></h2>
                            <p class="history-operator"></p>
                        </div>
                        <span class="status-badge history-status"></span>
                    </div>
                    <div class="booking-history-details">
                        <div><span>Departure date</span><strong class="history-date"></strong></div>
                        <div><span>Departure time</span><strong class="history-time"></strong></div>
                        <div><span>Passengers</span><strong class="history-passengers"></strong></div>
                        <div><span>Seats</span><strong class="history-seats"></strong></div>
                        <div><span>Discount</span><strong class="history-discount"></strong></div>
                        <div><span>Total</span><strong class="history-total"></strong></div>
                    </div>
                    <div class="booking-history-card-footer">
                        <a class="btn-secondary history-ticket-link" href="#">View Ticket</a>
                    </div>
                </article>
            `);

            // .text() inserts values as plain text rather than interpreting them as HTML.
            $card.find('.history-ref').text(id);
            $card.find('.history-route').text(route);
            $card.find('.history-operator').text(booking.operator || 'Ferry operator');
            $card.find('.history-status').text(status).addClass(statusClass(status));
            $card.find('.history-date').text(formatDate(booking.departure_date));
            $card.find('.history-time').text(formatTime(booking.departure_time));
            $card.find('.history-passengers').text(
                Number(booking.passenger_count || 0) + ' (' + travelerBreakdown(booking) + ')'
            );
            $card.find('.history-seats').text(seats);
            $card.find('.history-discount').text('₱' + Number(booking.discount_total || 0).toFixed(2));
            $card.find('.history-total').text('₱' + Number(booking.total_amount || 0).toFixed(2));
            $card.find('.history-ticket-link').attr(
                'href', 'confirmation.html?id=' + encodeURIComponent(id)
            );
            $list.append($card);
        });
    }

    // Request the history for the signed-in user; PHP filters by the current session user ID.
    $.get(API + '?action=my_bookings')
        .done(render)
        .fail(function (xhr) {
            if (xhr.status === 401) {
                window.location.replace('auth.html?redirect=booking-history.html');
                return;
            }
            console.error('Booking history request failed:', xhr.responseText);
            $message.text('Unable to load your booking history. Please refresh and try again.');
        });
});
