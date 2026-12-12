// BEGINNER GUIDE: Small reusable helpers for passenger-count checking and a basic fare total.
// The active multi-category booking flow uses fare-rules.js for its full fare breakdown.
// Standalone validation utility — inspired by decision.js and calculator.js
// This can be included alongside booking.js if you want extra validation.

// Convert the entered text into a number and return whether it is in the allowed range.
function validatePassengerCount(rawValue) {
    // Same parseFloat + isNaN pattern as calculator.js
    const count = parseFloat(rawValue);

    if (isNaN(count) || count < 1 || count > 10) {
        return { valid: false, message: "Passenger count must be a number between 1 and 10." };
    }
    return { valid: true, count: Math.floor(count) };
}

// Return the fixed fee associated with the older single-category passenger type field.
function getTerminalFee(passengerType) {
    // Same if/else branching as decision.js
    if (passengerType === "student") {
        return 20;
    } else if (passengerType === "senior") {
        return 0; // Seniors/PWDs free
    } else {
        return 25; // Regular
    }
}

// Multiply fare and fee by passenger count, then return the two subtotals and combined total.
function calculateBookingTotal(baseFare, numPassengers, passengerType) {
    const feePerPax = getTerminalFee(passengerType);
    const totalFare = baseFare * numPassengers;
    const totalFees = feePerPax * numPassengers;
    return {
        fare: totalFare,
        fees: totalFees,
        grandTotal: totalFare + totalFees
    };
}