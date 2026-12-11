# NiWa Laundry Technical Requirements Document

Version 1.0 · 7 December 2026 · Design proposal based on repository inspection

## 1. Purpose and authority

Deliver laundry operations as an additive, workspace-enabled business capability. Existing NiWa functionality, existing customers, stored documents, module contracts and workflows remain supported. Laundry-specific inputs, rules and screens belong to the laundry capability. Shared changes are narrow integration points with explicit backward compatibility tests.

This TRD defines proposed new contracts. Names labelled proposed are design decisions for implementation review, not claims that those entities/routes/events already exist. Current implementation findings have source links in section 3. Pending business policies are listed in section 22. Resolve affected policies before activating dependent behavior.

Read with [confirmed requirements](requirements.md), [workflow plan](workflow-plan.md), [physical references](references.md) and [research](research.md). The user's latest rule establishes DC billing by pieces and PL/WI/WF/SI by kg, including where older printed rates differ.

Authoritative architecture/domain/schema specifications under NiWa-backend/CRMLEARNING and implementation plans under CRMIMPLIMENTAIONDOC govern shared platform contracts. Adopt new laundry contracts through the same specification process.

## 2. Scope and compatibility requirements

| ID | Requirement |
|---|---|
| COMP-01 | Preserve routes, DTOs, stored values and behavior used by existing businesses unless an explicitly reviewed additive extension applies. |
| COMP-02 | Business type selects recommended modules and navigation. Server authorization depends on workspace membership, enabled capabilities and action permissions. |
| COMP-03 | All laundry data is workspace scoped. Two workspaces may contain the same readable order number without sharing data. |
| COMP-04 | Laundry settings apply only to laundry records. Existing Sales, CRM, Attendance and Inventory keep their established meaning. |
| COMP-05 | Existing non-laundry Sales records retain legacy confirmation/cancellation behavior even after deployment or business-type changes. |
| COMP-06 | Ordinary Sales forms and records do not acquire compulsory laundry inputs. |
| COMP-07 | New module records default disabled for existing workspaces. Owner explicitly enables the laundry setup. |
| COMP-08 | Changing business type preserves existing records and module selections. Existing in-flight work remains accessible under enabled modules. |
| COMP-09 | Adding future industries follows the same module/preset pattern with separate domain contracts. Build only the laundry domain and reusable visit capability now. |
| COMP-10 | Rollback retains new data and established financial history. Deployment rollback cannot reintroduce inventory movement for service-only laundry orders. |

Launch scope covers digital pickup/counter intake, receiving, garment tags, mixed service categories, optional operation tracking, daily/bulk/individual updates, urgency, packing, pickup/delivery/counter handover, payments through established Sales contracts, and Attendance reuse.

Machine control, automatic route optimization, payroll, franchise consolidation and arbitrary workflow designers are future scope. Manual operation recording and existing driver printing satisfy current requirements.

## 3. Verified codebase findings

Paths are relative to this document. Findings describe inspected source, not runtime certification.

| Area | Current implementation | Design consequence |
|---|---|---|
| [Registry](../../NiWa-backend/src/modules/module-registry/module-registry.ts) | BusinessTypeId includes laundry, currently using booking defaults. Module definitions carry dependencies. | Add laundry and pickup_delivery module definitions and update only the laundry preset. |
| [Onboarding application](../../NiWa-backend/src/modules/module-registry/workspace-module.service.ts) | Resolves dependencies, stores selectionSource/catalog version, enables requested modules. | Extend established setup flow and use its version conflict behavior. |
| [Workspace onboarding model](../../NiWa-backend/src/models/workspace-onboarding.model.ts) | businessTypeId and workflow preset/version are persisted. | Keep stable business type and use a new laundry preset version. |
| [Web experience](../../NiWa-frontend/lib/workspace/use-workspace-experience.ts) | Laundry shares unsupported booking mapping. | Add a laundry-only experience branch gated by enabled capability. |
| [Navigation](../../NiWa-frontend/components/layout/navigation.ts) | Entries carry moduleKey and management flags. | Add module-aware laundry links through this metadata. |
| [Product](../../NiWa-backend/src/models/product.model.ts) and [variant](../../NiWa-backend/src/models/product-variant.model.ts) | SERVICE exists; variants require sellingPrice and unitId. | **Amended (11 Dec 2026):** Sales supports validated non-catalog `SERVICE` lines (`lineType: "SERVICE"`). Laundry maintains its own services, DC `itemId` rates, add-ons and urgent fees without requiring `Products` or `SERVICE` variants. |
| [Sales lines](../../NiWa-backend/src/models/shared/sales-line.schema.ts) | Product/variant snapshots, units, quantity >= 0.001, taxes and discounts. | Reuse money/quantity contracts. Laundry adds category validation at its own boundary. |
| [Sales validator](../../NiWa-backend/src/modules/sales/sales.validator.ts) | Customers are workspace-scoped PERSON or COMPANY with snapshots. | Reuse canonical customer validation rather than creating laundry customers. |
| [Order service](../../NiWa-backend/src/modules/sales/orders.service.ts) | Confirmation requires inventory location and adjusts every line; cancellation restores lines. Confirmed orders restrict edits. | Add explicit laundry-linked service-only behavior across lifecycle paths with legacy fallback. |
| [Invoices](../../NiWa-backend/src/modules/sales/invoices.service.ts) | Order must be confirmed/fulfilled; one active draft/issued invoice; only drafts editable. | Finalize commercial inputs before issuing; handle later changes through established financial correction workflows. |
| [Payments](../../NiWa-backend/src/modules/sales/payments.service.ts) | invoiceId required; payment requires issued eligible invoice; idempotency supported. | Unallocated pickup deposits are an unresolved domain dependency. |
| [Permission middleware](../../NiWa-backend/src/middleware/permission.ts) | owner/admin/member WRITE, viewer READ. Target string does not implement fine-grained role ACL. | Operational job labels do not create new roles. Assigned-only visit access needs a local ownership check. |
| [Attendance routes](../../NiWa-backend/src/modules/attendance/attendance.routes.ts) | Punches, breaks, register, corrections, shifts, rosters and policies. | Reuse module and existing manage rules. |
| [Transactions](../../NiWa-backend/src/utils/transaction.ts) | runInTransaction accepts parentSession. | Compose financial/operational writes within supported transactions. |
| [Sequence service](../../NiWa-backend/src/services/sequence.service.ts) | Atomic workspace-scoped counters. | Reuse with proposed laundry sequence keys. Gaps after aborted transactions are acceptable. |
| [Media routes](../../NiWa-backend/src/modules/media/media.routes.ts) | Authenticated workspace uploads, 20 MiB upload ceiling. | Reference verified workspace media, inherit storage/security limits. |
| [CRM events](../../NiWa-backend/src/infrastructure/events/crm-events.ts) | Explicit event/entity union; in-process listeners catch failures. | Durable laundry delivery needs persisted intent and queue recovery. |
| [Queues](../../NiWa-backend/src/infrastructure/queue/queue.constants.ts) | Named typed queues and shared Redis factory. | Register new laundry job contracts through existing infrastructure only where needed. |
| [Realtime](../../NiWa-backend/src/infrastructure/realtime/realtime.events.ts) | Central event constants. | Add explicit laundry invalidation events using workspace room conventions. |

