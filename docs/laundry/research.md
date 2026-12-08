# Software research and existing NiWa findings

Saved on 7 December 2026. Research used official public documentation. No vendor software was trialled hands-on. Features and plans may change.

## Relevant products

| Product | Documented capability | NiWa application |
|---|---|---|
| QDC | Weight/piece intake, tags, garment attributes, urgent work, workshop stages and doorstep order entry | Digital collection and urgent production |
| CleanCloud | Garment scanning/assembly, rack locations, machine/order views, waiting areas, split loads and machine history | Optional tracking and packing reconciliation |
| Geelus | Washable tags, driver calendar, employee timesheets, production reports and commercial invoicing | Attendance reuse and scheduling |
| Cents | Mixed-category orders, wash/fold operations, dispatch and delivery windows | Shared pickup/delivery workflow |

CleanCloud documents operation history with employee, duration and start/end time. QDC documents workshop workload, urgent orders and driver-side order generation. Geelus documents clock-in/out and production reporting. These inform proposed capabilities rather than proving exact compatibility with NiWa.

Mr. Blue's public website establishes customer-facing laundry, dry-cleaning and pickup/delivery services. Its internal software and barcode semantics were not verified.

## Official sources

- [QDC features](https://www.quickdrycleaning.com/features/)
- [QDC product scope](https://www.quickdrycleaning.com/terms-of-service/)
- [QDC pickup scheduling](https://support.quickdrycleaning.com/portal/en/kb/articles/what-is-request-pickup-screen)
- [CleanCloud features](https://www.cleancloudapp.com/features)
- [CleanCloud machine workflow](https://intercom.help/cleancloud-help-center-v3/en/articles/15847010-how-to-use-the-machines-page)
- [CleanCloud driver app](https://cleancloudapp.com/blog/laundromat-pickup-and-delivery-meet-the-new-cleancloud-driver-app)
- [Geelus features](https://geelus.com/features/)
- [Cents platform](https://www.trycents.com/)
- [Cents plans and Dispatch](https://www.trycents.com/pricing)
- [Mr. Blue](https://www.mr-blue.in/)

## Existing implementation inspected

- [Module registry](../../NiWa-backend/src/modules/module-registry/module-registry.ts) contains current modules and initial Laundry preset.
- [Product model](../../NiWa-backend/src/models/product.model.ts) supports SERVICE.
- [Sales line schema](../../NiWa-backend/src/models/shared/sales-line.schema.ts) supports units, decimal quantities and price snapshots.
- [Sales order model](../../NiWa-backend/src/models/sales-order.model.ts) has DRAFT, CONFIRMED, FULFILLED and CANCELLED.
- [Order service](../../NiWa-backend/src/modules/sales/orders.service.ts) currently requires fulfillment location and invokes stock adjustment on each line at confirmation.
- [Sales module](../../NiWa-backend/src/modules/sales/) includes order, invoice and payment services.
- [Attendance routes](../../NiWa-backend/src/modules/attendance/attendance.routes.ts) include punches, breaks, register, corrections, shifts and roster overrides.
- [Attendance types](../../NiWa-backend/src/modules/attendance/attendance.types.ts).
- [Mobile Attendance](../../NiWa-mobile/lib/features/attendance/presentation/attendance_screen.dart).
- [Mobile Sales](../../NiWa-mobile/lib/features/sales/).
- [Task model](../../NiWa-backend/src/models/task.model.ts) includes assignment, due dates and record links.
- [CRM flow registry](../../NiWa-backend/src/modules/crm-flows/crm-flow-source-registry.ts).
- [Architecture specification](../../NiWa-backend/CRMLEARNING/NIWA-CRM-Architecture-Specification.md).
- [Record-type contract](../../NiWa-backend/CRMLEARNING/NIWA-CRM-Record-Type-Contract.md).

## Required integration work

Reuse workspace boundaries, identity, permissions, audit, media, queues and realtime infrastructure.

SERVICE product availability does not establish correct service fulfillment. Correct the inspected stock-coupled confirmation behavior at the source and verify physical-product/mixed-order regressions.

CRM relationship/custom-field eligibility and automation registries have explicit contracts. Reconcile current documentation and code before adding new entities. The inspected record-type document is restrictive, while current Sales code already invokes SalesOrder custom-field helpers.

Attendance exists in backend and mobile. Verify actual permissions and operational flows during implementation, then reuse it.

## Earlier code change recorded in this conversation

Laundry was added to backend business presets and frontend types/experience mapping using Services / Bookings defaults. Onboarding tests were updated. Frontend/backend typechecks and builds passed; 11 onboarding unit tests passed at that time. The browser test was not executed because the local API was offline.

Those results concern the business-type option only. The complete planned laundry operation remains unimplemented and unverified.
