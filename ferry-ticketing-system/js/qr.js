// BEGINNER GUIDE: This file retrieves a booking and displays its boarding pass.
// It creates the QR code, supports browser printing, and exports the ticket as a PNG.
// ============================================================
// ============================================================
// js/qr.js — Confirmation ticket and local QR-code generation
// QRCode.js is served from js/vendor so the ticket does not depend
// on a third-party CDN being available at runtime.
// ============================================================

$(document).ready(function () {
    // Read the booking ID from the URL query string, e.g. confirmation.html?id=BK123.
    const params = new URLSearchParams(window.location.search);
    const bookingId = params.get('id');

    if (!bookingId) {
        $('#ticket-container').html('<p style="text-align:center; color:#c0392b;">No booking ID provided.</p>');
        $('#print-ticket, #download-ticket').hide();
        return;
    }

    // Request the ticket data from PHP; the backend verifies that the signed-in user owns it.
    $.get(API + '?action=booking_detail&id=' + encodeURIComponent(bookingId), function (b) {
        if (b.error) {
            $('#ticket-container').html('<p style="color:#c0392b;">' + $('<div>').text(b.error).html() + '</p>');
            $('#print-ticket, #download-ticket').hide();
            return;
        }

        // Convert the database's JSON fields into arrays that can be listed on the ticket.
        let seats = [];
        let childAges = [];
        try {
            seats = Array.isArray(b.seats) ? b.seats : JSON.parse(b.seats || '[]');
            childAges = Array.isArray(b.child_ages) ? b.child_ages : (b.child_ages ? JSON.parse(b.child_ages) : []);
        } catch (error) {
            console.error('Could not parse ticket seat or child-age data:', error);
        }

        // Read the passenger breakdown and support older booking rows using adult_count.
        const regularCount = Number(b.regular_count ?? b.adult_count ?? Math.max(
            0,
            Number(b.passenger_count || 0) -
            Number(b.child_count || 0) -
            Number(b.senior_count || 0) -
            Number(b.student_count || 0)
        ));
        const childCount = Number(b.child_count ?? 0);
        const seniorCount = Number(b.senior_count ?? 0);
        const studentCount = Number(b.student_count ?? 0);
        const passengerBreakdown = [
            regularCount > 0 ? regularCount + (regularCount === 1 ? ' Regular' : ' Regulars') : '',
            childCount > 0 ? childCount + (childCount === 1 ? ' Child' : ' Children') +
                (childAges.length ? ' (ages ' + childAges.join(', ') + ')' : '') : '',
            seniorCount > 0 ? seniorCount + (seniorCount === 1 ? ' Senior' : ' Seniors') : '',
            studentCount > 0 ? studentCount + (studentCount === 1 ? ' Student' : ' Students') : ''
        ].filter(Boolean).join(', ');

        // Build the boarding-pass layout using the booking values returned by the backend.
        $('#ticket-container').html(`
            <div class="ticket-card">
                <div class="ticket-header">
                    <h2>🚢 SAIL VISAYAS — BOARDING PASS</h2>
                    <small>Reference: ${$('<div>').text(b.id || '').html()}</small>
                </div>
                <div class="ticket-row"><span>Passenger</span><strong>${$('<div>').text(b.passenger_name || '').html()}</strong></div>
                <div class="ticket-row"><span>Email</span><strong>${$('<div>').text(b.passenger_email || '').html()}</strong></div>
                <div class="ticket-row"><span>Route</span><strong>${$('<div>').text((b.origin || '') + ' → ' + (b.destination || '')).html()}</strong></div>
                <div class="ticket-row"><span>Operator</span><strong>${$('<div>').text(b.operator || '').html()}</strong></div>
                <div class="ticket-row"><span>Departure</span><strong>${$('<div>').text((b.departure_time || '') + ' on ' + (b.departure_date || '')).html()}</strong></div>
                <div class="ticket-row"><span>Passengers</span><strong>${Number(b.passenger_count || 0)} (${passengerBreakdown})</strong></div>
                <div class="ticket-row"><span>Discounted fares</span><strong>Subject to valid ID and operator verification</strong></div>
                <div class="ticket-row"><span>Seats</span><strong>${$('<div>').text(seats.join(', ')).html()}</strong></div>
                <div class="ticket-row"><span>Discounts</span><strong>₱${parseFloat(b.discount_total || 0).toFixed(2)}</strong></div>
                <div class="ticket-row"><span>Total Paid</span><strong>₱${parseFloat(b.total_amount || 0).toFixed(2)}</strong></div>
                <div class="ticket-qr">
                    <div id="qrcode" role="img" aria-label="Ticket QR code"></div>
                    <div id="qr-status" style="font-size:0.8rem;color:#a33;min-height:1.2em;"></div>
                    <small style="color:#999;">Show this QR at the gate</small>
                </div>
            </div>
            <p style="text-align:center; font-size:0.85rem; color:#666; margin-top:15px;">
                ⚠️ Present a valid ID at the pier. Arrive 45–60 minutes before departure.
            </p>
        `);

        // Prepare the text stored inside the QR code so it identifies this trip and booking.
        const qrContent = [
            'SAILVISAYAS',
            'ID:' + (b.id || ''),
            'NAME:' + (b.passenger_name || ''),
            'ROUTE:' + (b.origin || '') + '-' + (b.destination || ''),
            'SEATS:' + seats.join(','),
            'DEP:' + (b.departure_date || '') + ' ' + (b.departure_time || '')
        ].join('|');

        const qrEl = document.getElementById('qrcode');
        const statusEl = document.getElementById('qr-status');

        try {
            if (typeof window.QRCode !== 'function' || !qrEl) {
                throw new Error('QRCode library was not found. Confirm js/vendor/qrcode.min.js is in the correct folder.');
            }

            const level = window.QRCode.CorrectLevel
                ? window.QRCode.CorrectLevel.M
                : undefined;

            // Clear previous output and let the local QRCode.js library draw a new QR code.
            function renderQr(text) {
                qrEl.innerHTML = '';
                new window.QRCode(qrEl, {
                    text: text,
                    width: 180,
                    height: 180,
                    colorDark: '#111111',
                    colorLight: '#ffffff',
                    correctLevel: level
                });

                // QRCode.js can render to canvas, image, table, or SVG depending
                // on browser support. Accept all of its supported output formats.
                const output = qrEl.querySelector('img, canvas, table, svg');
                if (!output) {
                    throw new Error('The QRCode library did not add a canvas, image, table, or SVG element.');
                }
            }

            try {
                // Retain the full ticket payload whenever it fits.
                renderQr(qrContent);
            } catch (fullPayloadError) {
                console.warn('Full ticket QR payload failed; retrying with booking ID only:', fullPayloadError);
                // The booking ID is sufficient to look up the ticket details and
                // keeps the QR short even on older/limited QR encoders.
                renderQr('SAILVISAYAS|ID:' + (b.id || ''));
            }

            statusEl.textContent = '';
        } catch (error) {
            console.error('Ticket QR generation failed:', error);
            statusEl.textContent = 'QR code could not be generated: ' + (error.message || 'Unknown QR error');
            const fallback = document.createElement('p');
            fallback.style.cssText = 'font-size:0.72rem;word-break:break-all;padding:8px;background:#f8f9fa;color:#333;';
            fallback.textContent = 'Ticket reference: ' + (b.id || '');
            qrEl.appendChild(fallback);
        }

        // Open the browser's print dialog for the boarding pass.
        $('#print-ticket').off('click').on('click', function () { window.print(); });

        // Convert the ticket HTML into a canvas image and download that image as a PNG.
        $('#download-ticket').off('click').on('click', async function () {
            const ticket = document.querySelector('.ticket-card');
            if (!ticket) return;

            if (typeof window.html2canvas !== 'function') {
                alert('Ticket image download is unavailable. Please check your internet connection and try again.');
                return;
            }

            const $button = $(this);
            $button.prop('disabled', true).text('Preparing PNG...');

            try {
                const canvas = await window.html2canvas(ticket, {
                    scale: 2,
                    backgroundColor: '#ffffff',
                    useCORS: true,
                    logging: false
                });
                const link = document.createElement('a');
                link.download = 'sail-visayas-ticket-' + b.id + '.png';
                link.href = canvas.toDataURL('image/png');
                link.click();
            } catch (error) {
                console.error('Ticket PNG export failed:', error);
                alert('Unable to create the ticket image. Please use Print Ticket instead.');
            } finally {
                $button.prop('disabled', false).text('⬇️ Download Ticket PNG');
            }
        });

    }).fail(function (xhr, status, error) {
        console.error('Unable to load booking detail:', status, error);
        $('#ticket-container').html('<p style="color:#c0392b;">Unable to load booking.</p>');
        $('#print-ticket, #download-ticket').hide();
    });
});