The record-type specification is more restrictive than some current Sales custom-field calls. Reconcile applicable current code/spec before extending CRM entities. Laundry core fields remain typed domain fields.

## 4. Architecture and activation

### 4.1 Proposed module keys

- `laundry` owns intake, receiving, garment identity, batches, tracking, packing and operational settings. Dependency is `sales` (catalog-independent; `products` is optional).
- `pickup_delivery` owns visits, assignment, custody and attempts. Initial supported subject is a validated laundry order. Dependency is existing CRM capability.
- `attendance` stays the existing independent module and is recommended in the laundry preset.

Laundry preset recommends laundry, pickup_delivery and attendance alongside existing communication/customer capabilities. Finance remains optional according to existing posting integration. Inventory/Purchasing apply to consumables when enabled.

The registry has no inspected business-specific availability filter. Add optional module metadata `supportedBusinessTypes` for newly restricted modules and validate it on fresh activation. Existing definitions with this metadata absent preserve current availability. Initial laundry/pickup_delivery onboarding availability is laundry. Future reuse adds explicitly supported subjects and presets.

Existing enabled capabilities remain available when the business-type label changes. The business type does not replace permissions and cannot rewrite old order semantics.

### 4.2 Setup/version behavior

Increment catalog/preset versions through established constants. Existing laundry.v1 workspaces receive a setup review, not an automatic migration into active operations. Preserve user-disabled choices. Create service mappings idempotently using stable codes. Workspace admin configures rates and pricing rules and verifies units before commercial activation.

Use existing SETTING_UP/READY/NEEDS_ATTENTION states. Track readiness for service mappings and rates, delivery settings and printing calibration. Unpriced WF/SI entries may be saved as operational estimates with pricing pending; issuing a bill requires confirmed amounts.

### 4.3 Disable/change behavior

Reject disabling laundry while unresolved physical custody or open operations exist, with counts and an actionable explanation. Reject dependency removal while dependents are enabled. Apply this new rule to these new capabilities at their activation/disable boundary. Preserve existing module behavior elsewhere.

Closed records remain stored. Re-enable restores access. Financial documents retain existing Sales access. Owner receives a warning about module consequences before changing setup. No destructive migration is implied by business-type selection.

## 5. Domain model proposal

All names below are new proposed contracts. Use existing Mongoose timestamps, workspaceId schema type (string), ObjectId references and audit utilities. Common mutable documents have `revision` integer incremented on successful writes. Always filter referenced documents by workspace.

### 5.1 LaundrySettings

One document per workspace. Fields include schemaVersion, serviceMappings, processingStage configuration, tracking preferences, printing layout, policy selections and effective timezone. Service mapping identifies fixed category code, billing mode, rate/minimum-weight rules and readiness. DC garment options carry a stable laundry-owned embedded `itemId` (`dc_<hex>`). Legacy `productVariantId` fields remain optional compatibility metadata only. Never silently seed unconfirmed prices from images.

Settings snapshot/version is stored with each order so later pricing or workflow changes do not reinterpret existing records. Bounded embedded configuration is appropriate. Store agreed policy changes in audit history.

### 5.2 LaundryOrder

| Group | Proposed fields and validation |
|---|---|
| Identity | workspaceId, orderNumber, revision, createdBy, updatedBy; sequence unique per workspace |
| Customer | customerType PERSON/COMPANY, customerId, existing-format customerSnapshot; optional validated conversationId |
| Source | PHONE/WHATSAPP/COUNTER plus optional source note; separate from physical arrival |
| Fulfillment | arrivalMethod HOME_PICKUP/COUNTER_DROP_OFF, returnMethod HOME_DELIVERY/COUNTER_COLLECTION |
| Addresses | pickup and return address snapshots; required for corresponding home visits |
| Time | collectedAt, receivedAt, promisedReturnAt UTC plus captured timezone, actualClosedAt |
| Service groups | Stable embedded group IDs; code; notes; billing mode; collected quantity; received quantity; garment count; verified DC item rows |
| Pricing | pricingStatus PENDING/CONFIRMED, settings version, DC `itemId` references (legacy `productVariantId` fallback), agreed custom prices where authorized, surcharge breakdown; commercial totals derive from Sales |
| Priority | NORMAL/URGENT, affected group/garment scope, agreed deadline, surcharge scope |
| Links | nullable salesOrderId until commercial finalization; existing invoice/payment links resolved through Sales |
| Operations | lifecycle, disposition, discrepancy flags, derived counts and revision |

Proposed lifecycle is REQUESTED, COLLECTED, RECEIVED, PROCESSING, READY, PARTIALLY_HANDED_OVER, COMPLETED, CANCELLED. DISPUTE/HOLD/REWORK are exception information and garment facts, not a destructive replacement of custody history. Payment state comes from Sales.

Category group quantities are independent. Kg is finite and positive once confirmed; DC pieces are positive integers. Do not require an unmeasured weight on request creation. Null is distinct from zero. Confirmed collection requires promisedReturnAt, actual supplied quantities and customer identity. When final weight is deferred, explicitly label it provisional.

Garment-count notes are retained as supplied. Operational identity needs a verified count at tag generation. No requirement to convert all kg garment notes into per-type billed lines.

### 5.3 LaundryGarment

workspaceId, orderId, serviceGroupId, stable garmentNumber, opaque barcodeToken, sequence, optional garment description, serviceCode snapshot, priority, processingStatus, activeBatchId, activeOperationId, packageId, custody status, exception details, revision and audit fields.

Garments are separate records for independent concurrency and indexed lookup. Barcode contains an opaque identifier, not phone/address. API lookup still requires workspace access. Never use ProductVariant.barcode as the unique customer-garment identity.

Printing changes do not generate new garment identities. If count decreases after tags exist, retire specific unprocessed identities with reason instead of renumbering existing garments. Additional garments append identities. Record tag-template version and print attempts in history.

### 5.4 LaundryBatch and operation history

Batch identifies a fixed garment selection, processing date, service/stage scope, machine/load if supplied, actor and status. Batch can span orders within a workspace. Membership is explicit; a saved filter does not remain a live selection.

Use membership records for potentially large selections, with batchId, garmentId, membership state and revision. Completed membership remains queryable. Enforce only one active physical load per garment.

Operation history is append-only and stores commandId, garmentId/batchId, stage, START/COMPLETE/TRANSFER/CORRECTION/REWORK action, machine/station reference, operator, actual time, recorded time, previous/new revision and correction reason when relevant. Group common batch metadata; preserve per-garment outcomes.

