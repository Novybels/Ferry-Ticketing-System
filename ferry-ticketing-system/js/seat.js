// ============================================================
// js/seat.js — Seat selection (API-backed)
// NOTE: API is defined in main.js (window.API)
// ============================================================

$(document).ready(function () {

    const draft = JSON.parse(sessionStorage.getItem('ferryDraft'));
    if (!draft) {
        alert('No booking in progress. Please start from the booking page.');
        window.location.href = 'book.html';
        return;
    }

    const adultCount = Number(draft.adult_count ?? draft.passengers ?? 1);
    const childCount = Number(draft.child_count ?? 0);
    const seniorCount = Number(draft.senior_count ?? 0);
    const travelerSummary = draft.traveler_summary || [
        adultCount > 0 ? adultCount + (adultCount === 1 ? ' Adult' : ' Adults') : '',
        childCount > 0 ? childCount + (childCount === 1 ? ' Child' : ' Children') : '',
        seniorCount > 0 ? seniorCount + (seniorCount === 1 ? ' Senior' : ' Seniors') : ''
    ].filter(Boolean).join(', ');

    $('#sailing-info').html(`
        <p><strong>Route:</strong> ${draft.route_label}</p>
        <p><strong>Operator:</strong> ${draft.operator}</p>
        <p><strong>Departure:</strong> ${draft.departure_time}</p>
        <p><strong>Date:</strong> ${draft.departure_date}</p>
        <p><strong>Passengers:</strong> ${draft.passengers} (${travelerSummary})</p>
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
            html += `<span class="row-label">${row}</span>`;
            cols.forEach(function (col) {
                const seatId = row + col;
                const isBooked = bookedSeats.indexOf(seatId) !== -1;
                let cls = 'seat';
                if (col === 1 || col === 6) cls += ' seat-window';
                else if (col === 3 || col === 4) cls += ' seat-aisle';
                else cls += ' seat-standard';
                if (isBooked) cls += ' seat-unavailable';
                if (col === 4) html += '<div class="aisle"></div>';
                html += `<div class="${cls}" data-seat="${seatId}">${seatId}</div>`;
            });
            html += '</div>';
        });

        $('#seat-map').html(html);

        $('.seat').not('.seat-unavailable').on('click', function () {
            const $s = $(this);
            const id = $s.data('seat');
            if ($s.hasClass('seat-selected')) {
                $s.removeClass('seat-selected');
                selectedSeats = selectedSeats.filter(function (x) { return x !== id; });
            } else {
                if (selectedSeats.length >= draft.passengers) {
                    alert('You can only select ' + draft.passengers + ' seat(s).');
                    return;
                }
                $s.addClass('seat-selected');
                selectedSeats.push(id);
            }
            renderSelected();
        });

        renderSelected();
    }

    function renderSelected() {
        if (selectedSeats.length === 0) {
            $('#selected-seats').html('<p class="empty-msg">No seats selected yet.</p>');
        } else {
            let html = '<ul>';
            selectedSeats.forEach(function (s) {
                html += `<li><span>Seat ${s}</span><span>₱${draft.base_fare.toFixed(2)}</span></li>`;
            });
            html += '</ul>';
            $('#selected-seats').html(html);
        }

        const seatTotal = draft.base_fare * selectedSeats.length;
        const feeTotal = draft.terminal_fee * draft.passengers;
        const grand = seatTotal + feeTotal;

        $('#total-price').html(`
            <p>Seats (${selectedSeats.length}/${draft.passengers}): <strong>₱${seatTotal.toFixed(2)}</strong></p>
            <p>Terminal Fees: <strong>₱${feeTotal.toFixed(2)}</strong></p>
            <h3>Total: ₱${grand.toFixed(2)}</h3>
        `);
    }

    $('#confirm-seats').on('click', function () {
        if (selectedSeats.length !== draft.passengers) {
            alert('Please select exactly ' + draft.passengers + ' seat(s).');
            return;
        }

        const payload = {
            route_id: draft.route_id,
            schedule_id: draft.schedule_id,
            departure_date: draft.departure_date,
            seats: selectedSeats,
            passenger_count: draft.passengers,
            adult_count: adultCount,
            child_count: childCount,
            senior_count: seniorCount,
            passenger_type: draft.passenger_type,
            total_amount: (draft.base_fare * draft.passengers) + (draft.terminal_fee * draft.passengers),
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
                const res = JSON.parse(xhr.responseText || '{}');
                alert(res.error || 'Booking failed. Please try again.');
            }
        });
    });
});