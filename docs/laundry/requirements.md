# Confirmed requirements and pending decisions

## Current operation

Requests arrive by phone or WhatsApp. A shared collection/delivery team collects clothes and records quantities, service and garment-count notes. Laundry staff receives and tags individual garments, processes them, sorts by customer and returns them. Regular work often accumulates for processing together the following day. Urgent clothes may arrive between batches and incur an extra charge.

Customers can also drop off or collect at the counter. Arrival and return methods are independent, covering all four home/counter combinations.

## Confirmed service rules

| Code | Service | Billing input |
|---|---|---|
| PL | Premium Laundry | Kg |
| DC | Dry Clean | Garment type and pieces |
| WI | Wash & Iron | Kg |
| WF | Wash & Fold, described as washing and drying | Kg |
| SI | Steam Iron | Kg |

For non-DC services, capture garment counts in a note, such as shirts/pants. Individual garments still receive tags. Billing weight and physical garment count have distinct purposes.

## Explicit user decisions

- Workspace admins can set and change service rates, pricing rules, urgent fees and add-on charges. Each order retains its agreed prices when settings change.
- Digitize the collection and receiving slips completely.
- Capture promised delivery date and time at actual pickup. Counter intake captures the promised return date/time.
- Reuse the existing employee Attendance module.
- Allow optional marking of washing, drying, ironing and dryer/heating operations.
- Support a whole day's eligible garments in bulk and individual garment updates.
- Manage urgent work and its extra charges, with clear visibility for delivery staff.
- Use the existing tag printer through the computer's installed driver. Printer model identification is unnecessary for planning.
- Reuse NiWa modules and make broadly useful capabilities reusable.

## Confirmed policy & design decisions

1. **Billable weight finalization:** Finalized at **Laundry Receiving**. Home pickup captures provisional weight and/or garment count notes; receiving scale locks billable weight and logs any discrepancy with reason.
2. **Payment, advances & credit:** Commercial invoice is issued after Receiving verification (or at Counter intake). Payment is collected at Delivery or Counter handover, with optional admin-configured unpaid handover (credit). Doorstep advances before weighing are not in launch scope.
3. **Urgent fee & scope:** Admin configures the urgent fee formula in `LaundrySettings` (flat, percentage, or per-unit), and staff can mark either the whole order or specific categories/garments urgent.
4. **Rate cards & minimum kg:** Printed rate sheets (including Staff/Guest/Household sheets) are reference examples only; workspace admins set and update their own rate cards, categories, items, and prices in `LaundrySettings`. Minimum billing weight (e.g., 3 kg) is configurable per kg category in `LaundrySettings` (orders under the minimum are accepted and billed at the minimum, with optional override).
5. **Processing stages:** All stage tracking is strictly optional using a single unified stage list (`Washing`, `Drying`, `Ironing`, `Dry Cleaning`, `Rework`) without per-service stage rules or separate Drying vs. Heating splits.
6. **Partial handover:** Allowed and configurable in `LaundrySettings`. Handed-over and remaining packages are tracked separately, keeping the order in `PARTIALLY_HANDED_OVER` until all packages are delivered.
7. **Garment tags:** Category-wise sequence (e.g., `PL 1/4..4/4`, `DC 1/2..2/2`). Tags clearly label `Due: <date/time>`, return method (`Home` / `Counter`), and `URGENT` badge when applicable (replacing the ambiguous `C/I` shorthand).
8. **Attendance during assignment:** Show Attendance availability / missing-punch status as a visible warning during assignment without blocking assignment.
9. **Access control:** Use existing NiWa workspace roles (`owner`, `admin`, `member`, `viewer`) for launch; defer fine-grained price-hiding ACL to future scope.

## Remaining physical verification

- Actual tag dimensions, margins, feed, and barcode readability to be verified by physical sample printing on the existing thermal-transfer printer.

## Superseded assumptions

Printed charts include piece-priced ironing and household pricing units. The later explicit user rule establishes DC pieces and all other current categories kg as the active scope.

The Laundry business-type option initially inherited Services / Bookings defaults. The proposed operational workflow requires dedicated handling.

An earlier request to identify the printer model was withdrawn following the user's instruction.