Optional machines/stations have workspace, readable name, type and active state. Types initially cover WASHER/DRYER/IRONING/DRY_CLEANING/OTHER configured station. Heating semantics remain a setup decision. Machine capacity cannot be checked from estimated weights.

### 5.5 LaundryPackage

workspaceId, orderId, packageNumber, immutable packed membership snapshot with subsequent audited changes, status, packedBy/At, rack note if used, revision. A garment can belong to only one active package. Handover uses package identity and exact garment manifest.

### 5.6 PickupDeliveryVisit

workspaceId, visitNumber, type PICKUP/DELIVERY, supported subject type LAUNDRY_ORDER, subjectId, assignedUserId, scheduled window, address snapshot, status, package manifest, revision. Attempts retain outcome, occurredAt, actor, reason, acknowledgment media and custody result.

Future subject types require registered validators and explicit module contracts. Initial requests cannot submit arbitrary entity names. Pickup can link to a REQUESTED laundry order before quantities exist.

### 5.7 Command receipts and notification intents

Persist operation command ID, workspace, request hash, fixed target selection, status, per-target outcomes and response reference for multi-item mutations. Same key/same payload resumes or returns prior result; same key/different payload returns 409.

Persist notification intent with event ID, order/revision, destination, template action, delivery state, retry count and message reference in the business transaction. This provides recovery between Mongo commit and queue enqueue. Reuse an existing equivalent if implementation inspection discovers one; the inspected in-process CRM publisher does not provide this guarantee.

### 5.8 Index requirements

Proposed indexes, verified against query plans before release:

- Unique workspace + orderNumber; workspace + lifecycle + promisedReturnAt; workspace + customerId + createdAt.
- Unique workspace + barcodeToken and workspace + orderId + garmentNumber; workspace + orderId; workspace + processingStatus + priority.
- Unique workspace + batchId + garmentId membership; workspace + active batch/status.
- History workspace + garmentId + recordedAt; command/target uniqueness for replay protection.
- Unique workspace + commandId; notification event/action dedupe key.
- Visit workspace + assignedUserId + scheduled time/status; package workspace + orderId.
- Unique partial workspace + salesOrderId when linked, preventing multiple laundry parents for one commercial order.

Avoid unbounded histories embedded in orders. Paginate garments, histories and work lists. Index creation and duplicate checks are part of migration review.

## 6. State machines and invariants

### 6.1 Order transitions

| Command | Preconditions | Result |
|---|---|---|
| Create request | Valid customer/address or supported draft identity capture | REQUESTED, no fabricated quantity |
| Confirm collection | Valid service inputs and promised return time | COLLECTED, original receipt snapshot |
| Confirm counter receipt | Intake plus received verification | RECEIVED in one transaction |
| Receive pickup | COLLECTED and reconciled receipt | RECEIVED, discrepancies retained |
| Start work | Received garments, no blocking hold | PROCESSING derived from garment action |
| Mark Ready | All required garments completed/reconciled and packed | READY |
| Dispatch | Ready selected packages and delivery visit | Custody transfers to assigned driver; readiness remains meaningful |
| Partial handover | Approved policy and selected package reconciliation | PARTIALLY_HANDED_OVER |
| Final handover | All required packages handed over | COMPLETED; commercial fulfillment coordinated |
| Cancel before custody | Request with no garments collected | CANCELLED |
| Cancel after custody | Reason, explicit unprocessed-garment return/financial disposition | Close only after custody resolved |

Cancellation cannot make collected garments disappear. Cancellation after issued invoice/payment follows Sales correction/refund rules. A completed order's service complaint becomes explicit rework/correction history, preserving prior handover.

### 6.2 Garment processing

Canonical high-level status is RECEIVED, IN_PROCESS, PROCESSING_COMPLETE, PACKED, HANDED_OVER. Optional active operation uses a single unified stage list: WASHING, DRYING, IRONING, DRY_CLEANING, or REWORK (no per-service stage rules or separate heating split). Waiting states describe the next expected operation only when actually selected.

START records actual start or current time; COMPLETE must not precede start. Staff may record completion without a start, leaving start unknown.

Mark Processing complete bypasses optional intermediate logs while recording who attested completion. It does not assert that every possible machine operation occurred. Rework explicitly reopens processing, unpacks affected garments and invalidates Ready as required. Handed-over garments require returned custody before rework.

### 6.3 Aggregate behavior

Order progress derives from garment facts and exceptions. One advanced garment never advances all siblings. An urgent item removed from a batch is excluded from later bulk actions. New or held garments cannot be captured by date-only updates.

Packing invariants require exact order membership, distinct garment IDs and no unresolved blocking discrepancy. A count note is not a substitute for confirmed garment membership at packing.

## 7. Billing and shared Sales changes

### 7.1 Commercial mapping (Amended 11 Dec 2026 — Catalog-Independent)

**Supersession note:** The prior requirement that every laundry weight service, DC item, add-on and urgent charge reference a `SERVICE` product variant is superseded by the user-authorized Global Laundry, Sales and Finance Decoupling Plan (11 Dec 2026).

Laundry maintains PL/WI/WF/SI service rates and minimum-weight rules, DC garment items (`itemId`), add-on rates and urgent fee policies directly in `LaundrySettings`. At `confirm-price`, Laundry constructs validated non-catalog Sales lines (`lineType: "SERVICE"`, `stockPolicy: "NONE"`) using Laundry's own descriptions, units (`KG` / `PCS` / `JOB` / `SVC`), quantities and agreed rates, without resolving live `Products` or `Units`.

Do not assign taxes based on a photo. Use workspace billing configuration. Rate ranges require an explicit agreed amount. Missing rates remain pending rather than zero/free. Preserve agreed prices in Sales snapshots (`agreedRatePerUnit` / `dcItems[].agreedRate` captured at intake are preserved across subsequent settings edits).

Workspace admins configure service rates, pricing rules, urgent fees and add-on charges in Laundry settings. Apply the configured urgent fee and add-ons as non-catalog `SERVICE` Sales lines using their configured rates and units. Keep allocation scope in LaundryOrder. Repeated submission must not duplicate surcharge lines. Legacy `productVariantId` fields remain optional compatibility metadata for migration and legacy mobile payload resolution.

### 7.2 Scoped stock behavior and additive Sales/Return contracts

Additive shared extensions:
- `SalesLineSnapshot` (`src/models/shared/sales-line.schema.ts`, `src/modules/sales/sales.types.ts`):
  - `lineType`: `"CATALOG" | "SERVICE"` (default `"CATALOG"` for historical compatibility).
  - `stockPolicy`: `"TRACKED" | "NONE"` (persisted per line on new/edited/converted documents; absent on historical documents to preserve legacy `LEGACY`/`SERVICE_ONLY` interpretation).
  - `sourceLineId`: nullable `ObjectId` linking converted/direct invoice lines back to their source `SalesOrder` line `_id`.
  - `productId`, `productVariantId`: nullable `ObjectId` (`default: null`), required only for `"CATALOG"` lines and prohibited on `"SERVICE"` lines.
  - `variantName`: string (`default: ""`), empty for `"SERVICE"` lines so service `productName` (description) renders once.
