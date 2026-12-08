# Laundry workflow and implementation plan

Planning baseline saved on 7 December 2026. Exact schemas, APIs, permissions and events must follow NiWa specifications and verified existing contracts during implementation.

## Connected operational records

| Concept | Responsibility |
|---|---|
| Customer order | Customer, services, billing quantities, agreed amounts, promised return and payment links |
| Garment | Individual tag, service category, last recorded stage and history |
| Processing batch | Selected garments processed together |
| Pickup/delivery visit | Employee assignment, address, timing and custody/handover |
| Attendance | Existing shifts, punches, breaks, leave and corrections |

An order can span batches. A batch can contain garments from multiple orders. Customer identity remains attached to each garment.

## End-to-end flow

Phone/WhatsApp request → pickup assignment → digital collection → receiving verification → tags → regular/urgent processing → sorting/checking → packing/Ready → home delivery or counter collection → handover/payment update.

Counter drop-off starts at digital receiving. Support home pickup/home delivery, home pickup/counter collection, counter drop-off/home delivery, and counter drop-off/counter collection. The same employee pool handles both visit types with independent assignments.

## Digital intake inputs

### Pickup request

Customer, phone, pickup address, requested pickup date/time, assigned employee and available instructions. Weight/count can be unknown until collection.

### Actual collection or counter intake

- Customer and arrival/return methods.
- PL/DC/WI/WF/SI categories and separate category quantities.
- DC garment types/pieces; other categories kg plus garment-count note.
- Condition notes/photos where needed.
- Regular/urgent priority, applicable charge and scope.
- Promised delivery/collection date and time.
- Return address when home delivery applies.
- Advance payment when taken.

Generate an order reference and digital acknowledgment. Show services, quantities, promised return and confirmed charges; identify any amounts awaiting confirmation. Send via existing messaging capability when available.

### Receiving

Open the same collection record, verify actual quantities, preserve originals and record corrections with reasons. Communicate price changes. Confirm physical garment count and print tags. Counter intake can combine collection and receiving in one interaction.

## Tags

Each garment links to its order/category. An order with 5 kg WI and 10 garments gets 10 tags while billing remains 5 kg.

Proposed tag content includes branch, customer, order reference, category, category-wise garment sequence (e.g., `PL 2/4`), barcode, `Due: <promised date/time>`, return method (`Home` / `Counter`), and `URGENT` badge when applicable.

Support Print all, Print selected and Reprint through the installed printer driver. Reprints preserve garment identity. Verify real output size, alignment and barcode scanning. Physical attachment and successful printing are distinct steps.

## Daily batches and physical loads

Track received date separately from planned processing date. Filter by date, category, last recorded stage, urgency and promised deadline.

Select eligible garments into a batch. Example: of 120 WI garments received yesterday, 110 are selected for washing, 6 are on hold and 4 urgent garments have already advanced.

Bulk updates apply to the selected eligible garments. Preview affected/excluded counts. New arrivals do not silently enter an existing selection.

A daily group may span multiple machine loads. Optional load tracking allows selected garments to be assigned to named machines. Retain membership history and prevent simultaneous conflicting load assignments.

Only display measured/recorded load weights. A subset of garments from a kg-priced order does not establish that subset's weight.

## Optional operation marking

| Operation | Optional details |
|---|---|
| Washing | Start/end, machine, operator |
| Drying | Start/end, drying method / machine |
| Ironing | Start/end, station/operator |
| Dry cleaning | Start/end |
| Rewash/rework | Garments, reason, repeat operation |

All stage tracking is strictly optional using this single unified stage list without per-service stage rules or separate drying vs. heating splits.

Record actor and entry time. If late entry is supported, retain actual operation time separately and audit corrections.

Staff can mark Processing complete without entering every intermediate operation. Omitted times remain unknown. Show last recorded stage and gaps honestly. Receiving, completion, packing and handover still require explicit confirmation.

## Individual and bulk consistency

Batch, order-level and individual actions update the same garment records. A garment processed separately leaves its shared active load with history preserved.

Example: one shirt advances from a 50-garment washing group to urgent ironing. A subsequent drying action on the original group excludes that shirt.

Validate transitions and concurrent edits. Return updated, skipped and failed counts. Retry only eligible failed work without duplicate events/history. Rework records a new operation while retaining previous work.

## Urgent work

Capture urgency scope, agreed surcharge and promised deadline. Apply the urgent-fee rule set by the workspace admin.

Provide urgent filters and visual identification across processing, tags and delivery. Allow urgent batches or individual processing independent of regular daily work. Alert responsible staff as commitments approach or pass.

For partial urgency within a kg category, use separately measured weight or an agreed surcharge. Do not estimate per-garment prices from order weight. Actual readiness governs dispatch.

## Sorting and packing

