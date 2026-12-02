function filterPier(pierName) {
    // Reset all cards first — same removeClass pattern as selector-explorer.html
    $(".schedule-card").removeClass("highlight").show();

    if (pierName === "all") {
        return; // Show everything
    }

    // Use jQuery attribute selector — same concept as [data-role=special]
    const $matched = $('.schedule-card[data-pier="' + pierName + '"]');

    // Hide non-matching cards
    $(".schedule-card").not($matched).hide();

    // Highlight matching cards — same addClass("highlight") pattern
    $matched.addClass("highlight");
}