- `BuildLineSnapshotInput`:
  - Catalog alternative: `{ lineType?: "CATALOG", productVariantId, quantity, customUnitPrice?, discount?, taxRatePercent? }`.
  - Non-catalog service alternative: `{ lineType: "SERVICE", description, unitCode, unitPrice, quantity, discount?, taxRatePercent? }` (explicit zero `unitPrice: 0` is valid; omitted price or conflicting `productVariantId`/`productId` is rejected).
- `ReturnLineSnapshot` & `CreateReturnLineInput` (`src/models/sales-return.model.ts`, `src/modules/sales/sales.types.ts`):
  - `sourceLineId`: `ObjectId` identifying the exact `SalesOrder` line `_id` (required for new return requests and non-catalog lines; legacy `productVariantId` requests are accepted only when they resolve uniquely to a single order line).
  - `lineType`, `stockPolicy`, nullable `productId`/`productVariantId`, `variantName` (`default: ""`).
- `SalesOrder` `fulfillmentPolicy` (`LEGACY` | `SERVICE_ONLY`):
  - Derived server-side (`SERVICE_ONLY` when all lines have `stockPolicy === "NONE"`, `LEGACY` otherwise); internal callers (Laundry) may still pass `fulfillmentPolicy: "SERVICE_ONLY"`, while public Sales APIs continue to reject caller-supplied `fulfillmentPolicy`.
  - Quote-to-order conversion derives `fulfillmentPolicy` from the quote lines and preserves `lineType`/`stockPolicy`.

For `SERVICE_ONLY` and per-line `stockPolicy === "NONE"` lines (including mixed goods + service orders), confirmation, cancellation, returns, reversals, and Finance COGS/restock valuation skip inventory location checks, `adjustStock`, `InventoryItem` creation, and cost-layer operations for service lines while preserving full tracked-goods stock/COGS behavior on `TRACKED` lines.

Validate all generic update paths for linked orders so a physical line cannot be inserted into Laundry-linked `SERVICE_ONLY` orders. Protect order/price/fulfillment mutations that would desynchronize laundry facts. Existing Sales routes return 409 directing a linked record to its laundry action while keeping reads and established invoice/payment actions available.

Review cancellation, returns and refunds as one lifecycle. Service-only financial refunds must not create `RETURN_IN` movements or restock valuations. Preserve legacy stock reversal based on original policy/movement history, even if product type or module enablement changes later.

### 7.3 Commercial finalization and amendments

Allow operational collection before final price is known. Create/link the Sales draft when quantities/rates are ready. Reuse parentSession to make linkage and commercial creation atomic. Confirm Sales and issue an invoice only after the commercial snapshot is agreed.

Existing code permits payments only for issued invoices and restricts confirmed-order/issued-invoice edits. Therefore, pickup advance payments can use existing payments only when a valid agreed invoice can be issued at pickup.

If the business requires deposits before final weighing/pricing, a supported customer-deposit allocation contract is a bounded unresolved dependency. Do not store a standalone paidAmount in laundry or weaken invoice validation. Document the required Finance/Sales extension after payment policy confirmation.

Once issued, price changes use supported void/reissue/credit/refund behavior with audit and existing checks. The exact paid-invoice correction path requires service-level verification. Until verified, return an actionable conflict for such changes while preserving the operational discrepancy record.

Commercial fulfillment occurs at final physical handover under the agreed policy. Payment completion does not itself mark garments delivered. No automatic cancellation/refund follows a failed delivery attempt.

## 8. Transactions, retries and concurrent work

Use runInTransaction and parentSession for bounded operations. Mongo deployment must support transactions. Validate all references in the same workspace/session.

Every command carries a client-generated commandId and expectedRevision where editing existing state. The server derives actor/workspace, hashes normalized command input and stores its outcome. A reused command with changed payload returns 409.

For single-order receiving/tag generation, commit garment allocation, counts, history and acknowledgment intent atomically. Sequence allocation may leave gaps but must not reuse IDs.

Large daily actions use a frozen target list and bounded chunks. Proposed initial chunk limit is 100 garments, subject to load testing. Each target update checks its expected revision and eligibility. Persist target results so interruption can resume. Return partial success explicitly; do not claim whole-batch completion until all eligible targets finish.

If a conflicting action advances one garment, the bulk operation reports that target as skipped/conflict, preserves its new state and continues independent eligible targets. Machine transfer and active membership removal are atomic per garment.

Packing and handover validate membership under concurrency. Repeated scans return the existing packed state. Handover retries return the same physical/financial result. External messaging/printing happens after commit.

Network timeout clients retry the same commandId or query command status. UI drafts must show unsaved state. Offline collection is not claimed as supported; if required, specify encrypted device storage, sync conflicts and acknowledgment semantics before enabling it.

## 9. Proposed API contract

These routes are NEW proposed paths under the existing API mount. Register them on workspaceRouter in [routes/index.ts](../../NiWa-backend/src/routes/index.ts), after its requireWorkspace middleware, alongside existing Sales and Attendance routes. Use the surrounding Express controller/service/DTO pattern. Preserve existing response/error conventions in implementation; the fields below define domain content.

All routes require authentication/workspace context. Reads require READ and module access; mutations require WRITE plus ownership or management checks as specified in section 10. Every request reference is workspace validated.

