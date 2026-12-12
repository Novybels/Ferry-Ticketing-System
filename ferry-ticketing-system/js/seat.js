// BEGINNER GUIDE: Seat selection and fare summary.
// Restores the trip draft, checks traveler counts, calculates fares, loads booked seats, and submits a booking.
// ============================================================
// js/seat.js — Seat selection and fare summary
// NOTE: API is defined in main.js (window.API)
// ============================================================

$(document).ready(function () {
    // Read the temporary trip and passenger details saved by booking.js on the previous page.
    let draft;
    try {
        draft = JSON.parse(sessionStorage.getItem('ferryDraft') || 'null');
    } catch (error) {
        draft = null;
    }

    if (!draft) {
        alert('No booking in progress. Please start from the booking page.');
        window.location.href = 'book.html';
        return;
    }

    // Normalize possibly stale drafts saved by an older version of booking.js.
    // Convert a saved count into a safe non-negative integer, or return null if it is invalid.
    function readCount(value) {
        if (value === null || value === undefined || value === '') return null;
        const number = Number(value);
        return Number.isSafeInteger(number) && number >= 0 ? number : null;
    }

    // Restore the total and category counts from the saved draft.
    const savedPassengerCount = readCount(draft.passengers);
    const childCount = readCount(draft.child_count) ?? 0;
    const seniorCount = readCount(draft.senior_count) ?? 0;
    const studentCount = readCount(draft.student_count) ?? 0;
    const otherTravelerCount = childCount + seniorCount + studentCount;
    let regularCount = readCount(draft.regular_count);

    // If regular_count is missing/invalid, or the stored categories don't
    // reconcile with the stored total, derive regulars as the remainder.
    if (savedPassengerCount !== null &&
        (regularCount === null || regularCount + otherTravelerCount !== savedPassengerCount)) {
        const inferredRegularCount = savedPassengerCount - otherTravelerCount;
        if (inferredRegularCount >= 0) regularCount = inferredRegularCount;
    }
    if (regularCount === null) regularCount = 0;

    // The category counts are authoritative for this page. This prevents an
    // old/null passenger total from disagreeing with the seat limit and API.
    // The combined category counts determine how many seats must be selected.
    const passengerCount = regularCount + childCount + seniorCount + studentCount;

    if (passengerCount < 1) {
        alert('The saved traveler counts are invalid. Please return to Book a Trip and start a new booking.');
        sessionStorage.removeItem('ferryDraft');
        window.location.href = 'book.html';
        return;
    }

    // Accept only child ages that are whole numbers inside the range required by this project.
    const rawChildAges = Array.isArray(draft.child_ages) ? draft.child_ages : [];
    const childAges = Array.from({ length: childCount }, function (_, index) {
        const age = rawChildAges[index];
        if (age === null || age === undefined || age === '') return null;
        const number = Number(age);
        return Number.isInteger(number) && number >= 2 && number <= 11 ? number : null;
    });

    const travelerSummary = [
        regularCount ? regularCount + (regularCount === 1 ? ' Regular' : ' Regulars') : '',
        childCount ? childCount + (childCount === 1 ? ' Child' : ' Children') : '',
        seniorCount ? seniorCount + (seniorCount === 1 ? ' Senior' : ' Seniors') : '',
        studentCount ? studentCount + (studentCount === 1 ? ' Student' : ' Students') : ''
    ].filter(Boolean).join(', ');

    const baseFare = Number(draft.base_fare);
    if (!Number.isFinite(baseFare) || baseFare < 0) {
        alert('The trip fare is missing or invalid. Please return to Book a Trip and choose the trip again.');
        window.location.href = 'book.html';
        return;
    }

    // Prefer the shared fare-rules.js calculator. If that separate file is
    // missing or cached incorrectly, install an identical local fallback so
    // the seat page can still calculate discounted fares instead of stopping.
    if (!window.FerryFareRules || typeof window.FerryFareRules.calculate !== 'function') {
        function roundMoney(value) {
            return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
        }

        function getDiscount(operator, category, childAge) {
            const name = String(operator || '').toLowerCase();
            if (category === 'students' || category === 'seniors') return 20;

            if (category !== 'children' || childAge === null ||
                childAge === undefined || childAge === '' ||
                !Number.isInteger(Number(childAge))) return 0;

            const age = Number(childAge);
            if (name.includes('cokaliong')) {
                if (age <= 2) return 100;
                if (age <= 11) return 50;
            }
            if (name.includes('supercat') && age >= 3 && age <= 11) return 50;
            if (name.includes('montenegro') && age >= 3 && age <= 7) return 50;
            if (name.includes('fastcat')) {
                if (age <= 3) return 100;
                if (age >= 4 && age <= 7) return 20;
            }
            return 0;
        }

        // Backup calculator used only if the shared fare-rules.js file did not load.
        function calculateFallback(operator, fareValue, counts, ages, terminalFee) {
            const fullFare = Number(fareValue);
            const fee = Number(terminalFee || 0);
            const passengers = [];
            let discountTotal = 0;

            function addPassenger(category, label, age) {
                const discountPercent = getDiscount(operator, category, age);
                let fare = roundMoney(fullFare * (1 - discountPercent / 100));
                if (category === 'children' &&
                    String(operator || '').toLowerCase().includes('supercat') &&
                    Number(age) === 2) {
                    fare = 25;
                }
                const discountAmount = roundMoney(Math.max(0, fullFare - fare));
                discountTotal += discountAmount;
                passengers.push({
                    category: category,
                    label: label,
                    age: age === undefined ? null : age,
                    fullFare: roundMoney(fullFare),
                    discountPercent: discountPercent,
                    discountAmount: discountAmount,
                    fare: fare
                });
            }

            for (let i = 0; i < Number(counts.regulars || 0); i++) {
                addPassenger('regulars', 'Regular');
            }
            (ages || []).forEach(function (age, index) {
                addPassenger('children', 'Child ' + (index + 1), age);
            });
            for (let i = 0; i < Number(counts.seniors || 0); i++) {
                addPassenger('seniors', 'Senior');
            }
            for (let i = 0; i < Number(counts.students || 0); i++) {
                addPassenger('students', 'Student');
            }

            const fareSubtotal = roundMoney(passengers.reduce(function (sum, item) {
                return sum + item.fare;
            }, 0));
            const terminalFeeTotal = roundMoney(passengers.length * fee);

            return {
                passengers: passengers,
                fareSubtotal: fareSubtotal,
                discountTotal: roundMoney(discountTotal),
                terminalFeeTotal: terminalFeeTotal,
                totalAmount: roundMoney(fareSubtotal + terminalFeeTotal)
            };
        }

        window.FerryFareRules = {
            calculate: calculateFallback,
            getDiscount: getDiscount,
            roundMoney: roundMoney
        };
        console.warn('js/fare-rules.js was unavailable; seat.js fallback fare rules are active.');
    }

    // Always recalculate fares here. Do not trust a stale passenger_fares
    // array or silently fall back to undiscounted base fares.

    // Recalculate the fares on this page instead of trusting an old total from the browser.
    const pricing = window.FerryFareRules.calculate(
        draft.operator,
        baseFare,
        {
            regulars: regularCount,
            children: childCount,
            seniors: seniorCount,
            students: studentCount
        },
        childAges,
        25
    );

    const fares = pricing.passengers;
    const fareSubtotal = pricing.fareSubtotal;
    const terminalFeeTotal = pricing.terminalFeeTotal;
    const totalAmount = pricing.totalAmount;

    // Keep the normalized draft in sync so subsequent steps use identical counts.
    draft.passengers = passengerCount;
    draft.regular_count = regularCount;
    draft.child_count = childCount;
    draft.senior_count = seniorCount;
    draft.student_count = studentCount;
    draft.child_ages = childAges;
    draft.passenger_fares = fares;
    draft.fare_subtotal = fareSubtotal;
    draft.discount_total = pricing.discountTotal;
    draft.terminal_fee_total = terminalFeeTotal;
    draft.total_amount = totalAmount;
    // Save the normalized counts and calculated price breakdown for the confirmation request.
    sessionStorage.setItem('ferryDraft', JSON.stringify(draft));

    $('#sailing-info').html(`
        <p><strong>Route:</strong> ${draft.route_label || ''}</p>
        <p><strong>Operator:</strong> ${draft.operator || ''}</p>
        <p><strong>Departure:</strong> ${draft.departure_time || ''}</p>
        <p><strong>Date:</strong> ${draft.departure_date || ''}</p>
        <p><strong>Passengers:</strong> ${passengerCount} (${travelerSummary})</p>
        <p><strong>Passenger fares:</strong> ₱${fareSubtotal.toFixed(2)}</p>
        <p><strong>Discounts:</strong> ₱${Number(pricing.discountTotal || 0).toFixed(2)}</p>
        <p><strong>Terminal fees:</strong> ₱${terminalFeeTotal.toFixed(2)}</p>
        <p><strong>Total:</strong> ₱${totalAmount.toFixed(2)}</p>
    `);

    let selectedSeats = [];

    // Render the seat layout immediately. The availability request only marks
    // seats as unavailable; it must not control whether the layout appears.
    // Draw the seat grid immediately; the availability response will mark occupied seats afterward.
    renderSeatMap([]);

    // Use the shared backend URL, with api.php as a fallback for older page setup.
    const apiUrl = window.API || 'api.php';
    $.get(apiUrl + '?action=booked_seats', {
        route_id: draft.route_id,
        schedule_id: draft.schedule_id,
        departure_date: draft.departure_date
    }, function (bookedSeats) {
        const unavailable = Array.isArray(bookedSeats) ? bookedSeats : [];
        // Preserve any seats the user selected while availability was loading.
        const currentSelections = selectedSeats.slice();
        renderSeatMap(unavailable);
        currentSelections.forEach(function (seatId) {
            const $seat = $('.seat[data-seat="' + seatId + '"]');
            if ($seat.length && !$seat.hasClass('seat-unavailable')) {
                $seat.addClass('seat-selected');
            }
        });
        renderSelected();
    }).fail(function (xhr, status, error) {
        console.error('Could not load booked seat availability:', status, error);
        // Keep the seat map usable for display; the server still validates
        // seat availability when the booking is submitted.
        renderSeatMap([]);
    });

    // Create the seat rows and mark labels returned by PHP as unavailable.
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

        // Clicking an available seat toggles it in or out of the selectedSeats array.
        $('.seat').not('.seat-unavailable').on('click', function () {
            const $seat = $(this);
            const seatId = $seat.data('seat');

            if ($seat.hasClass('seat-selected')) {
                $seat.removeClass('seat-selected');
                selectedSeats = selectedSeats.filter(function (value) { return value !== seatId; });
            } else {
                if (selectedSeats.length >= passengerCount) {
                    alert('You can only select ' + passengerCount + ' seat(s).');
                    return;
                }
                $seat.addClass('seat-selected');
                selectedSeats.push(seatId);
            }
            renderSelected();
        });

        renderSelected();
    }

    // Refresh the chosen-seat list and calculate the partial total for the selected seats.
    function renderSelected() {
        if (!selectedSeats.length) {
            $('#selected-seats').html('<p class="empty-msg">No seats selected yet.</p>');
        } else {
            let html = '<ul>';
            selectedSeats.forEach(function (seatId, index) {
                const passenger = fares[index] || { label: 'Passenger', fare: baseFare };
                html += '<li><span>Seat ' + seatId + ' — ' + passenger.label +
                    '</span><span>₱' + Number(passenger.fare).toFixed(2) + '</span></li>';
            });
            html += '</ul>';
            $('#selected-seats').html(html);
        }

        const seatTotal = fares.slice(0, selectedSeats.length).reduce(function (sum, passenger) {
            return sum + Number(passenger.fare || 0);
        }, 0);
        const feesForSelectedSeats = selectedSeats.length * 25;
        const grand = seatTotal + feesForSelectedSeats;

        $('#total-price').html(`
            <p>Seats (${selectedSeats.length}/${passengerCount}): <strong>₱${seatTotal.toFixed(2)}</strong></p>
            <p>Terminal Fees: <strong>₱${feesForSelectedSeats.toFixed(2)}</strong></p>
            <h3>Total: ₱${grand.toFixed(2)}</h3>
            <p style="font-size:0.8rem;color:#666;">Full booking total when all seats are selected: ₱${totalAmount.toFixed(2)}</p>
        `);
    }

    // Ask for confirmation before clearing the temporary trip draft and returning to trip search.
    $('#cancel-seats').on('click', function () {
        const shouldCancel = window.confirm(
            'Cancel this booking selection? Your selected trip and passenger details will be cleared.'
        );
        if (!shouldCancel) return;

        sessionStorage.removeItem('ferryDraft');
        window.location.href = 'book.html';
    });

    // Validate seat count, child ages, and required ID confirmation before submitting.
    $('#confirm-seats').on('click', function () {
        if (selectedSeats.length !== passengerCount) {
            alert('Please select exactly ' + passengerCount + ' seat(s).');
            return;
        }

        if (childAges.some(function (age) { return age === null; })) {
            alert('Please return to Book a Trip and select an age for every child.');
            return;
        }

        if ((seniorCount > 0 || studentCount > 0) && !Boolean(draft.discount_id_confirmed)) {
            alert('Please confirm valid Senior/Student eligibility documents on the Book a Trip page.');
            return;
        }

        // Package the selected trip, passenger categories, child ages, seats, and total into one object.
        const payload = {
            route_id: draft.route_id,
            schedule_id: draft.schedule_id,
            departure_date: draft.departure_date,
            seats: selectedSeats,
            passenger_count: passengerCount,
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

        // Send the final booking details to PHP; the backend performs the authoritative checks.
        $.ajax({
            url: API + '?action=create_booking',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(payload),
            // If PHP confirms the booking, clear the temporary draft and open the ticket page.
            success: function (res) {
                if (res.error) { alert(res.error); return; }
                sessionStorage.removeItem('ferryDraft');
                window.location.href = 'confirmation.html?id=' + encodeURIComponent(res.booking_id);
            },
            // Show PHP's error details so the user can understand why the booking was rejected.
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
                } else {
                    message += '\n\nYour local API may be outdated. Replace api.php with the latest version from GitHub to see the count breakdown.';
                }
                alert(message);
            }
        });
    });
});
