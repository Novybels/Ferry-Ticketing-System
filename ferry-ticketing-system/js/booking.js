// BEGINNER GUIDE: Trip search, traveler controls, filters, sorting, and booking preparation.
// ============================================================
// js/booking.js — 12Go-style Search & Results Page
// ============================================================

$(document).ready(function () {
    
    // Remove the old reminder even if an older book.html still contains it.
    $('.demo-trip-notice').remove();
    $('p').filter(function () {
        return $(this).text().includes(
            'Some routes, fares, durations and departure times are demonstrations'
        );
    }).remove();


    // --- STATE ---
    // Variables store the data loaded from PHP and the user's current search choices.
    let allRoutes = [];
    let allPorts = [];
    let travelers = { regulars: 1, children: 0, seniors: 0, students: 0 };
    let childAges = [];
    let currentDate = getLocalDateString(new Date());
    let currentSort = 'recommended';
    let activeFilters = { times: [], operators: [], prices: [] };
    let fareRulesLoadAttempted = false;

    // Publicly hosted company logo images used beside operator names in trip cards.
    // Aleson and Montenegro use their official website favicon endpoints because a
    // standalone, stable logo image was not available in the image search results.
    const OPERATOR_LOGOS = {
        '2go travel': 'https://upload.wikimedia.org/wikipedia/commons/c/c0/2gotravellogo.png',
        'aleson shipping lines': 'https://upload.wikimedia.org/wikipedia/commons/2/20/Aleson.svg',
        'montenegro shipping lines': 'https://www.google.com/s2/favicons?domain=montenegrolines.com.ph&sz=128',
        'starlite ferries': 'https://cdn.brandfetch.io/idAyMSyG_f/w/1080/h/1080/theme/dark/icon.png?c=1bxid64Mup7aczewSAYMX&t=1762432139706',
        'oceanjet': 'https://www.oceanjet.net/images/logo-oceanjet.png',
        'supercat': 'https://upload.wikimedia.org/wikipedia/commons/e/e5/SuperCat_logo.svg',
        'fastcat': 'https://www.google.com/s2/favicons?domain=fastcat.ph&sz=128',
        'lite ferries': 'https://www.google.com/s2/favicons?domain=liteferries.com.ph&sz=128',
        'cokaliong shipping lines': 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Cokaliong_Shipping_lines_wordmark_logo.png',
        'trans-asia shipping lines': 'https://upload.wikimedia.org/wikipedia/commons/d/da/Trans-Asia_Shipping_Lines_Logo_(updated).png',
        'weesam express': 'https://www.weesam.ph/assets/weesam-logo-circle-Cw8l4WHg.png',
        // Use the logo supplied for the Lapu-Lapu to Cebu Pier 3 Metro Ferry trip.
        'metro ferry inc.': 'images/operators/metro-ferry-inc-logo.webp',
        'metro ferry inc': 'images/operators/metro-ferry-inc-logo.webp',
        // Sail Visayas Demo Ferries is a sample operator in this project, so it uses
        // a project-made ferry mark rather than a real company's logo.
        'sail visayas demo ferries': 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 120 120%27%3E%3Crect width=%27120%27 height=%27120%27 rx=%2724%27 fill=%27%23eaf4fb%27/%3E%3Cpath d=%27M18 68h84l-12 20H30z%27 fill=%27%231d4ed8%27/%3E%3Cpath d=%27M42 39h36v25H42z%27 fill=%27%23ffffff%27 stroke=%27%231d4ed8%27 stroke-width=%274%27/%3E%3Cpath d=%27M60 25v14m-12 0 12-12 12 12%27 fill=%27none%27 stroke=%27%231d4ed8%27 stroke-width=%274%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3Cpath d=%27M20 98q10-8 20 0t20 0 20 0 20 0%27 fill=%27none%27 stroke=%27%230ea5e9%27 stroke-width=%275%27 stroke-linecap=%27round%27/%3E%3C/svg%3E'
    };

    // Return the matching image URL; operator names are normalized to avoid case differences.
    function getOperatorLogoUrl(operator) {
        const name = String(operator || '').trim().toLowerCase();
        return OPERATOR_LOGOS[name] || '';
    }

    // Show a short initials badge if a company's hosted logo cannot be loaded.
    function getOperatorInitials(operator) {
        const name = String(operator || 'Ferry operator').trim();
        const specialCodes = {
            'aleson shipping lines': 'AS',
            'montenegro shipping lines': 'ML',
            'sail visayas demo ferries': 'SV'
        };
        return specialCodes[name.toLowerCase()] ||
            name.split(/\s+/).filter(Boolean).slice(0, 2)
                .map(function (part) { return part.charAt(0).toUpperCase(); }).join('') || 'FV';
    }

    // Escape operator text before inserting it into the generated HTML card.
    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[character];
        });
    }


    // --- HELPERS ---
    // Format a date as YYYY-MM-DD using the visitor's local time zone.
    function getLocalDateString(d) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return yyyy + '-' + mm + '-' + dd;
    }

    // Change a 24-hour departure time into an AM/PM display.
    function formatTime12hr(time24) {
        if (!time24) return '';
        const parts = time24.split(':');
        let h = parseInt(parts[0], 10);
        const m = parts[1];
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return h + ':' + m + ' ' + ampm;
    }

    // --- INITIALIZATION ---
    // Set default date to today
    $('#search-date').val(currentDate);
    generateDateTabs();
    loadPorts();
    loadRoutes();

    // Request ports from PHP and add them to the origin and destination dropdowns.
    function loadPorts() {
        $.get(API + '?action=ports', function (ports) {
            allPorts = ports;
            const $origin = $('#search-origin');
            const $dest = $('#search-destination');
            
            ports.forEach(function (p) {
                $origin.append(`<option value="${p.id}">${p.name} (${p.city})</option>`);
                $dest.append(`<option value="${p.id}">${p.name} (${p.city})</option>`);
            });
            updateLapuLapuRouteNote();
        });
    }

    // Show the route note only when the selected ports match Lapu-Lapu and Cebu Pier 3.
    function updateLapuLapuRouteNote() {
        const origin = allPorts.find(function (port) {
            return String(port.id) === String($('#search-origin').val());
        });
        const destination = allPorts.find(function (port) {
            return String(port.id) === String($('#search-destination').val());
        });
        const originIsLapuLapu = origin && origin.city === 'Lapu-Lapu City';
        const destinationIsLapuLapu = destination && destination.city === 'Lapu-Lapu City';
        const originIsPier3 = origin && origin.name === 'Cebu Pier 3';
        const destinationIsPier3 = destination && destination.name === 'Cebu Pier 3';
        const isCrossing = (originIsLapuLapu && destinationIsPier3) ||
            (destinationIsLapuLapu && originIsPier3);

        $('#lapu-lapu-route-note').prop('hidden', !isCrossing);
    }

    $('#search-origin, #search-destination').on('change', function () {
        updateLapuLapuRouteNote();
        renderResults();
    });

    // Load routes and schedules; if an older API omits schedule fields, request them separately.
    function loadRoutes() {
        $.get(API + '?action=routes', function (response) {
            const routes = Array.isArray(response) ? response : [];

            // The current API returns route + schedule columns together.
            // Older local api.php copies return routes only. Detect either
            // shape and fetch schedules separately when needed so an older
            // local API does not silently produce "0 trips found".
            const routeById = new Map();
            routes.forEach(function (route) {
                if (!routeById.has(String(route.id))) {
                    routeById.set(String(route.id), route);
                }
            });

            const joinedScheduleRows = routes.filter(function (route) {
                return route.schedule_id !== null &&
                    route.schedule_id !== undefined &&
                    route.departure_time;
            });
            const alreadyScheduledRouteIds = new Set(
                joinedScheduleRows.map(function (route) {
                    return String(route.id);
                })
            );

            const routesNeedingScheduleLookup = Array.from(routeById.values())
                .filter(function (route) {
                    return !alreadyScheduledRouteIds.has(String(route.id));
                });

            const scheduleRequests = routesNeedingScheduleLookup.map(function (route) {
                return $.get(API + '?action=schedules&route_id=' + encodeURIComponent(route.id))
                    .then(function (schedules) {
                        if (!Array.isArray(schedules)) return [];
                        return schedules.map(function (schedule) {
                            return Object.assign({}, route, {
                                schedule_id: schedule.id,
                                departure_time: schedule.departure_time
                            });
                        });
                    }, function () {
                        console.warn('Could not load schedules for route:', route.id);
                        return [];
                    });
            });

            // Wait for all fallback schedule requests before rendering the normalized route list.
            Promise.all(scheduleRequests).then(function (scheduleGroups) {
                allRoutes = joinedScheduleRows.concat.apply(joinedScheduleRows, scheduleGroups);

                // Populate operator filters after route data is normalized.
                const operators = [...new Set(routes.map(function (route) {
                    return route.operator;
                }).filter(Boolean))];
                const $opFilters = $('#operator-filters').empty();

                operators.forEach(function (operator) {
                    const $label = $('<label></label>');
                    const $checkbox = $('<input type="checkbox" class="filter-operator">')
                        .val(operator);
                    $label.append($checkbox).append(document.createTextNode(' ' + operator));
                    $opFilters.append($label);
                });

                renderResults();
            });
        }).fail(function () {
            $('#results-list').html('<p style="color:#c0392b; text-align:center;">Failed to load routes. Check that api.php is updated and the ferry_system database is available.</p>');
        });
    }

    // --- DATE TABS ---
    // Create shortcut buttons for today and the next several dates.
    function generateDateTabs() {
        const $tabs = $('#date-tabs').empty();
        const today = new Date();
        
        const labels = ['Today', 'Tomorrow'];
        for (let i = 0; i < 6; i++) {
            const d = new Date(today);
            d.setDate(today.getDate() + i);
            const dateStr = getLocalDateString(d);
            
            let label = i === 0 ? 'Today' : (i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
            const isActive = dateStr === currentDate ? 'active' : '';
            
            $tabs.append(`<button class="date-tab ${isActive}" data-date="${dateStr}">${label}</button>`);
        }
    }

    $(document).on('click', '.date-tab', function () {
        currentDate = $(this).data('date');
        $('#search-date').val(currentDate);
        $('.date-tab').removeClass('active');
        $(this).addClass('active');
        renderResults();
    });

    $('#search-date').on('change', function () {
        currentDate = $(this).val();
        generateDateTabs(); // Regenerate tabs to show new active state
        renderResults();
    });

    // --- TRAVELER COUNTER POPUP ---
    // Open or close the traveler popup when the user clicks the traveler summary.
    $('.traveler-display').on('click', function (e) {
        e.stopPropagation();
        $('#traveler-popup').toggleClass('show');
    });

    // Prevent closing when clicking inside popup
    $('#traveler-popup').on('click', function (e) {
        e.stopPropagation();
    });

    // Close popup when clicking outside
    $(document).on('click', function () {
        $('#traveler-popup').removeClass('show');
    });
    // Change the selected traveler category while checking aliases used by older HTML.
    $('.counter-controls .plus, .counter-controls .minus').on('click', function () {
        // Accept current plural names and older singular/legacy names.
        // This prevents an undefined property from turning the display into NaN.
        const rawType = String($(this).attr('data-type') || '').toLowerCase();
        const typeAliases = {
            regular: 'regulars',
            regulars: 'regulars',
            adult: 'regulars',
            adults: 'regulars',
            adult_count: 'regulars',
            child: 'children',
            children: 'children',
            senior: 'seniors',
            seniors: 'seniors',
            student: 'students',
            students: 'students',
            student_count: 'students'
        };
        const type = typeAliases[rawType];
        const isPlus = $(this).hasClass('plus');

        if (!type || !Object.prototype.hasOwnProperty.call(travelers, type)) {
            console.error('Unknown traveler counter type:', rawType);
            return;
        }

        const currentCount = Number(travelers[type]);
        if (!Number.isFinite(currentCount) || currentCount < 0) {
            console.error('Invalid traveler count for:', type, travelers[type]);
            return;
        }
        if (!isPlus && currentCount === 0) return;

        travelers[type] = currentCount + (isPlus ? 1 : -1);

        if (type === 'children') {
            if (isPlus) childAges.push(null);
            else childAges.pop();
        }

        $('#count-' + type).text(travelers[type]);
        renderChildAgeInputs();
        updateTravelerDisplay();
    });

    $('#traveler-done').on('click', function () {
        $('#traveler-popup').removeClass('show');
        renderResults();
    });

    // Add the four category counts to determine how many seats the group needs.
    function getTotalTravelers() {
        return travelers.regulars + travelers.children + travelers.seniors + travelers.students;
    }

    // Convert the traveler counts to readable text, leaving zero-count categories out.
    function formatTravelerSummary() {
        const categories = [
            { count: travelers.regulars, singular: 'Regular', plural: 'Regulars' },
            { count: travelers.children, singular: 'Child', plural: 'Children' },
            { count: travelers.seniors, singular: 'Senior', plural: 'Seniors' },
            { count: travelers.students, singular: 'Student', plural: 'Students' }
        ];

        return categories
            .filter(function (category) { return category.count > 0; })
            .map(function (category) {
                return category.count + ' ' +
                    (category.count === 1 ? category.singular : category.plural);
            })
            .join(', ');
    }

    // Create one age dropdown for each child because fare rules can depend on age.
    function renderChildAgeInputs() {
        const $target = $('#child-age-list').empty();
        if (!travelers.children) return;

        $target.append('<p class="child-age-heading">Enter each child\'s age for the correct operator fare:</p>');
        childAges.forEach(function (age, index) {
            const $row = $('<label class="child-age-row"></label>');
            $row.append('<span>Child ' + (index + 1) + '</span>');
            const $select = $('<select class="child-age-select" aria-label="Child ' + (index + 1) + ' age" required></select>');
            $select.append('<option value="">Select age</option>');
            for (let value = 2; value <= 11; value++) {
                $select.append('<option value="' + value + '">' + value + ' years</option>');
            }
            if (age !== null && age !== undefined) $select.val(String(age));
            $select.attr('data-index', index);
            $row.append($select);
            $target.append($row);
        });
    }

    $(document).on('change', '.child-age-select', function () {
        const index = Number($(this).attr('data-index'));
        childAges[index] = $(this).val() === '' ? null : Number($(this).val());
        renderResults();
    });

    function updateTravelerDisplay() {
        $('.traveler-display').text(formatTravelerSummary());
    }

    renderChildAgeInputs();

    // --- FILTERS ---
    // Operator checkboxes are built dynamically after routes load.
    // Delegated events ensure they respond as soon as they are added.
    // Read checked filter controls and save their values in the activeFilters object.
    function syncActiveFilters() {
        activeFilters.times = $('.filter-time:checked').map(function () {
            return this.value;
        }).get();

        activeFilters.operators = $('.filter-operator:checked').map(function () {
            return this.value;
        }).get();

        activeFilters.prices = $('.filter-price:checked').map(function () {
            return this.value;
        }).get();
    }

    $(document).on('change', '.filter-time, .filter-operator, .filter-price', function () {
        syncActiveFilters();
        renderResults();
    });

    // --- SORTING ---
    const sortLabels = {
        recommended: 'Recommended',
        cheapest: 'Cheapest',
        fastest: 'Fastest'
    };
    const sortDescriptions = {
        recommended: 'Balanced fare and travel time',
        cheapest: 'Lowest estimated total fare first',
        fastest: 'Shortest travel time first'
    };

    // Mark the selected sort button and update the explanation shown below the buttons.
    function updateSortPresentation() {
        document.querySelectorAll('.sort-btn').forEach(function (button) {
            const selected = button.getAttribute('data-sort') === currentSort;
            button.classList.toggle('active', selected);
            button.setAttribute('aria-pressed', selected ? 'true' : 'false');
        });

        const status = document.getElementById('sort-status');
        if (status) {
            status.textContent = 'Sorted by ' + sortLabels[currentSort] +
                ' — ' + sortDescriptions[currentSort];
        }
    }

    // Sort cards already on screen; this works independently of AJAX.
    // Sort the trip cards already on screen by fare, duration, or the recommended score.
    function sortVisibleJourneyCards() {
        const list = document.getElementById('results-list');
        if (!list) return;

        const cards = Array.from(list.querySelectorAll('.journey-card'));
        if (cards.length < 2) return;

        function value(card, attribute) {
            const number = Number(card.getAttribute(attribute));
            return Number.isFinite(number) ? number : Number.MAX_SAFE_INTEGER;
        }

        if (currentSort === 'cheapest') {
            cards.sort(function (a, b) {
                return (value(a, 'data-sort-fare') - value(b, 'data-sort-fare')) ||
                    (value(a, 'data-sort-duration') - value(b, 'data-sort-duration'));
            });
        } else if (currentSort === 'fastest') {
            cards.sort(function (a, b) {
                return (value(a, 'data-sort-duration') - value(b, 'data-sort-duration')) ||
                    (value(a, 'data-sort-fare') - value(b, 'data-sort-fare'));
            });
        } else {
            const fares = cards.map(function (card) { return value(card, 'data-sort-fare'); });
            const durations = cards.map(function (card) { return value(card, 'data-sort-duration'); });
            const minFare = Math.min.apply(null, fares);
            const maxFare = Math.max.apply(null, fares);
            const minDuration = Math.min.apply(null, durations);
            const maxDuration = Math.max.apply(null, durations);

            function normalize(number, minimum, maximum) {
                return maximum === minimum ? 0 : (number - minimum) / (maximum - minimum);
            }

            function score(card) {
                return normalize(value(card, 'data-sort-fare'), minFare, maxFare) * 0.65 +
                    normalize(value(card, 'data-sort-duration'), minDuration, maxDuration) * 0.35;
            }

            cards.sort(function (a, b) {
                return (score(a) - score(b)) ||
                    (value(a, 'data-sort-fare') - value(b, 'data-sort-fare')) ||
                    (value(a, 'data-sort-duration') - value(b, 'data-sort-duration'));
            });
        }

        cards.forEach(function (card) {
            list.appendChild(card);
        });
    }

    // Native delegated clicks still work after the results list is redrawn.
    document.addEventListener('click', function (event) {
        const button = event.target.closest
            ? event.target.closest('.sort-btn')
            : null;
        if (!button) return;

        const selectedSort = button.getAttribute('data-sort');
        if (!Object.prototype.hasOwnProperty.call(sortLabels, selectedSort)) return;

        event.preventDefault();
        currentSort = selectedSort;
        updateSortPresentation();
        sortVisibleJourneyCards();
    });

    updateSortPresentation();

    // --- CORE RENDER LOGIC ---
    // Main search routine: filter the routes, calculate prices, sort journeys, and draw the cards.
    function renderResults() {
        const originId = $('#search-origin').val();
        const destId = $('#search-destination').val();
        const totalPax = getTotalTravelers();

        // 1. Filter base data
        // Keep only routes that match the selected origin, destination, operator, and price range.
        let filtered = allRoutes.filter(function (r) {
            // Origin/Dest match
            // Normalize both sides: PDO can return database IDs as strings.
            if (originId && Number(originId) !== Number(r.origin_port_id)) return false;
            if (destId && Number(destId) !== Number(r.destination_port_id)) return false;
            
            // Operator filter
            if (activeFilters.operators.length > 0 && !activeFilters.operators.includes(r.operator)) return false;
            
            // Price filter (Budget < 500, Mid 500-1500, Premium > 1500)
            const fare = parseFloat(r.base_fare);
            if (activeFilters.prices.length > 0) {
                let isMatch = false;
                if (activeFilters.prices.includes('low') && fare < 500) isMatch = true;
                if (activeFilters.prices.includes('mid') && fare >= 500 && fare <= 1500) isMatch = true;
                if (activeFilters.prices.includes('high') && fare > 1500) isMatch = true;
                if (!isMatch) return false;
            }
            return true;
        });

        // Expand route/schedule rows returned together by api.php.
        // This avoids firing one additional request for every route.
        // Convert the matching route/schedule rows into journey objects for the result cards.
        let journeys = filtered
            .filter(function (r) {
                return r.schedule_id !== null && r.schedule_id !== undefined &&
                    r.departure_time;
            })
            .map(function (r) {
                return {
                    route_id: r.id,
                    schedule_id: r.schedule_id,
                    operator: r.operator,
                    origin: r.origin,
                    destination: r.destination,
                    duration: parseFloat(r.duration_hours),
                    base_fare: parseFloat(r.base_fare),
                    departure: r.departure_time,
                    departure_date: currentDate
                };
            });

        // Estimate the same total shown on each trip card so "Cheapest"
        // sorts by the passenger total, including the terminal fee and
        // any eligible fare reductions, not just the stored base fare.
        // Estimate the same total shown on the card so Cheapest sorts by the complete group fare.
        journeys.forEach(function (journey) {
            if (window.FerryFareRules && typeof window.FerryFareRules.calculate === 'function') {
                const pricing = window.FerryFareRules.calculate(
                    journey.operator,
                    journey.base_fare,
                    travelers,
                    childAges,
                    25
                );
                journey.estimated_total = Number(pricing.totalAmount);
            } else {
                journey.estimated_total = (journey.base_fare + 25) * totalPax;
            }

            if (!Number.isFinite(journey.estimated_total)) {
                journey.estimated_total = (journey.base_fare + 25) * totalPax;
            }
        });

            // 3. Apply Time Filters
            if (activeFilters.times.length > 0) {
                journeys = journeys.filter(function (j) {
                    const hour = parseInt(j.departure.split(':')[0], 10);
                    if (activeFilters.times.includes('morning') && hour < 12) return true;
                    if (activeFilters.times.includes('afternoon') && hour >= 12 && hour < 18) return true;
                    if (activeFilters.times.includes('evening') && hour >= 18) return true;
                    return false;
                });
            }

            // 4. Sorting
            function fareValue(journey) {
                const value = Number(journey.estimated_total);
                return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
            }

            function durationValue(journey) {
                const value = Number(journey.duration);
                return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
            }

            if (currentSort === 'cheapest') {
                // Sort by the same estimated total displayed on the trip cards.
                journeys.sort(function (a, b) {
                    return (fareValue(a) - fareValue(b)) ||
                        (durationValue(a) - durationValue(b));
                });
            } else if (currentSort === 'fastest') {
                // Sort by travel duration first; use fare only for ties.
                journeys.sort(function (a, b) {
                    return (durationValue(a) - durationValue(b)) ||
                        (fareValue(a) - fareValue(b));
                });
            } else {
                // Recommended balances fare and duration on normalized scales.
                // This prevents pesos and hours from overpowering one another.
                const fares = journeys.map(fareValue);
                const durations = journeys.map(durationValue);
                const minFare = fares.length ? Math.min.apply(null, fares) : 0;
                const maxFare = fares.length ? Math.max.apply(null, fares) : 0;
                const minDuration = durations.length ? Math.min.apply(null, durations) : 0;
                const maxDuration = durations.length ? Math.max.apply(null, durations) : 0;

                function normalize(value, minimum, maximum) {
                    if (!Number.isFinite(value) || !Number.isFinite(minimum) ||
                        !Number.isFinite(maximum) || maximum === minimum) {
                        return 0;
                    }
                    return (value - minimum) / (maximum - minimum);
                }

                function recommendationScore(journey) {
                    return (normalize(fareValue(journey), minFare, maxFare) * 0.65) +
                        (normalize(durationValue(journey), minDuration, maxDuration) * 0.35);
                }

                journeys.sort(function (a, b) {
                    return (recommendationScore(a) - recommendationScore(b)) ||
                        (fareValue(a) - fareValue(b)) ||
                        (durationValue(a) - durationValue(b));
                });
            }

            // 5. Render HTML
            // Clear old results and update the trip count before showing the new list.
            const $list = $('#results-list').empty();
            $('#results-count').text(journeys.length + ' trips found');

            if (journeys.length === 0) {
                $list.html('<div style="text-align:center; padding:50px; background:white; border-radius:10px; color:#666;">No ferries match your filters. Try adjusting your search.</div>');
                return;
            }

            // The fare calculator is a separate script. Some local copies of
            // book.html may not yet include it, so load it before rendering.
            if (!window.FerryFareRules || typeof window.FerryFareRules.calculate !== 'function') {
                if (!fareRulesLoadAttempted) {
                    fareRulesLoadAttempted = true;
                    $list.html('<div style="padding:20px; background:#fff8e1; border:1px solid #f0d98c; border-radius:8px; color:#6b5500;">Loading trip fare details...</div>');
                    $.getScript('js/fare-rules.js')
                        .done(function () { renderResults(); })
                        .fail(function (xhr, status, error) {
                            console.error('Unable to load js/fare-rules.js:', status, error);
                            $list.html('<div style="padding:20px; background:#fff1f0; border:1px solid #e5aaa5; border-radius:8px; color:#8a2620;">Trips were found, but the fare calculator could not be loaded. Check that <strong>js/fare-rules.js</strong> exists in your ferry-ticketing-system folder, then refresh the page.</div>');
                        });
                } else {
                    $list.html('<div style="padding:20px; background:#fff1f0; border:1px solid #e5aaa5; border-radius:8px; color:#8a2620;">Trips were found, but fare calculation is unavailable. Check that <strong>js/fare-rules.js</strong> exists in your ferry-ticketing-system folder.</div>');
                }
                return;
            }

            // Calculate the price breakdown and append one card for each matching journey.
            journeys.forEach(function (j) {
                const terminalFee = 25;
                const pricing = window.FerryFareRules.calculate(j.operator, j.base_fare, travelers, childAges, terminalFee);
                const totalPrice = pricing.totalAmount;
                const discountLabel = pricing.discountTotal > 0
                    ? 'Discounts applied: ₱' + pricing.discountTotal.toFixed(2)
                    : 'No category discount available for these passenger ages';
                
                $list.append(`
                    <div class="journey-card" data-sort-fare="${Number(totalPrice)}" data-sort-duration="${Number(j.duration)}">
                        <div class="journey-header">
                            <div class="operator-brand">
                                <div class="operator-logo-frame${getOperatorLogoUrl(j.operator) ? '' : ' is-fallback'}">
                                    ${getOperatorLogoUrl(j.operator) ? `<img class="operator-logo" src="${getOperatorLogoUrl(j.operator)}" alt="${escapeHtml(j.operator)} logo" loading="lazy" decoding="async" onerror="this.onerror=null;this.closest('.operator-logo-frame').classList.add('is-fallback');this.remove();">` : ''}
                                    <span class="operator-logo-fallback" aria-hidden="true">${getOperatorInitials(j.operator)}</span>
                                </div>
                                <span class="operator-name">${escapeHtml(j.operator)}</span>
                            </div>
                            <span class="rating">⭐ 4.8 <span style="color:#999; font-weight:400;">(Sample)</span></span>
                        </div>
                        
                        <div class="journey-details">
                            <div class="time-block">
                                <strong>${formatTime12hr(j.departure)}</strong>
                                <span>${j.origin}</span>
                            </div>
                            <div class="duration-block">
                                <div class="line"></div>
                                <span>${j.duration < 1 ? Math.round(j.duration * 60) + ' min' : j.duration + ' hours'}</span>
                            </div>
                            <div class="time-block" style="text-align:right;">
                                <strong>Arrival</strong>
                                <span>${j.destination}</span>
                            </div>
                        </div>

                        <div class="journey-footer">
                            <div class="price-block">
                                <div class="price-label">from</div>
                                <div class="price-amount">₱${totalPrice.toFixed(2)}</div>
                                <div class="price-detail">Total for ${formatTravelerSummary()}</div>
                                <div class="price-detail">Passenger fares: ₱${pricing.fareSubtotal.toFixed(2)}</div>
                                <div class="price-detail">Terminal fees: ₱${pricing.terminalFeeTotal.toFixed(2)}</div>
                                <div class="price-detail">${discountLabel}</div>
                            </div>
                            <button class="btn-book" data-route="${j.route_id}" data-schedule="${j.schedule_id}" data-fare="${j.base_fare}">
                                Book now
                            </button>
                        </div>
                    </div>
                `);
            });
            sortVisibleJourneyCards();


    }

    // --- BOOKING ACTION ---
    // Trip cards are inserted dynamically, so use delegated click handling for Book Now.
    $(document).on('click', '.btn-book', function () {
        const $bookButton = $(this);
        const routeId = $bookButton.data('route');
        const scheduleId = $bookButton.data('schedule');
        const baseFare = parseFloat($bookButton.data('fare'));
        const totalPax = getTotalTravelers();
        const operator = $bookButton.closest('.journey-card').find('.operator-name').text();

        if (totalPax < 1) {
            alert('Please add at least one traveler.');
            return;
        }
        if (childAges.length !== travelers.children || childAges.some(function (age) {
            return !Number.isInteger(Number(age)) || Number(age) < 2 || Number(age) > 11;
        })) {
            alert('Please select an age from 2 to 11 for every child.');
            return;
        }
        if ((travelers.seniors > 0 || travelers.students > 0) &&
            !$('#discount-id-confirmed').is(':checked')) {
            alert('Please confirm that every Senior/Student passenger has valid proof of eligibility.');
            return;
        }

        // Calculate the fare breakdown that will be stored in the temporary booking draft.
        const pricing = window.FerryFareRules.calculate(operator, baseFare, travelers, childAges, 25);

        // Fetch current user info to prefill
        // Ask PHP for the signed-in user's name/email to prefill the passenger information.
        $.get(API + '?action=me', function (res) {
            const draft = {
                name: res.user ? res.user.name : '',
                email: res.user ? res.user.email : '',
                route_id: routeId,
                schedule_id: scheduleId,
                departure_date: currentDate,
                passengers: totalPax,
                regular_count: travelers.regulars,
                child_count: travelers.children,
                senior_count: travelers.seniors,
                student_count: travelers.students,
                discount_id_confirmed: $('#discount-id-confirmed').is(':checked'),
                child_ages: childAges,
                traveler_summary: formatTravelerSummary(),
                passenger_fares: pricing.passengers,
                fare_subtotal: pricing.fareSubtotal,
                discount_total: pricing.discountTotal,
                terminal_fee_total: pricing.terminalFeeTotal,
                total_amount: pricing.totalAmount,
                passenger_type: 'regular', // Retained for compatibility with the existing schema
                route_label: $('#search-origin option:selected').text() + ' → ' + $('#search-destination option:selected').text(),
                operator: operator,
                base_fare: baseFare,
                terminal_fee: 25 // Hardcoded default for simplicity
            };

            // Store the trip choices for the next page, then navigate to seat selection.
            sessionStorage.setItem('ferryDraft', JSON.stringify(draft));
            window.location.href = 'seat-selection.html';
        });
    });
});