| Method/path | Input | Result/constraints |
|---|---|---|
| GET /laundry/settings | Current workspace | Setup version, policies, category mappings and readiness |
| PATCH /laundry/settings | expectedRevision, validated changes | Owner/admin setup action; preserve order snapshots |
| GET /laundry/orders | search, customer, state, priority, due/received date, page/limit | Paginated summaries; counts respect filters |
| POST /laundry/orders | commandId, customer ref, source, methods, draft service groups | Request/draft order; no compulsory request-time weight |
| GET /laundry/orders/:id | ID or documented sequence | Operational detail and permitted commercial summary |
| PATCH /laundry/orders/:id | commandId, expectedRevision, allowed draft fields | Lock fields according to state |
| POST /laundry/orders/:id/collect | actual quantities, promisedReturnAt, timezone, acknowledgment | Digital collection snapshot |
| POST /laundry/orders/:id/receive | verified quantities, counts, discrepancy reasons | Receipt plus exact garment allocation |
| POST /laundry/orders/:id/confirm-price | verified groups, agreed rates/charges | Linked Sales draft/confirmation under existing contracts |
| POST /laundry/orders/:id/change-promise | new time, timezone, reason, revision | History and deduplicated communication intent |
| POST /laundry/orders/:id/priority | scope, urgency, surcharge proposal | Urgent view and commercial consistency checks |
| GET /laundry/orders/:id/garments | pagination/filter | Stable garment identities |
| GET /laundry/garments/lookup | barcode token/readable identifier | Authenticated scoped lookup |
| POST /laundry/operations | commandId, frozen targets/revisions, action, optional stage/machine/time | Per-target outcomes and resumable command reference |
| GET /laundry/commands/:id | Command reference | Progress, results and failures |
| POST /laundry/batches | fixed garment IDs/revisions, processing date | Frozen membership; no implicit filter expansion |
| GET /laundry/batches | date/stage/status/page | Daily operations |
| POST /laundry/batches/:id/transfer | selected membership, target load/stage, revisions | Atomic membership change per target |
| GET/POST/PATCH /laundry/stations | Scoped station configuration | Optional machine/station setup, names and types |
| POST /laundry/orders/:id/tag-jobs | selected garment IDs, template version, reason if reprint | Stable printable manifest, job ID |
| POST /laundry/orders/:id/packages | commandId, selected completed garments | Package and count reconciliation |
| POST /laundry/packages/:id/scan | garment token, revision | Idempotent pack membership validation |
| POST /laundry/orders/:id/ready | revision, package manifest | All required items reconciled |
| POST /laundry/orders/:id/counter-handover | packages, acknowledgment, commandId | Counter custody transition |
| POST /laundry/orders/:id/cancel | reason and custody disposition | State/financial guards |
| GET /laundry/orders/:id/history | paginated time range | Actor, actual/recorded times and corrections |
| GET /laundry/dashboard | Date/timezone | Workspace counts and tracked/untracked visibility |
| GET/POST /pickup-delivery/visits | filters or validated subject/schedule/addresses | Visits scoped to supported subject |
| POST /pickup-delivery/visits/:id/assign | member ID, revision | Active membership validation |
| POST /pickup-delivery/visits/:id/dispatch | package manifest, revision | Ready/custody validation |
| POST /pickup-delivery/visits/:id/attempt | outcome, time, reason, acknowledgment | Attempt/custody and final completion when eligible |
| POST /pickup-delivery/visits/:id/reschedule | window, reason, revision | Schedule history; promise change is explicit |

All mutation rows inherit commandId and expectedRevision rules even when abbreviated. Domain DTOs reject unknown/untrusted control fields. Public clients cannot choose workspaceId/actorId, fulfillmentPolicy or arbitrary subject types.

### Error contract

- 400 for malformed values and invalid transitions under existing AppError convention.
- 401 for missing authentication; 403 for insufficient access/module restrictions.
- 404 for absent or cross-workspace references without leakage.
- 409 for stale revision, changed replay payload, commercial lock or conflicting ownership/state.
- Bulk response includes target ID, result, resulting revision and actionable reason for each unsuccessful target.

Proposed initial list limit is 50, maximum 200; search filters must be validated and bounded. Date filters use explicit timezone and half-open UTC ranges. Use existing money/quantity precision constraints rather than introducing incompatible decimal arithmetic.

## 10. Permissions and staff responsibilities

Existing workspace roles remain owner/admin/member/viewer. Collection operator, processor and packer are job responsibilities in the UI, not invented platform roles.

Proposed permission targets `laundry.orders`, `laundry.processing`, `laundry.packing`, `laundry.settings` and `pickup_delivery.visits` name guarded actions, but current middleware resolves broad role levels. A target string alone does not restrict member access.

Owner/admin manage setup, assignments and operational corrections. Members create intake and perform permitted work. Viewers have read-only behavior. Assigned-visit mutation endpoints additionally require assignee identity or owner/admin management. That local domain check is explicit new behavior for new visits.

Existing Attendance management rules govern attendance corrections. Laundry must not grant attendance management indirectly.

If the business needs to hide all pricing from processing staff or restrict processing by department, current broad permissions require a separately specified access model. Do not claim target strings provide it. Every financial action invokes existing Sales authorization; laundry endpoints must not proxy around it.

Customer photos, barcode lookup, tag manifests and acknowledgments use the same workspace boundary. Module disabling must also affect direct API and background action checks.

## 11. Web application requirements

Create a feature-local `features/laundry` area and additive app routes. Proposed routes are `/laundry/orders`, `/laundry/receiving`, `/laundry/processing`, `/laundry/packing`, `/laundry/settings` and `/pickup-delivery`. Reuse existing forms, tables, dialogs, date/time inputs, customer picker, media and API conventions after inspecting their actual contracts.

### Screen contracts

| Screen | Inputs/actions | Required feedback |
|---|---|---|
| Intake | Customer, categories, methods, quantities, notes, priority, return time | Draft/saved status, pending prices, validation beside fields |
| Receiving | Original vs received quantities, discrepancy, verified count | Changed values and history; tags become available after allocation |
| Order detail | Timeline, quantities, garments, commercial links, promise | Exact scope of partial progress, outstanding items and payment state |
| Processing | Received/process date, service, urgency, stage, selection | Selected count, excluded/conflicted targets, command progress |
| Machine view | Optional station/load selection, start/finish | Last recorded state and missing timings |
| Packing | Scan/manual lookup, package membership | Packed/expected counts, wrong customer and duplicate scan feedback |
| Visits | My/team list, assignments, address, deadlines | Ready packages, custody and failed attempts |
| Settings | Admin-editable rates, pricing rules, charges, service mappings, policies and printing | Scope, version and readiness |
| Today | Due work, urgency, exceptions, attendance | Scoped counts and actionable destinations |

All destructive corrections require a reason where they alter established custody/financial records. Routine status marking should use quick actions. Keep barcode manual entry available for scanner failures.

Navigation, command palette and universal create must use the existing shared metadata. Laundry workspace's primary action becomes New laundry order only when the capability is enabled and ready. Other business mappings retain their existing destinations.

Query keys include workspace ID and relevant filters. Workspace switch cancels/invalidates outgoing laundry queries, clears customer drafts and prevents previous-workspace responses from populating the new screen. Preserve unsaved-work warning behavior using existing patterns.

Bulk operations use server results rather than optimistic success for the whole selection. Realtime invalidation refetches authoritative state. Local draft quantities do not become saved merely because another tab updated the order.

Keyboard scan focus, accessible labels and English/Hindi/Hinglish copy follow the existing UI/i18n framework. Error messages must identify the affected garment/action without exposing internal stacks.

## 12. Mobile application requirements

Use existing Flutter feature/repository/controller/router conventions. Reuse Sales customer picker, invoice/payment access and existing Attendance screen after verifying contracts. Add Laundry intake, order detail, assigned visits, receiving/scan and operational quick actions as feature screens.

Collection workflow must work with manual quantity entry and optional photo upload. Required promisedReturnAt is collected at physical pickup/counter intake, not forced on an initial phone request.

