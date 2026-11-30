# NiWa frontend usability implementation plan

Prepared 30 November 2026. Scope is the customer web console at desktop and narrow widths.

## Sources and evidence

Use `../../NIWA-ONBOARDING-MODULES-UX-BACKEND-SPEC.md` for product decisions and `business-onboarding.md` for web behavior and documented API constraints. Confirm current backend contracts before implementing each integration.

Current inspection confirms that `lib/workspace/use-workspace-modules.ts` scopes its query by workspace but forces Communication on and permits modules during loading. `components/layout/sidebar.tsx` already calls the module filter. The earlier gap matrix's claim that this filter is unused is stale. The current navigation is defined in `components/layout/navigation.ts`. Existing contacts, tasks, inbox, sales, finance and AI-agent screens provide reuse points. The file inventory found no dedicated onboarding or Today feature by those names. Full workflow availability still needs verification.

## Target experience

An owner selects a language and business type, reviews recommended tools, then opens Today and creates the first business record. WhatsApp connection remains optional. Existing businesses review their current selections without silently applying a fresh preset.

Desktop uses the existing sidebar with Today, Chats, the business work area and More in predictable order. Narrow web navigation presents the same destinations with readable labels and accessible controls. More groups less frequent tools around customers, products/services, money, staff and business setup. Keep Customers easy to reach from the business work area and chats.

Today shows the active business name and switcher, one primary action, work needing attention and optional setup relevant to that work. Empty Today offers the first manual action. A failed data request shows a retry state rather than claiming there is no work.

## Delivery sequence

| Step | Frontend changes and reuse points | Completion evidence |
|---|---|---|
| 1. Workspace state | Extend the existing module hook and workspace context with the published onboarding/catalog response. Represent loading, failed and confirmed state explicitly. Verify API client base-path handling before copying endpoint strings. Refresh effective modules after saving because the apply response is partial. Clear workspace drafts and stale views on switching. | Slow loads, failed reads, workspace changes and denied writes never expose another business's content or unauthorized actions. |
| 2. Guided onboarding | Add a small feature using existing forms, query conventions and UI primitives. Present Language and name, Business type, Your business setup, then Finish setup. Show recommended tools first and Add more tools for the rest. Preserve back-navigation edits. Explain dependency changes beside the affected choice. | Each of nine types can review and save supported selections. Double clicks and lost responses do not create a second business or silently overwrite choices. |
| 3. Navigation | Update the shared navigation metadata and its consumers in sidebar, responsive navigation, search/command palette and universal create. Use confirmed business type, effective modules, connection availability and existing permissions. | The same permitted destination and creation action appear consistently across all entry points. Disabled or disconnected tools never lead to a dead end. |
| 4. Today | Reuse existing customer, task, inbox, sales and payment query capabilities after verifying their contracts. Show actionable unanswered chats, follow-ups, pending work, authorized payments and Waiting for human. Each item opens its relevant record. | A member can identify and open their next task. Each business gets the correct primary action. Clinic views and notifications honor access restrictions. |
| 5. Daily record journeys | Map each business label to an actual supported list, detail and create flow. Simplify the existing forms by showing required fields first and optional details on demand. Keep customer context and return navigation across related screens. | Create, find, update and revisit the first record for each supported industry. Show validation near the field and preserve input after a recoverable failure. |
| 6. Language | Reuse any existing translation mechanism after inventory. Cover navigation, onboarding, actions, validation, empty states and statuses in English, Hindi and Hinglish. Keep customer language and saved-reply language independent. | Switching interface language preserves customer preferences. Hindi labels fit narrow screens and enlarged text. |
| 7. Simple AI setup | Build the guided experience over existing AI Agent Studio templates and contracts. Explain capabilities using business tasks, provide explicit activation, and put detailed configuration under More → AI settings for authorized admins. Surface ownership badges, handoff reasons and Take over/Return controls in existing chat UI. | Existing presets configure the same agent. Human-only survives reload and new messages. Takeover during reply generation stops subsequent AI sends through verified server behavior. |
| 8. Tool management | Reuse existing module controls with outcome labels, dependencies and confirmed setup status. Implement supported single-module changes first. Integrate bulk reconciliation, Retry setup and preset-update acceptance when their backend contracts exist. | Changes refresh navigation, respect dependencies and retain records for later reactivation. |

Keep implementation changes small and grouped by working user journey. Finish each slice through its normal entry points before moving to the next.

## Industry destination checklist

| Business | Work destination | Primary action |
|---|---|---|
| Retail | Orders | New order |
| Wholesale / Distribution | Orders | New order |
| Services | Bookings | New booking |
| Real estate | Leads | Add lead |
| Travel agents | Bookings | New booking |
| Online sellers | Orders | New order |
| B2B manufacturing / trading | Enquiries | Add enquiry |
| Clinics / diagnostics | Appointments | New appointment |
| Auto / machinery / equipment | Jobs | New job |

For each row verify the record model, list/read/create/update contract, permission, module dependency and valid status transitions before wiring its destination. Reuse supported screens. Missing booking, appointment, enquiry or job contracts require a bounded backend task. A renamed generic screen is insufficient evidence of a working industry flow.

## Backend dependencies to resolve

The web specification documents the following gaps. Recheck them against current code before scheduling changes.

- Communication is currently core. Optional WhatsApp needs a published distinction between channel connection and core capabilities.
- Analytics and AI Agents lack standalone registry keys. Their selectable presets need backend catalog definitions.
- The shared manual core and optional Sales need an explicit capability mapping wherever order creation currently depends on Sales.
- Existing apply writes are sequential and insert-only behavior can preserve an old selection unexpectedly. Edited selections need reliable reconciliation and read-back after interrupted saves.
- Retry setup, migration acceptance and impact-preview operations lack published support in the inspected paths.
- Handoff ownership, queue administration, notification urgency, routing confidence and feedback approval require verified runtime contracts. Queue names for five industries and B2B enquiry stages remain unresolved product details.

Frontend work on the existing shell, loading states, forms and supported manual journeys can progress while these dependencies are resolved. Record exact blockers per journey before presenting it as ready.

## Usability details

- Use short action labels such as Reply, Remind me, New order and Take over. Show icons with text.
- Give each screen one visually dominant action. Place related secondary actions beside it.
- Use customer names and business record context so the owner can act without remembering identifiers.
- Keep advanced fields collapsed and preserve partially completed forms through recoverable errors.
- Explain success and failure with the next available action. Keep message delivery, record saving and AI ownership visibly distinct.
- Support keyboard navigation, visible focus, readable contrast, text beside color statuses and comfortable touch targets. Announce save failures and dependency changes.
- Test with interruptions, slow requests, long names, Hindi text and narrow widths. Reuse current typography and components when they satisfy these needs.

## Verification and release

Run frontend typecheck, lint, tests and build for implementation changes using the package scripts. Add focused regression coverage for workspace switching, module-loading visibility, repeated saves and AI takeover where existing tests miss them. Exercise onboarding at desktop and narrow widths for all nine types and three languages.

Conduct usability sessions with representative owners and reception/sales staff. Ask them to create their first record, find a customer, set a reminder, resolve a handoff and switch business. Record independent completion, time, errors and assistance needed. The proposed initial benchmark is at least 80% independent completion for these tasks. Confirm this benchmark with the product owner before treating it as a release gate.

The first reviewable delivery should complete onboarding, permission-aware navigation and Today for an existing supported manual record journey. Expand the remaining industry journeys after their contract checks, then integrate the simplified AI experience and advanced tool lifecycle controls. This sequencing covers the agreed scope incrementally.
