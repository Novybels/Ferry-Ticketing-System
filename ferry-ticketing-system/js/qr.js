// ============================================================
// js/qr.js — Confirmation with QR (API-backed)
// NOTE: API is defined in main.js (window.API)
// ============================================================

$(document).ready(function () {

    const params = new URLSearchParams(window.location.search);
    const bookingId = params.get('id');

    if (!bookingId) {
        $('#ticket-container').html('<p style="text-align:center; color:#c0392b;">No booking ID provided.</p>');
        $('#print-ticket').hide();
        return;
    }

    $.get(API + '?action=booking_detail&id=' + encodeURIComponent(bookingId), function (b) {
        if (b.error) {
            $('#ticket-container').html(`<p style="color:#c0392b;">${b.error}</p>`);
            $('#print-ticket').hide();
            return;
        }

        const seats = JSON.parse(b.seats || '[]');
        const adultCount = Number(b.adult_count ?? b.passenger_count ?? 0);
        const childCount = Number(b.child_count ?? 0);
        const seniorCount = Number(b.senior_count ?? 0);
        const passengerBreakdown = [
            adultCount > 0 ? adultCount + (adultCount === 1 ? ' Adult' : ' Adults') : '',
            childCount > 0 ? childCount + (childCount === 1 ? ' Child' : ' Children') : '',
            seniorCount > 0 ? seniorCount + (seniorCount === 1 ? ' Senior' : ' Seniors') : ''
        ].filter(Boolean).join(', ');

        $('#ticket-container').html(`
            <div class="ticket-card">
                <div class="ticket-header">
                    <h2>🚢 SAIL VISAYAS — BOARDING PASS</h2>
                    <small>Reference: ${b.id}</small>
                </div>
                <div class="ticket-row"><span>Passenger</span><strong>${b.passenger_name}</strong></div>
                <div class="ticket-row"><span>Email</span><strong>${b.passenger_email}</strong></div>
                <div class="ticket-row"><span>Route</span><strong>${b.origin} → ${b.destination}</strong></div>
                <div class="ticket-row"><span>Operator</span><strong>${b.operator}</strong></div>
                <div class="ticket-row"><span>Departure</span><strong>${b.departure_time} on ${b.departure_date}</strong></div>
                <div class="ticket-row"><span>Passengers</span><strong>${b.passenger_count} (${passengerBreakdown})</strong></div>
                <div class="ticket-row"><span>Seats</span><strong>${seats.join(', ')}</strong></div>
                <div class="ticket-row"><span>Total Paid</span><strong>₱${parseFloat(b.total_amount).toFixed(2)}</strong></div>
                <div class="ticket-qr">
                    <div id="qrcode"></div>
                    <small style="color:#999;">Show this QR at the gate</small>
                </div>
            </div>
            <p style="text-align:center; font-size:0.85rem; color:#666; margin-top:15px;">
                ⚠️ Present a valid ID at the pier. Arrive 45–60 minutes before departure.
            </p>
        `);

        const qrContent = `SAILVISAYAS|ID:${b.id}|NAME:${b.passenger_name}|ROUTE:${b.origin}-${b.destination}|SEATS:${seats.join(',')}|DEP:${b.departure_date} ${b.departure_time}`;
        const qrEl = document.getElementById('qrcode');
        if (typeof QRCode !== 'undefined' && qrEl) {
            new QRCode(qrEl, {
                text: qrContent, width: 160, height: 160,
                colorDark: '#1a1a1a', colorLight: '#ffffff',
                correctLevel: QRCode.CorrectLevel.M
            });
        } else if (qrEl) {
            qrEl.innerHTML = `<p style="font-size:0.75rem; word-break:break-all; padding:10px; background:#f8f9fa; border-radius:6px;">${qrContent}</p>`;
        }

        $('#print-ticket').on('click', function () { window.print(); });

    }).fail(function () {
        $('#ticket-container').html('<p style="color:#c0392b;">Unable to load booking.</p>');
        $('#print-ticket').hide();
    });
});