Driver returns can record failed attempts, custody and payment through the established invoice flow. Camera barcode scanning is optional if an approved existing scanner dependency exists; manual code entry is required regardless. Selecting a new scanner package is a separate implementation decision after dependency inspection.

Prevent repeat taps from producing new command IDs for the same pending action. Resume a timed-out command by ID. Report network failure and unsaved data clearly. Device offline persistence is outside the verified current capabilities and needs explicit design if required.

## 13. Printing and digital documents

Use an authenticated print view with exact tag manifest and template version. Printing through browser/OS driver uses the installed existing printer. Browser print-dialog completion does not prove physical output; record PRINT_REQUESTED and optional staff confirmation/reprint, not a fabricated PRINTED event.

Initial template fields are order number, category, category-wise sequence (e.g., PL 2/4), customer, branch, opaque barcode, `Due: <promised date/time>`, return method (`Home` / `Counter`), and `URGENT` badge when applicable (no ambiguous `C/I` shorthand). Phone/address are not necessary on each garment tag.

Each garment's barcode remains stable across reprints. Changes to total counts preserve old sequence identity and audit template output. Test scaling at 100%, margins, page length, multiple-tag feed and scanner readability with the actual media.

Digital collection acknowledgment is revisioned. Receiving changes create an updated acknowledgment with original values/history retained. Invoice comes from Sales. Avoid turning a provisional collection slip into an issued financial invoice implicitly.

Reuse invoice/document rendering assets only after validating output contracts. Customer-facing digital delivery requires existing authorized messaging or a scoped secure link implementation. Never expose sequential order IDs as unauthenticated customer access tokens.

## 14. Messaging, automation and realtime

Proposed business events include collection confirmed, receiving discrepancy, promise changed, ready, dispatched, handed over and overdue. Exact event names and payload types must be added explicitly to the appropriate existing event/queue registries.

Use operational notification intents stored in the same transaction as state. A dispatcher recovers pending intents after crashes and enqueues via existing queue factory/Redis connection. Proposed queue key `laundryOperations`/name `laundry-operations` is a new typed registration, not an assumed existing queue. Inspect workers and reuse their startup/shutdown/retry conventions.

Jobs carry workspaceId, intent/command ID and entity revision. Workers validate entitlement and current state before sending. A changed promise invalidates stale due-time jobs. Job IDs and provider message references support dedupe and reconciliation. Do not promise exactly-once external delivery where the provider cannot guarantee it; uncertain sends require status reconciliation before retry.

WhatsApp window/template/connection rules remain enforced by existing messaging services. Connection failure affects communication status while preserving the completed operational action. User can see pending/failed notification and retry through authorized actions.

Custom CRM flow-builder support for laundry entities is an explicit extension after these domain events exist. Initial fixed lifecycle notifications can use the domain dispatcher without exposing unsupported entities to generic flows. Preserve existing CRM event unions and add verified handlers only when needed.

Realtime events contain minimal workspace-scoped identifiers/revisions, then clients refetch. Existing websocket room isolation applies. Realtime is an enhancement; API reads and reconnect refresh recover missed events.

## 15. Time, pricing and data validation

Store UTC timestamps with the chosen business timezone for rendering and historical intent. Use the workspace's established timezone facility if present; otherwise add it to LaundrySettings only. Initial deployment context is Asia/Calcutta, but do not silently assign that to unrelated workspaces.

Promised return date/time must be supplied at collection. Normal creation rejects obviously earlier-than-collection promises; audited late entry records original actual timestamps with reason. A rescheduled visit does not silently rewrite the customer's promise.

Reuse current money.js helpers and Sales precision. Monetary tax/discount rounding happens once through canonical Sales computations. DC quantity integers are a laundry-domain constraint. Service group category/unit mapping cannot be changed by submitting a misleading unitCode.

Inspected money.js limits are two monetary decimals, three quantity decimals, minimum positive quantity 0.001 and maximum quantity 1,000,000. Apply current helper validation and service-specific positivity checks. These bounds do not imply operational machine capacity.

Validate product, variant, unit, customer, assignee and media ownership against workspace. Validate service variants are active at new order creation. Historical orders retain snapshots even if catalogue entries are later archived. Existing original financial snapshot governs reversal.

Bound notes, arrays and uploads using existing conventions; keep the current media upload ceiling. New collection-specific limits must be documented and tested, not guessed from UI size.

## 16. File-level implementation impact

New paths below are proposed. Implement only files required by the delivered slice and use surrounding naming conventions.

| Path/area | Change |
|---|---|
| Backend src/modules/laundry/ | New types/DTOs, routes/controllers/services for explicit domain commands; tests by domain |
| Backend src/models/laundry-*.model.ts | New settings/order/garment/batch/operation/package and command/intent models as required |
| Backend src/modules/pickup-delivery/ | New validated visit/attempt/assignment contracts and tests |
| Backend src/models/pickup-delivery-*.model.ts | Visit and attempt storage, bounded history strategy |
| Backend module-registry/module-registry.ts | New capability definitions, scoped availability, new laundry preset version |
| Backend module-registry/workspace-module.service.ts | New-module activation/readiness and disable guards; preserve current selections |
| Backend models/sales-order.model.ts | Optional server-owned fulfillmentPolicy with legacy-compatible absence |
| Backend modules/sales/sales.types.ts | Type contract for additive Sales policy only where required |
| Backend modules/sales/orders.service.ts | Validate linked service order, scoped stock behavior, synchronization guards |
| Backend modules/sales/orders.controller.ts | Prevent external policy injection, preserve existing DTO contracts |
| Backend modules/sales/sales-returns.service.ts and refunds.service.ts | Audit and target service-only reversal behavior; retain legacy movements |
| Backend invoice/payment services | Reuse current contracts; only add reviewed integration hooks, preserve issue/payment validation |
| Backend src/routes/index.ts | Register new routers on workspaceRouter after requireWorkspace |
| Backend queue constants/events and worker bootstrap | Typed laundry jobs, recovery dispatcher and lifecycle registration |
| Backend realtime constants | Scoped laundry/visit invalidation events |
| Frontend features/laundry/ and features/pickup-delivery/ | Feature-local queries, mutations, DTO types, forms and views |
| Frontend app/(app)/laundry/ and pickup-delivery/ | Thin additive pages using feature components |
| Frontend lib/workspace/use-workspace-experience.ts | Dedicated laundry experience replacing its current unsupported booking branch |
| Frontend components/layout/navigation.ts | Module-aware entries and shared create/search metadata |
| Frontend lib/api/query-keys.ts | Workspace-scoped new query keys |
| Frontend onboarding types/components | New module readiness/catalog handling; retain other business types |
| Frontend existing i18n copy | Laundry labels/actions through established language mechanism |
| Mobile lib/features/laundry/ and pickup_delivery/ | New data/controller/UI paths using house conventions |
| Mobile lib/features/navigation/presentation/app_router.dart | Add capability-gated routes |
| Mobile auth onboarding/modules UI | Render new module setup and laundry destination |
| Existing Attendance | Reuse UI/repository/API; add only explicit availability consumption |