Use scan/manual tag lookup to assemble garments by customer/order. Show packed/expected counts per category, such as WI 8/10 and DC 2/2.

Duplicate scans do not increase counts. Flag wrong-order garments, missing items, damage and rework. Record packages when an order spans multiple packages. Explicitly confirm completion and reconciliation before Ready.

Missing optional stage logs do not alone block packing. Partial handover is supported and configurable in `LaundrySettings`; when used, handed-over and outstanding garments/packages are tracked separately.

## Delivery and counter collection

Home-delivery staff sees customer/address, promised time, urgency, ready packages and balance. Record custody at dispatch and acknowledgment/actual time at handover.

Counter staff opens the same order to hand over ready packages and record payment.

Failed delivery records reason, rescheduling and whether packages remain with the driver or returned to laundry. Preserve promised-time changes and customer communications. Payment and fulfillment states remain distinct; unpaid handover follows business policy.

## Attendance

Enable existing Attendance for Laundry workspaces. Reuse punches, breaks, shifts, rosters, leave, team register and corrections. Display availability and missing-punch warnings during assignment without blocking assignment.

Link work history through existing employee identity. Operational updates do not fabricate attendance punches. Existing work assignments also affect availability.

## Existing modules and changes

| Existing area | Reuse/modification |
|---|---|
| CRM/Contacts | Customer identity, history, addresses and laundry links |
| WhatsApp | Conversations, request-to-order actions, templates and updates |
| Products/Services/Units | Five categories, DC garment catalogue, kg/piece units and admin-configured rates |
| Sales | Commercial orders, invoice/payment links, urgent charges and correct service fulfillment |
| Attendance | Existing employee flows and assignment availability display |
| Tasks | Follow-ups and reminders with explicitly supported links |
| Media | Condition photos and acknowledgments |
| Audit/realtime/queues | Existing infrastructure with documented laundry integration |
| Finance | Existing accounting/expense integration |
| Inventory/Purchasing | Consumables such as detergent/packaging when required |

The inspected Sales confirmation path requires a fulfillment location and invokes stock adjustment for every line. Correct service-order handling at the source and verify physical-product regressions before relying on this integration.

Inspect current entity/custom-field/automation contracts before extending them. Exact data contracts must be established from the repository's specifications and implementation.

## New capabilities

### Laundry Operations

Digital receiving, garment identities, tags, daily batches, optional machine/station history, individual/bulk updates, regular/urgent work, rework, sorting, packing and readiness. Basic machine/load tracking belongs here.

### Pickup & Delivery

Reusable visits, employee assignments, addresses, timings, custody, acknowledgment, failed attempts and rescheduling.

Sales owns commercial amounts. Laundry Operations owns service execution and garment custody.

## Screens and dashboard

New intake; Orders; Receiving & tags; Processing; Sorting & packing; My visits; existing Attendance; Today dashboard.

Dashboard shows expected pickups/deliveries, due/overdue orders, urgent work, last recorded stages, ready packages, discrepancies, balances and attendance. Display tracking gaps rather than inferred operation timings.

## Automation

Confirmed actions update work lists and trigger acknowledgments, Ready notices, dispatch/handover updates and deadline alerts. Use existing queues, messaging and realtime infrastructure after defining supported events/actions.

Repeated taps/retries must not duplicate orders, charges, invoices or notifications. Physical stage completion requires explicit evidence from staff, or a future verified machine integration.

## Implementation sequence

| Phase | Deliverable | Evidence |
|---|---|---|
| 1 | Business rules, contracts and service-order handling | Kg/piece calculation and Sales service tests |
| 2 | Digital collection/counter intake and receiving | Four arrival/return combinations |
| 3 | Garments and tags | Actual print, scan and reprint |
| 4 | Batches, individual updates and urgent handling | Split loads, concurrency and retries |
| 5 | Packing, visits and handover | Missing items, duplicate scans and failed delivery |
| 6 | Attendance visibility, notifications and dashboard | Attendance regressions and messaging retries |
| 7 | Controlled real-order pilot | Full-day collection-to-return reconciliation |

Each code slice requires appropriate tests, typecheck, build and diff review.

## Acceptance coverage

- Mixed WI kg and DC pieces.
- Kg billing with individual garment tags.
- Valid completion with optional logs omitted.
- Urgent garment removed from regular batch.
- Concurrent single/bulk edits and partial failure/retry.
- Duplicate scans and tag reprints.
- Rework, damage, quantity discrepancies and missing garments.
- All arrival/return combinations.
- Failed delivery, custody return and partial handover if approved.
- Payment/invoice retry consistency and physical-product Sales regressions.
- Cross-workspace tag/order access rejected.
- Late entries preserve actual and recorded times.
- Attendance remains correct during operational assignments.

See requirements.md for unresolved policies. This plan requires implementation tests and a real-order pilot before operational reliability can be claimed.
