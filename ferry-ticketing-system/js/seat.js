// ============================================================
// js/seat.js — Seat selection and fare summary
// NOTE: API is defined in main.js (window.API)
// ============================================================

$(document).ready(function () {
    const draft = JSON.parse(sessionStorage.getItem('ferryDraft'));

    if (!draft) {
        alert('No booking in progress. Please start from the booking page.');
        window.location.href = 'book.html';
        return;
    }

    const regularCount = Number(draft.regular_count ?? draft.passengers ?? 1);
    const childCount = Number(draft.child_count ?? 0);
    const seniorCount = Number(draft.senior_count ?? 0);
    const studentCount = Number(draft.student_count ?? 0);
    const childAges = Array.isArray(draft.child_ages) ? draft.child_ages : [];
    const travelerSummary = draft.traveler_summary || [
        regularCount ? regularCount + (regularCount === 1 ? ' Regular' : ' Regulars') : '',
        childCount ? childCount + (childCount === 1 ? ' Child' : ' Children') : '',
        seniorCount ? seniorCount + (seniorCount === 1 ? ' Senior' : ' Seniors') : '',
        studentCount ? studentCount + (studentCount === 1 ? ' Student' : ' Students') : ''
    ].filter(Boolean).join(', ');

    const passengerFares = Array.isArray(draft.passenger_fares) ? draft.passenger_fares : [];
    const fallbackFares = [];
    for (let i = 0; i < regularCount; i++) fallbackFares.push({ label: 'Regular', fare: Number(draft.base_fare) });
    for (let i = 0; i < childCount; i++) fallbackFares.push({ label: 'Child', fare: Number(draft.base_fare) });
    for (let i = 0; i < seniorCount; i++) fallbackFares.push({ label: 'Senior', fare: Number(draft.base_fare) });
    for (let i = 0; i < studentCount; i++) fallbackFares.push({ label: 'Student', fare: Number(draft.base_fare) });
    const fares = passengerFares.length === Number(draft.passengers) ? passengerFares : fallbackFares;

    const fareSubtotal = Number(draft.fare_subtotal ?? fares.reduce(function (sum, item) {
        return sum + Number(item.fare || 0);
    }, 0));
    const terminalFeeTotal = Number(draft.terminal_fee_total ?? (Number(draft.terminal_fee || 25) * Number(draft.passengers)));
    const totalAmount = Number(draft.total_amount ?? (fareSubtotal + terminalFeeTotal));

    $('#sailing-info').html(`
        <p><strong>Route:</strong> ${draft.route_label}</p>
        <p><strong>Operator:</strong> ${draft.operator}</p>
        <p><strong>Departure:</strong> ${draft.departure_time}</p>
        <p><strong>Date:</strong> ${draft.departure_date}</p>
        <p><strong>Passengers:</strong> ${draft.passengers} (${travelerSummary})</p>
        <p><strong>Passenger fares:</strong> ₱${fareSubtotal.toFixed(2)}</p>
        <p><strong>Discounts:</strong> ₱${Number(draft.discount_total || 0).toFixed(2)}</p>
        <p><strong>Terminal fees:</strong> ₱${terminalFeeTotal.toFixed(2)}</p>
    `);

    $.get(API + '?action=booked_seats', {
        route_id: draft.route_id,
        schedule_id: draft.schedule_id,
        departure_date: draft.departure_date
    }, function (bookedSeats) {
        renderSeatMap(bookedSeats);
    }).fail(function () {
        renderSeatMap([]);
    });

    let selectedSeats = [];

    function renderSeatMap(bookedSeats) {
        const rows = ['A','B','C','D','E','F','G','H','I','J'];
        const cols = [1,2,3,4,5,6];
        let html = '';

        rows.forEach(function (row) {
            html += '<div class="seat-row">';
            html += '<span class="row-label">' + row + '</span>';
            cols.forEach(function (col) {
                const seatId = row + col;
                const isBooked = bookedSeats.indexOf(seatId) !== -1;
                let cls = 'seat';
                if (col === 1 || col === 6) cls += ' seat-window';
                else if (col === 3 || col === 4) cls += ' seat-aisle';
                else cls += ' seat-standard';
                if (isBooked) cls += ' seat-unavailable';
                if (col === 4) html += '<div class="aisle"></div>';
                html += '<div class="' + cls + '" data-seat="' + seatId + '">' + seatId + '</div>';
            });
            html += '</div>';
        });

        $('#seat-map').html(html);

        $('.seat').not('.seat-unavailable').on('click', function () {
            const $seat = $(this);
            const seatId = $seat.data('seat');

            if ($seat.hasClass('seat-selected')) {
                $seat.removeClass('seat-selected');
                selectedSeats = selectedSeats.filter(function (value) { return value !== seatId; });
            } else {
                if (selectedSeats.length >= Number(draft.passengers)) {
                    alert('You can only select ' + draft.passengers + ' seat(s).');
                    return;
                }
                $seat.addClass('seat-selected');
                selectedSeats.push(seatId);
            }
            renderSelected();
        });

        renderSelected();
    }

    function renderSelected() {
        if (!selectedSeats.length) {
            $('#selected-seats').html('<p class="empty-msg">No seats selected yet.</p>');
        } else {
            let html = '<ul>';
            selectedSeats.forEach(function (seatId, index) {
                const passenger = fares[index] || { label: 'Passenger', fare: Number(draft.base_fare) };
                html += '<li><span>Seat ' + seatId + ' — ' + passenger.label +
                    '</span><span>₱' + Number(passenger.fare).toFixed(2) + '</span></li>';
            });
            html += '</ul>';
            $('#selected-seats').html(html);
        }

        const seatTotal = fares.slice(0, selectedSeats.length).reduce(function (sum, passenger) {
            return sum + Number(passenger.fare || 0);
        }, 0);
        const grand = seatTotal + terminalFeeTotal;

        $('#total-price').html(`
            <p>Seats (${selectedSeats.length}/${draft.passengers}): <strong>₱${seatTotal.toFixed(2)}</strong></p>
            <p>Terminal Fees: <strong>₱${terminalFeeTotal.toFixed(2)}</strong></p>
            <h3>Total: ₱${grand.toFixed(2)}</h3>
        `);
    }

    $('#confirm-seats').on('click', function () {
        if (selectedSeats.length !== Number(draft.passengers)) {
            alert('Please select exactly ' + draft.passengers + ' seat(s).');
            return;
        }

        const payload = {
            route_id: draft.route_id,
            schedule_id: draft.schedule_id,
            departure_date: draft.departure_date,
            seats: selectedSeats,
            passenger_count: draft.passengers,
            regular_count: regularCount,
            child_count: childCount,
            senior_count: seniorCount,
            student_count: studentCount,
            discount_id_confirmed: Boolean(draft.discount_id_confirmed),
            child_ages: childAges,
            passenger_type: draft.passenger_type || 'regular',
            total_amount: totalAmount,
            passenger_name: draft.name,
            passenger_email: draft.email
        };

        $.ajax({
            url: API + '?action=create_booking',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(payload),
            success: function (res) {
                if (res.error) { alert(res.error); return; }
                sessionStorage.removeItem('ferryDraft');
                window.location.href = 'confirmation.html?id=' + encodeURIComponent(res.booking_id);
            },
            error: function (xhr) {
                let res = {};
                try {
                    res = JSON.parse(xhr.responseText || '{}');
                } catch (parseError) {
                    res = {};
                }

                let message = res.error || 'Booking failed. Please try again.';
                if (res.details) {
                    message += '\n\nCounts received by server: ' +
                        'Total ' + res.details.passenger_count +
                        ', Regulars ' + res.details.regular_count +
                        ', Children ' + res.details.child_count +
                        ', Seniors ' + res.details.senior_count +
                        ', Students ' + res.details.student_count + '.';
                }
                alert(message);
            }
        });
    });
});