Exact root route registration, worker lifecycle and frontend service files must be located before editing. This TRD does not authorize replacing unrelated screens, global permission models or existing domain workflows.

Further inspection verified the root workspace route registration above. Worker startup/shutdown and frontend transport files still require their local implementation pass. Sales return confirmation explicitly requires a restocking location and invokes inventory adjustment/valuation; reversal also compensates stock and valuation. Extend both directions for persisted SERVICE_ONLY policy. Refund input already accepts invoiceId and optional salesReturnId, but eligibility and finance-period behavior must be traced before choosing the financial correction path.

## 16A. Example command payloads and field lifecycle

Proposed collection example, with identifiers shown as placeholders:

```json
{
  "commandId": "client-generated-uuid",
  "expectedRevision": 2,
  "promisedReturnAt": "2026-12-09T12:30:00.000Z",
  "timezone": "Asia/Calcutta",
  "serviceGroups": [
    { "groupId": "existing-group-1", "code": "WI", "collectedQuantity": 5.25, "garmentCountNote": "6 shirts, 4 pants" },
    { "groupId": "existing-group-2", "code": "DC", "dcItems": [{ "itemId": "dc_item_id", "pieces": 2 }] }
  ],
  "priority": "NORMAL"
}
```

The server loads billing mode from service configuration, derives actor/workspace, validates customer/order context and persists the receipt. It never trusts category/unit consistency solely from the payload.

Proposed bulk command example:

```json
{
  "commandId": "stable-bulk-command-uuid",
  "targets": [
    { "garmentId": "garment-a", "expectedRevision": 3 },
    { "garmentId": "garment-b", "expectedRevision": 7 }
  ],
  "action": "START",
  "stage": "WASHING",
  "stationId": "optional-validated-station-id",
  "occurredAt": "2026-12-08T04:30:00.000Z"
}
```

The response carries command state and per-target outcomes such as APPLIED, ALREADY_APPLIED, CONFLICT and INVALID_STATE, plus resulting revision or reason. Large selections may reference a server-frozen selection rather than transmitting all IDs repeatedly.

| Field | Editable period | Later change |
|---|---|---|
| Customer reference | Before confirmed collection | Audited correction with commercial consistency validation |
| Collected quantity | Before collection confirmation | Preserve original, append receiving correction |
| Received count | Before tag allocation | Add/retire exact eligible garment identities with reason |
| Agreed rate | Before commercial finalization | Existing financial correction workflow |
| Return method/address | Before dispatch | Explicit visit/custody validation and communication |
| Promised return | Explicit change command | Retain original and reason, invalidate stale alerts |
| Garment service | Before processing | Explicit correction/rework and billing review |
| Package contents | Before handover | Audited unpack/repack; retain prior manifest history |

## 16B. Daily operational walkthrough

1. Owner enables laundry and attendance, confirms service mappings/rates, then calibrates tags.
2. Employees punch in using existing Attendance. Reception sees attendance and existing assignments.
3. Phone request creates REQUESTED order and pickup visit. Walk-in intake creates the same domain record through counter flow.
4. Collection employee enters category quantities and promised return time, confirms collection and obtains digital acknowledgment.
5. Receiving staff verifies quantities, records discrepancies and generates stable garment tags.
6. Supervisor selects yesterday's eligible WI garments for today's batch. Staff may record wash start for all selected garments in one action.
7. An urgent garment is explicitly transferred out. Its processing and surcharge remain linked to its customer order.
8. Staff records dryer/ironing steps when useful or attests processing complete when detailed tracking is omitted.
9. Packing reconciles garments by order. A remaining DC garment prevents false completion of its mixed order.
10. Ready packages enter the home-delivery list or counter-collection list according to each order's return method.
11. Driver dispatch and actual handover update custody. Counter staff uses the equivalent handover action.
12. Payment uses the linked issued invoice. Owner reviews overdue work, unresolved garments, failed visits and outstanding balances independently.

## 17. Migration, rollout and rollback

1. Add new schemas/indexes and additive Sales policy support with legacy absence semantics.
2. Deploy backend contracts before enabling new frontend routes. Keep new modules disabled.
3. Add catalog version and explicit laundry setup review. Upsert verified service mappings idempotently per workspace.
4. Deploy web/mobile capabilities with readiness/module guards.
5. Pilot one authorized workspace after rates/policies and printing are verified.
6. Enable broader laundry workspaces through owner-reviewed setup.

Existing Laundry v1 onboarding records are preserved. No automatic rewriting of old Sales lines or synthetic historical garments is performed. Importing live paper orders, if requested, needs an explicit import manifest and cutover policy; historical photos alone are not customer/order data imports.

Rollback should disable new intake while retaining backend reads, custody completion and the additive Sales policy handler. An old backend that treats SERVICE_ONLY as legacy is not a compatible rollback target once such orders exist. Maintain the compatibility handler or finish/reconcile affected orders before deeper rollback.

In-flight queue jobs verify activation and state. Disable automated sending without losing intent records. Retain closed order history and financial links. No data deletion is part of rollback.

## 18. Observability and operational support

Log commandId, workspaceId, order/garment IDs, action, revision, duration and result using existing logging conventions. Avoid logging customer addresses, raw photos or payment details unnecessarily.

Measure conflict/skipped target counts, bulk failures, pending notification age, duplicate/retry resolution, untracked stages, overdue work and reconciliation discrepancies. Show actionable command status to staff.

Provide a recoverable admin view for incomplete commands and notification intents. Any repair uses the same domain transitions and audits. Database manual edits are not the normal recovery mechanism.

Proposed pilot performance targets, to validate against actual load: ordinary indexed lists and individual mutations p95 within 2 seconds under representative daily volume; bulk commands return a progress reference promptly and remain resumable. Set verified payload/time thresholds from pilot benchmarks before production commitment.

## 19. Verification matrix

