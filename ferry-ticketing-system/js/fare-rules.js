// BEGINNER GUIDE: Shared passenger fare calculator used by the search and seat pages.
// It applies supported discounts, creates a fare entry per person, adds terminal fees,
// and returns totals that the interface can display consistently.
// ============================================================
// ============================================================
// js/fare-rules.js — Operator-aware passenger fare calculations
// Source notes are recorded beside the rules so they can be reviewed.
// ============================================================

(function (window) {
    'use strict';

    // Round money to two decimal places so fare totals display like normal currency.
    function roundMoney(value) {
        return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
    }

    // Choose the discount percentage from the operator name, passenger category, and child age.
    function getDiscount(operator, category, childAge) {
        const name = String(operator || '').toLowerCase();

        // Republic Act 11314: 20% on domestic regular fares for eligible
        // currently enrolled students; no stacking with another discount.
        if (category === 'students') return 20;

        // Republic Act 9994: 20% senior-citizen fare discount. The route
        // schema stores one base_fare value and does not itemize VAT, so this
        // calculator applies the 20% discount to that stored fare only.
        if (category === 'seniors') return 20;

        if (category !== 'children' || childAge === null || childAge === undefined ||
            childAge === '' || !Number.isInteger(Number(childAge))) {
            return 0;
        }

        const age = Number(childAge);

        // Cokaliong: ages 0-2 travel free; ages 3-11 receive 50% off.
        if (name.includes('cokaliong')) {
            if (age <= 2) return 100;
            if (age <= 11) return 50;
        }

        // SuperCat: ages 1-2 use a flat PHP 25 infant fee (below);
        // ages 3-11 receive 50% off.
        if (name.includes('supercat') && age >= 3 && age <= 11) return 50;

        // Montenegro: published child fare applies to ages 3-7 only.
        if (name.includes('montenegro') && age >= 3 && age <= 7) return 50;

        // FastCat: 3 years and below are free; ages 4-7 receive the
        // published student/child rate (about 20% below full fare).
        if (name.includes('fastcat')) {
            if (age <= 3) return 100;
            if (age >= 4 && age <= 7) return 20;
        }

        // Other operators publish age/height-specific, counter-only, or
        // unquantified child rates. Do not guess a percentage.
        return 0;
    }

    // Calculate each traveler's price and combine the individual fares into a booking total.
    function calculate(operator, baseFare, counts, childAges, terminalFee) {
        const fare = Number(baseFare);
        const fee = Number(terminalFee || 0);
        const passengers = [];
        const lineItems = [];
        let discountTotal = 0;

        // Calculate one passenger's discount and save a detailed line item in the passengers array.
        function addPassenger(category, label, age) {
            const discountPercent = getDiscount(operator, category, age);
            const fullFare = roundMoney(fare);
            const operatorName = String(operator || '').toLowerCase();
            let discountedFare = roundMoney(fullFare * (1 - discountPercent / 100));

            // SuperCat publishes a flat PHP 25 infant fee for ages 1-2.
            if (category === 'children' && operatorName.includes('supercat') && Number(age) === 2) {
                discountedFare = 25;
            }

            const discountAmount = roundMoney(Math.max(0, fullFare - discountedFare));

            passengers.push({
                category: category,
                label: label,
                age: age === undefined ? null : age,
                fullFare: fullFare,
                discountPercent: discountPercent,
                discountAmount: discountAmount,
                fare: discountedFare
            });
            discountTotal += discountAmount;
        }

        // Run once for every Regular passenger.
        for (let i = 0; i < Number(counts.regulars || 0); i++) {
            addPassenger('regulars', 'Regular');
        }
        // Calculate each child separately because the rule may depend on that child's age.
        (childAges || []).forEach(function (age, index) {
            addPassenger('children', 'Child ' + (index + 1),
                age === null || age === undefined || age === '' ? null : Number(age));
        });
        // Add one Senior fare line for each Senior passenger.
        for (let i = 0; i < Number(counts.seniors || 0); i++) {
            addPassenger('seniors', 'Senior');
        }
        // Add one Student fare line for each Student passenger.
        for (let i = 0; i < Number(counts.students || 0); i++) {
            addPassenger('students', 'Student');
        }

        // Add all passenger fares; terminal fees are calculated separately using passenger count.
        const fareSubtotal = roundMoney(passengers.reduce(function (sum, p) {
            return sum + p.fare;
        }, 0));
        const terminalFeeTotal = roundMoney(passengers.length * fee);

        const summary = [
            Number(counts.regulars || 0) ? Number(counts.regulars) + ' Regular' + (Number(counts.regulars) === 1 ? '' : 's') : '',
            (childAges || []).length ? childAges.length + ' Child' + (childAges.length === 1 ? '' : 'ren') : '',
            Number(counts.seniors || 0) ? Number(counts.seniors) + ' Senior' + (Number(counts.seniors) === 1 ? '' : 's') : '',
            Number(counts.students || 0) ? Number(counts.students) + ' Student' + (Number(counts.students) === 1 ? '' : 's') : ''
        ].filter(Boolean).join(', ');

        return {
            passengers: passengers,
            fareSubtotal: fareSubtotal,
            discountTotal: roundMoney(discountTotal),
            terminalFeeTotal: terminalFeeTotal,
            totalAmount: roundMoney(fareSubtotal + terminalFeeTotal),
            summary: summary
        };
    }

    // Expose the calculator on window so other page scripts can use the same fare rules.
    window.FerryFareRules = {
        calculate: calculate,
        getDiscount: getDiscount,
        roundMoney: roundMoney
    };
})(window);
