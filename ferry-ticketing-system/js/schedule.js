// BEGINNER GUIDE: Called by the pier filter buttons in schedule.html.
// It first shows all schedule cards, then hides cards that belong to other piers.
function filterPier(pierName) {
    // Reset all cards first — same removeClass pattern as selector-explorer.html
    // Reset the previous filter: show all cards and remove the previous highlight.
    $(".schedule-card").removeClass("highlight").show();

    if (pierName === "all") {
        return; // Show everything
    }

    // Use jQuery attribute selector — same concept as [data-role=special]
    // Find all cards whose data-pier attribute matches the selected pier.
    const $matched = $('.schedule-card[data-pier="' + pierName + '"]');

    // Hide non-matching cards
    // Hide every card that is not in the matching collection.
    $(".schedule-card").not($matched).hide();

    // Highlight matching cards — same addClass("highlight") pattern
    // Highlight matching cards so the selected pier is visually clear.
    $matched.addClass("highlight");
}