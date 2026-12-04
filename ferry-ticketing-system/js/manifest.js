// ============================================================
// js/manifest.js — Public manifest (API-backed)
// NOTE: API is defined in main.js (window.API)
// ============================================================

$(document).ready(function () {

    let allBookings = [];

    $.get(API + '?action=admin_bookings', function (bookings) {
        allBookings = bookings;
        render('');
    }).fail(function () {
        $.get(API + '?action=my_bookings', function (bookings) {
            allBookings = bookings;
            render('');
        });
    });

    function render(filter) {
        const $target = $('#manifest-list').empty();
        const query = (filter || '').toLowerCase();
        const filtered = allBookings.filter(function (b) {
            return !query || (b.passenger_name || '').toLowerCase().indexOf(query) !== -1;
        });

        if (!filtered.length) {
            $target.html('<p style="text-align:center; color:#999;">No matching passengers.</p>');
            return;
        }

        const groups = {};
        filtered.forEach(function (b) {
            const key = b.origin + '|' + b.destination + '|' + b.departure_date;
            if (!groups[key]) {
                groups[key] = {
                    origin: b.origin, destination: b.destination,
                    date: b.departure_date, operator: b.operator, passengers: []
                };
            }
            groups[key].passengers.push(b);
        });

        Object.values(groups).forEach(function (g) {
            let items = '';
            g.passengers.forEach(function (p) {
                let seats = '—';
                try { seats = (JSON.parse(p.seats) || []).join(', '); } catch (e) {}
                const regularCount = Number(p.regular_count ?? p.passenger_count ?? 0);
                const childCount = Number(p.child_count ?? 0);
                const seniorCount = Number(p.senior_count ?? 0);
                const studentCount = Number(p.student_count ?? 0);
                const breakdown = [
                    regularCount > 0 ? regularCount + (regularCount === 1 ? ' Regular' : ' Regulars') : '',
                    childCount > 0 ? childCount + (childCount === 1 ? ' Child' : ' Children') : '',
                    seniorCount > 0 ? seniorCount + (seniorCount === 1 ? ' Senior' : ' Seniors') : '',
                    studentCount > 0 ? studentCount + (studentCount === 1 ? ' Student' : ' Students') : ''
                ].filter(Boolean).join(', ');
                items += `<li><strong>${p.passenger_name}</strong> — ${p.passenger_count} pax (${breakdown}), Seats: ${seats}</li>`;
            });
            $target.append(`
                <div class="manifest-sailing">
                    <h3>${g.origin} → ${g.destination}<br>
                        <small style="font-weight:normal; color:#666;">${g.operator} · ${g.date}</small>
                    </h3>
                    <ul>${items}</ul>
                </div>
            `);
        });
    }

    $('#manifest-search').on('input', function () { render($(this).val()); });
});