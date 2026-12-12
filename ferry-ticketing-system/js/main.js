// BEGINNER GUIDE: Shared JavaScript used across multiple pages.
// It sets the API address, builds the user menu, handles logout, and controls shared page features.
// ============================================================
// js/main.js — Global behaviours (API-backed)
// API is set once here so all other scripts can reference it.
// ============================================================

// Keep the backend URL in one shared variable so other scripts can reuse it.
window.API = window.API || 'api.php';

// Wait until the HTML has loaded before looking for navigation or interactive elements.
$(document).ready(function () {

    // --- REMOVE LEGACY PUBLIC MANIFEST NAVIGATION ---
    // Run on every page before any login-menu checks.
    $('#navbar nav a').filter(function () {
        const href = String($(this).attr('href') || '').toLowerCase();
        const label = $(this).text().trim().toLowerCase();
        return href.includes('manifest.html') || label === 'manifest';
    }).each(function () {
        $(this).closest('li').remove();
        $(this).remove();
    });
    $('[id*="manifest"], [class*="manifest"]').filter(function () {
        return !$(this).is('script, style');
    }).remove();


    // --- FETCH CURRENT USER ---
    // Ask PHP for the current session user and show the correct guest/passenger/admin menu.
    function loadUserMenu() {
        $.get(API + '?action=me', function (res) {
            const $menu = $('#user-menu');
            if (!$menu.length) return;

            // Remove a previous history link first so repeated menu loads do not create duplicates.
            const $navList = $('#navbar nav ul');
            $navList.find('.nav-booking-history').remove();

            // If PHP returned a user, this browser has a signed-in session.
            if (res.user) {
                const firstName = res.user.name.split(' ')[0];
                // Find the current HTML filename so the matching navigation link can be highlighted.
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
                const historyActive = currentPage === 'booking-history.html' ? ' class="active"' : '';
                if ($navList.length) {
                    $navList.append(
                        '<li class="nav-booking-history"><a href="booking-history.html"' +
                        historyActive + '>Booking History</a></li>'
                    );
                }

                // Only add the Admin link when the returned role is exactly admin.
                $menu.html(`
                    <span class="user-greeting">👤 Hi, ${firstName}</span>
                    ${res.user.role === 'admin' ? '<a href="admin.html" class="nav-admin-link">Admin</a>' : ''}
                    <a href="#" id="logout-btn" class="nav-logout">Logout</a>
                `);
            } else {
                $menu.html('<a href="auth.html" class="btn-login">Login / Sign Up</a>');
            }
        }).fail(function () {
            $('#user-menu').html('<a href="auth.html" class="btn-login">Login / Sign Up</a>');
        });
    }
    loadUserMenu();

    // --- LOGOUT ---
    // The logout link is created dynamically, so listen for its click at document level.
    $(document).on('click', '#logout-btn', function (e) {
        e.preventDefault();
        if (!confirm('Log out?')) return;
        $.post(API + '?action=logout', function () {
            window.location.replace('index.html');
        });
    });

    // --- PIER GUIDE TOGGLE ---
    // Attach this feature only on pages that contain both pier-guide elements.
    if ($('#pier-guide').length && $('#toggle-pier-guide').length) {
        $('#pier-guide').hide();
        $('#toggle-pier-guide').on('click', function () {
            $('#pier-guide').slideToggle('slow');
            const t = $(this).text().trim();
            $(this).text(t === 'Pier Guide' ? 'Close Guide' : 'Pier Guide');
        });
    }

    // --- MOCK VESSEL STATUS ---
    // These vessel names and routes are sample display data, not live tracking information.
    const vessels = [
        { name: 'MV Sail Visayas 1', route: 'Cebu Pier 1 → Tagbilaran' },
        { name: 'FastCat M19', route: 'Cebu Pier 1 → Tubigon' },
        { name: 'OceanJet 6', route: 'Cebu Pier 1 → Dumaguete' },
        { name: 'Lite Ferry 2', route: 'Cebu Pier 3 → Tagbilaran' },
        { name: '2GO St. Michael', route: 'Cebu Pier 4 → Manila' }
    ];
    // Sample status labels/colors used to demonstrate the vessel panel.
    const statuses = [
        { text: 'On Time', color: '#2ecc71' },
        { text: 'Boarding Now', color: '#3498db' },
        { text: 'Delayed 15 min', color: '#f39c12' },
        { text: 'Departed', color: '#95a5a6' }
    ];

    // Build status rows and insert them into the vessel-status panel.
    function renderVesselStatus() {
        const $target = $('#vessel-status');
        if (!$target.length) return;
        const seed = new Date().getMinutes();
        let html = '';
        vessels.forEach(function (v, i) {
            const s = statuses[(seed + i) % statuses.length];
            html += `<div style="display:flex; justify-content:space-between; align-items:center;
                        padding:10px 0; border-bottom:1px dashed #ddd;">
                        <span><strong>${v.name}</strong><br>
                        <small style="color:#666;">${v.route}</small></span>
                        <span style="color:${s.color}; font-weight:700;">${s.text}</span>
                    </div>`;
        });
        html += `<p style="text-align:right; font-size:0.75rem; color:#999; margin-top:10px;">
                    Last refreshed: ${new Date().toLocaleTimeString('en-PH')}</p>`;
        $target.html(html);
    }

    if ($('#vessel-status').length) {
        renderVesselStatus();
        setInterval(renderVesselStatus, 10000);
    }

    // --- ACTIVE NAV HIGHLIGHT ---
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    $('#navbar nav a').each(function () {
        if ($(this).attr('href') === currentPage) $(this).addClass('active');
    });
});