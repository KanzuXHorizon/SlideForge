# ADR-022 Deck-scoped sources for periodic reports

Status · accepted for the recurring-report workflow

Store the bounded UTF-8 source and explicit column/slide mappings on the native deck. Materialize chart and KPI input rows and table cells through the existing model command path. The service revision transaction applies them together, and dry run reports old/new projections. Existing decks and older slide-local links retain their native v1 shape. New documents add optional fields. Deck duplication preserves stable report identities inside the new deck. Removing a binding from a source leaves its last committed values as ordinary slide data.

A report conclusion declares one slide title, two labeled period columns, a unit, an expected direction, and a sum over the same set of unique keys. Comparison uses decimal totals. Missing or invalid comparison data produces an explicit warning. Preview and refresh preserve title text even when data contradicts the authored conclusion. Review can replace it or retain it with an acknowledgement that resets on the next refresh. Stored projections use existing numeric and table limits. Until a user addresses an unresolved warning, the service blocks presentation exports containing the affected slide.

Validated under DATA-01, MOD-01/02, ACT-01/02 and EXP-02. This leaves the scene, presenter, renderer, import and Office chart formats unchanged. The PPTX contains an embedded workbook. The original CSV and mappings are carried in the native deck.
