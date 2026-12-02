// ============================================================
// js/admin.js — Admin dashboard (API-backed)
// NOTE: API is defined in main.js (window.API)
// ============================================================

$(document).ready(function () {

    function loadBookings() {
        $.get(API + '?action=admin_bookings', function (bookings) {
            renderTable(bookings);
        }).fail(function () {
            $('#manifest-body').html('<tr><td colspan="10" style="text-align:center; color:#c0392b;">Failed to load bookings. Are you logged in as admin?</td></tr>');
        });
    }

    function renderTable(bookings) {
        const $body = $('#manifest-body').empty();

        const total   = bookings.length;
        const checked = bookings.filter(function (b) { return b.status === 'Checked In'; }).length;
        const revenue = bookings.reduce(function (s, b) { return s + parseFloat(b.total_amount); }, 0);

        $('#stat-total').text(total);
        $('#stat-checkin').text(checked);
        $('#stat-revenue').text('₱' + revenue.toFixed(2));

        if (!bookings.length) {
            $body.html('<tr><td colspan="10" style="text-align:center; color:#999;">No bookings yet.</td></tr>');
            return;
        }

        bookings.forEach(function (b, i) {
            let seats = '—';
            try { seats = (JSON.parse(b.seats) || []).join(', '); } catch (e) {}
            const statusClass = b.status === 'Checked In' ? 'status-checkedin'
                                : b.status === 'Confirmed'  ? 'status-confirmed'
                                : 'status-pending';
            const isChecked = b.status === 'Checked In';

            $body.append(`
                <tr>
                    <td>${i + 1}</td>
                    <td><code>${b.id}</code></td>
                    <td>${b.passenger_name}</td>
                    <td>${b.passenger_email}</td>
                    <td>${b.origin} → ${b.destination}</td>
                    <td>${seats}</td>
                    <td>${b.departure_date}</td>
                    <td>₱${parseFloat(b.total_amount).toFixed(2)}</td>
                    <td><span class="status-badge ${statusClass}">${b.status}</span></td>
                    <td>
                        <button class="checkin-btn" data-id="${b.id}" ${isChecked ? 'disabled' : ''}>
                            ${isChecked ? '✓ Done' : 'Check In'}
                        </button>
                        <button class="delete-btn" data-id="${b.id}">✕</button>
                    </td>
                </tr>
            `);
        });
    }

    $(document).on('click', '.checkin-btn', function () {
        const id = $(this).data('id');
        $.ajax({
            url: API + '?action=admin_checkin',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({ booking_id: id }),
            success: function () { loadBookings(); },
            error: function () { alert('Check-in failed.'); }
        });
    });

    $(document).on('click', '.delete-btn', function () {
        const id = $(this).data('id');
        if (!confirm('Delete booking ' + id + '?')) return;
        $.ajax({
            url: API + '?action=admin_delete_booking',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({ booking_id: id }),
            success: function () { loadBookings(); },
            error: function () { alert('Delete failed.'); }
        });
    });

    $('#export-csv').on('click', function () {
        $.get(API + '?action=admin_bookings', function (bookings) {
            if (!bookings.length) { alert('No bookings to export.'); return; }
            let csv = 'Reference,Name,Email,Route,Seats,Departure Date,Total,Status\n';
            bookings.forEach(function (b) {
                let seats = '""';
                try { seats = '"' + (JSON.parse(b.seats) || []).join(' ') + '"'; } catch (e) {}
                csv += [b.id, b.passenger_name, b.passenger_email,
                        '"' + b.origin + ' → ' + b.destination + '"',
                        seats, b.departure_date, parseFloat(b.total_amount).toFixed(2), b.status].join(',') + '\n';
            });
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'sail-visayas-manifest.csv'; a.click();
            URL.revokeObjectURL(url);
        });
    });

    $('#clear-all').on('click', function () {
        if (!confirm('DELETE ALL BOOKINGS? This cannot be undone.')) return;
        alert('For safety, "Clear All" is disabled in this demo. Delete individual bookings instead.');
    });

    loadBookings();
});