| ID | Scenario | Required result |
|---|---|---|
| T01 | Existing retail order confirm/cancel/return | Original stock and money behavior preserved |
| T02 | Legacy SERVICE order created before release | Original policy retained |
| T03 | New linked laundry SERVICE_ONLY order | No inventory location or stock movement, valid Sales invoice |
| T04 | Attempt to inject policy from ordinary API | Rejected/ignored according to strict DTO validation; no bypass |
| T05 | Insert physical variant into laundry-linked order | Rejected by server |
| T06 | Mixed WI kg/DC pieces | Independent quantities, exact totals and tags |
| T07 | Kg partial selection | No invented load weight or per-item price |
| T08 | Four arrival/return combinations | Correct visit requirements and counter handover |
| T09 | Collection missing promised date/time | Actionable validation before confirmation |
| T10 | Receive quantity discrepancy | Original preserved, correction audited, bill consistency enforced |
| Pricing changes | Admin changes a rate or charge in one workspace | New orders use the updated rule; previously agreed amounts and other workspaces are unaffected |
| T11 | Missing rate/minimum policy | Pricing pending; no invented/free pricing |
| T12 | Tag allocation retry/reprint | Same identities, no duplicate garments |
| T13 | Actual printer sample | Correct layout, readable barcode and multi-tag feed |
| T14 | Optional stage logs omitted | Completion allowed, unknown timestamps remain unknown |
| T15 | Late log/correction | Actual and recorded times preserved |
| T16 | Bulk update vs urgent single garment | Advanced garment protected, per-target outcomes correct |
| T17 | Process interruption halfway through batch | Resume without duplicate side effects |
| T18 | Same command key/different payload | 409 conflict |
| T19 | Duplicate/wrong-order packing scan | Count unchanged or mismatch reported |
| T20 | Rework after packing | Correct package/readiness invalidation and history |
| T21 | Missing/damaged garment | Explicit exception, no false complete order |
| T22 | Delivery failure/reschedule | Custody retained, promise changes explicit |
| T23 | Partial handover if enabled | Remaining packages outstanding, whole order not prematurely fulfilled |
| T24 | Paid invoice quantity correction | Established financial correction required |
| T25 | Payment retry/provider uncertainty | No duplicate local payment; proper reconciliation |
| T26 | Pickup deposit before final invoice | Supported deposit contract required; invoice rules preserved |
| T27 | Viewer or unassigned visit mutation | Correct denial without new privilege escalation |
| T28 | Foreign-workspace tag/customer/media/assignee | Rejected without information leakage |
| T29 | Business type switch with active laundry | Data retained, module permissions still authoritative |
| T30 | Attendance missing punch/correction | Existing rules preserved and assignment policy applied |
| T31 | Worker crash after DB commit before enqueue | Persisted intent recovered |
| T32 | Old promise job after time change | Stale job discarded/replaced using revision |
| T33 | WhatsApp disconnected/failed | Operations saved, communication failure visible |
| T34 | Web/mobile workspace switch | No stale customer or order data leakage |
| T35 | Non-laundry onboarding/navigation | Existing destinations and defaults preserved |
| T36 | Rollback after service-only orders | Compatibility handler preserved, no stock side effects |

Use current backend npm test scripts and focused node --import tsx --test files; backend npm run typecheck and npm run build. Use frontend Vitest, typecheck, build and relevant Playwright E2E. Use the mobile repository's prescribed Flutter analyze/test/build commands after reading its local instructions.

Use real Mongo transactions and Redis/BullMQ for integration scenarios involving those boundaries. Preserve assertions, isolation and auth. Test existing sales orders/payments/returns, onboarding/navigation, permissions and Attendance alongside new tests. No tests were executed for this documentation-only task; implementation pass claims require actual execution.

## 20. Atomic delivery slices

| Slice | Deliverable | Exit criterion |
|---|---|---|
| A | Approved domain contract, policy decisions, baseline regression inventory | Open commercial dependencies resolved for selected launch scope |
| B | Scoped service-only Sales contract and legacy regression tests | Confirmation/cancellation/refund paths valid |
| C | Module setup, settings and service mappings | Owner activation and existing presets verified |
| D | Digital request/intake/receiving | Four arrival/return combinations and discrepancies |
| E | Garments and printing | Real tag sample and replay safety |
| F | Individual operations then bulk/load commands | Optional logs and concurrent batches verified |
| G | Urgency/surcharge/deadline | No duplicate charge or false readiness |
| H | Packing and handover | Exact garment/package reconciliation |
| I | Reusable visits and mobile collection/delivery | Ownership, attempts and custody tested |
| J | Attendance visibility and lifecycle notifications | Existing attendance and durable job behavior verified |
| K | Dashboard, pilot and rollback rehearsal | Daily reconciliation and legacy regression suite pass |

Break each slice into small reviewable changes following repository rules. Dependency order can require visit request support alongside intake, but do not claim complete end-to-end delivery until all participating slices pass.

## 21. Future business types

Future industries add their own module, typed domain records, preset and gated navigation. They can reuse service products, commercial documents, attendance and supported visit subjects. Register additional visit subjects only with their validation, custody and permission contracts.

The laundry stage vocabulary, category codes, receiving fields and garment rules stay within Laundry Operations. Shared financial/inventory behavior is selected through persisted explicit contracts. Existing default behavior stays available to all current callers.

## 22. Decision register and readiness limits

| Decision | Status | Confirmed policy / readiness note |
|---|---|---|
| Final weight location | Confirmed | Finalized at Laundry Receiving; pickup records provisional weight/count and receiving scale locks billable weight with discrepancy logging |
| Processing stages & drying/heating | Confirmed | Strictly optional unified stage list (`WASHING`, `DRYING`, `IRONING`, `DRY_CLEANING`, `REWORK`); no per-service stage rules or separate heating stage |
| Urgent fee/scope | Confirmed | Admin configures urgent fee formula in `LaundrySettings` (flat, %, or per-unit); staff can mark whole order or specific categories/garments urgent |
| Payment timing/deposits & credit | Confirmed | Invoice issued after Receiving verification (or Counter intake); payment collected at Delivery/Counter handover with optional admin-configured unpaid handover (credit); doorstep advance before weighing out of launch scope |
| Partial handover | Confirmed | Allowed and configurable in `LaundrySettings`; handed-over and remaining packages tracked separately (`PARTIALLY_HANDED_OVER`) |
| Rate cards & minimum kg | Confirmed | Reference photos are examples only; admin configures and updates rate cards/items in `LaundrySettings`. Minimum billing weight configurable per kg category (with optional override) |
| Tag sequence & fields | Confirmed | Category-wise sequence (`PL 2/4`); clearly labelled `Due: <date/time>`, return method (`Home`/`Counter`), and `URGENT` badge (no `C/I` shorthand) |
| Attendance assignment check | Confirmed | Visible availability / missing-punch warning during assignment without blocking assignment |
| Department-specific financial visibility | Confirmed | Use existing workspace roles (`owner`/`admin`/`member`/`viewer`) for launch; defer fine-grained price-hiding ACL to future scope |
| Printer dimensions | Physical check | Existing installed-driver printing confirmed; verify dimensions, alignment, feed and barcode scan via physical sample print before pilot |

Service-only Sales policy, new names, endpoint paths, pagination/chunk limits and persisted command/intent structures in this TRD are technical proposals made without explicit field-level user guidance. They are reviewable design contracts, not deployed functionality.

The document is ready for implementation review. Launch readiness depends on the listed policy decisions, targeted implementation, regression verification and pilot evidence.
