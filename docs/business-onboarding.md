# NiWa web business onboarding and module management

Product and API specification · 30 November 2026 · Scope: customer web console

## Outcome and entry conditions

A business owner can open NiWa, choose a language and business type, review a useful starting setup, and begin manual work on Today without connecting WhatsApp. A second business has its own workspace, configuration, staff and records. The active business name is visible on Today. Switching businesses reloads its configuration and clears the previous business’s draft and data from view.

The web flow begins after authentication and workspace selection or creation. The existing configuration API requires workspace context even for its catalog. “Finish setup” confirms configuration for that workspace. A repeat click or network retry must never create another business. For existing workspaces with live data and no onboarding record, offer an owner-led review based on current selections. Opening the wizard must never apply a fresh preset to them.

## First-run experience

1. Ask for interface language once using English, Hindi or Hinglish. Prefill the business name when available. Allow language changes later under More → Language. Interface language and customer message language are independent.
2. Ask “What kind of business do you run?” Show the nine names below as single-choice options. Explain that a separate business can be added later. Changing the choice before confirmation refreshes the suggested setup.
3. Show **Your business setup**. Put the recommended tools first, with an editable selection and a single “Add more tools” control. Show customer records as included. Use the backend’s outcome labels and descriptions, localized for the selected language. Examples include “Track stock”, “Manage purchases” and “See money received and owed”. Keep the technical keys internal.
4. Show the effect of an edit immediately. Selecting Sales includes Products with the explanation “Orders use your product and service list.” If a required tool is deselected, name the selected tools that require it. Preserve edits when navigating back. Reviewing a selection never connects a provider, sends a message or activates an agent.
5. **Finish setup** saves the reviewed choices. Show a pending state while saving. Open Today once the backend confirms the selection. Present optional channel connection or module setup in context. Keep manual work available while an independent module needs attention.

Use the existing desktop sidebar and responsive web navigation. Keep Today, Chats, the business-specific work area and More in a predictable order when available. Hide disconnected WhatsApp-only functionality and omit unauthorized links, cards, search results and create actions. The third destination must open a working record list with its matching create action. A preset label alone does not establish a working booking or appointment workflow. Use labeled controls, keyboard navigation, visible focus, and text alongside status colors. Announce dependency changes and save failures to assistive technology.

## Target presets

Every row includes CRM, Sales, Products and Analytics. Products is required wherever Sales or Inventory is selected, including service businesses. The table describes the agreed target. The current backend catalog supports a subset, detailed below.

| Business type | Work area / primary action | Additional recommended tools |
|---|---|---|
| Shop / Retail | Orders / New order | Inventory, Purchasing, Finance |
| Wholesale / Distribution | Orders / New order | Inventory, Purchasing, Finance |
| Services / Bookings | Bookings / New booking | Finance |
| Real estate | Leads / Add lead | AI Agents |
| Travel agents | Bookings / New booking | Finance, AI Agents |
| Online sellers | Orders / New order | WhatsApp, Inventory, Finance |
| B2B Manufacturers & Trading Firm | Enquiries / Add enquiry | Inventory, Purchasing, Finance |
| Clinics & Diagnostic Centers | Appointments / New appointment | Finance, AI Agents |
| Auto / Machinery / Equipment Dealers & Service Centers | Jobs / New job | Inventory, Purchasing, Finance, AI Calling |

Resolve dependencies before showing the final selection. Under the agreed target, AI Agents also selects WhatsApp. An owner can remove both and continue manually. Selecting AI Calling leaves provider connection as a separate step. Selecting Finance or disabling Sales must use the backend’s published dependency rules. Core manual customer records, reminders and the business record remain accessible according to member permissions. Optional Sales gates its extra tools. Where the only available order implementation requires Sales, the manual core record needs an explicit backend capability mapping before release.

## Web API contract in the current repository

Paths below are relative to the existing API client base. Use its authentication and active-workspace handling. Successful operations return HTTP 200 with the result under `data` and `success: true`.

| Method and path | Caller and input | Result and web use |
|---|---|---|
| GET /modules/catalog | Authenticated, active workspace | Returns `moduleCatalogVersion`, `modules`, `businessTypes`. Render choices, outcomes, dependency keys and preset metadata. |
| GET /modules/onboarding | Owner, admin, member or viewer | Returns `onboarding`, `catalog`, effective `modules` and `canManage`. Use for initial load, resume and post-save verification. |
| PUT /modules/onboarding | Owner or admin in active workspace | Apply the reviewed preset and dependencies. Returns `onboarding`, written module records, `preset` and `moduleCatalogVersion`. The returned module list is partial. Refresh effective state before rendering navigation. |
| GET /modules | Any permitted workspace member | Returns all registered modules with dependencies, enabled status, setup status, selection source, outcome text and available setup error details. |
| PATCH /modules/:moduleKey | Owner or admin, body with `status` equal to `ENABLED` or `DISABLED` | Changes one module. Current enable validates already-enabled dependencies. Current disable rejects core modules and dependencies still in use. Refresh workspace-scoped queries after success. |

Example initial review submission for a retailer who selected only Sales in addition to the included core. Use the actual version returned by the catalog in place of the illustrative version below.

```json
{
  "businessTypeId": "retail",
  "businessName": "Meera Stores",
  "interfaceLanguage": "hinglish",
  "moduleCatalogVersion": 1,
  "moduleKeys": ["sales"]
}
```

Send the owner’s requested keys. The service resolves Products and records dependency provenance. Omitting `moduleKeys` applies preset defaults. An explicit empty list asks for core only. The controller accepts a business type ID up to 80 characters, optional name up to 120, up to 50 module keys and the language values `english`, `hindi`, `hinglish`. Send catalog version on every web onboarding submission. On 409, reload options, retain valid choices and ask the owner to review changes. On 400, show the actionable validation reason and retain the draft. On a lost response, read back the active workspace before retrying. A denied write must restore the last confirmed state.

## Persistence, access and lifecycle requirements

Use the existing workspace onboarding and workspace module records. Persist business type, applied workflow preset ID and version, catalog version, and interface language. For each module preserve effective state, setup state and provenance (`required`, `preset`, `user_enabled`, `user_disabled`). Core is permanently included. Resolve transitive dependencies on the server and explain them using catalog metadata. Keep a user’s explicit choice recoverable when a later migration changes dependencies. Read setup per active workspace. Membership and action authorization must be enforced server-side independently of workspace module availability.

More → Business setup → Modules is visible to owners and authorized admins. Show selected and available tools, reasons for required tools, setup status, permission implications and recommended updates. Preview the effect before saving. For example, “Sales uses your product list. Turn off Sales before turning off Products.” Disable hides the tool and stops new module jobs and automations. Preserve business data for reactivation.

| Display status | Meaning and available action |
|---|---|
| Ready | Required setup succeeded. Open the tool if authorized. |
| Setting up | Selection saved. Show progress and allow other work. |
| Needs attention | Show the failed step in plain language and offer Retry setup to an authorized operator. Reuse completed setup safely. |
| Disabled | Preserve existing records. An authorized operator can enable the tool again after reviewing dependencies. |

Use stable module IDs and versioned presets. Updated recommendations apply automatically to new workspaces only. An existing owner can review and accept a recommended update. Enforce required dependency changes through explicit, communicated migrations. Retain user overrides, including deliberate exclusions. Concurrent saves and interrupted setup must leave a recoverable, internally consistent selection. Revalidate the active workspace, permissions and dependencies on every write.

## Personalized Today and AI setup

Lead with the work the current member can act on: unanswered chats, due reminders, pending business records and permitted payments. Use the primary action in the preset table. Offer secondary creation actions in its adjacent menu. An empty Today should offer the first manual action. For clinics, restrict patient and billing details by permission and use generic notification text.

When AI Agents is selected, reuse the existing agent templates, capabilities and handoff configuration. Offer a short business-specific setup and explicit activation. Advanced configuration belongs under More → AI settings for authorized operators. Once activated, AI handles eligible new chats. Human takeover stops AI sending immediately. Human only persists until an authorized user explicitly gives the chat back. Today’s Waiting for human list shows the permitted customer context, reason, wait and assignee with Take over. Route first to the existing chat owner, then a suitable preset queue, then the workspace owner. Flag uncertain routing for review. Staff can correct a queue and suggest a future rule for admin approval.

## Differences that affect delivery

* The current registry treats both CRM and Communication as core. The web module hook also forces both on and temporarily treats modules as enabled while loading. Optional WhatsApp requires a server-backed distinction between channel availability and core functionality. Use a neutral loading state until access is known.
* Analytics and AI Agents currently lack standalone keys in this registry. Their feature screens or agent presets alone do not establish selectable modules. Publish backend definitions and updated preset versions before offering the toggles.
* Today’s registry requires Products for Sales and Inventory, and Products plus Inventory for Purchasing. Finance has no registered dependency. Inventory and Sales do not require one another in current code. Resolve policy differences in the versioned registry before offering dependency messages. Web must render the graph the server actually enforces.
* The initial apply service resolves dependencies, writes modules sequentially, then writes onboarding. Its disabled-preset path uses insert-only updates. Reapplying the wizard is not a reliable replacement for an edited existing selection. Management changes requiring multiple writes need server-side reconciliation, retry safety and a final effective-state response.
* The inspected enable/apply paths set modules directly to READY. The four status values exist, but these routes provide neither retry setup nor migration acceptance or server-generated impact previews. Those operations require backend support before the corresponding web actions ship. Use the existing module records and services as the integration point.

## Acceptance scenarios

1. For all nine types, verify the displayed outcome labels, recommended selection, required dependencies, third destination and primary action against the returned catalog. Verify English, Hindi and Hinglish at desktop and narrow web widths.
2. Create a manual workspace without WhatsApp. Complete its first core record and reminder. Reload and verify the same business, language and choices. Connect WhatsApp later without losing history. Auto-link only an unambiguous phone match in this workspace.
3. Select Sales alone. Products appears as required before confirmation. Attempting to disable Products names the actual dependent. Removing Inventory succeeds when all its dependents are disabled.
4. Switch between two businesses with different presets. Verify navigation, cache, drafts, notifications and record access follow the active membership. A member opening management directly cannot mutate settings.
5. Interrupt save, retry, simulate stale catalog and submit concurrent edits. Verify the confirmed state, provenance and counts after reload. Check that disabling and re-enabling a tool preserves its records.
6. Simulate setup failure. The affected module shows Needs attention and can recover without duplicating setup work. Other enabled tools remain usable. A new preset version preserves an existing owner’s disabled modules until reviewed.
7. In a clinic workspace, confirm reception cannot read restricted billing through Today, notifications or direct access. Take over an AI chat and verify subsequent customer messages stay human-handled across reload until explicitly released.

## Repository references

Backend sources are `NiWa-backend/src/modules/module-registry/{module-registry,workspace-module.routes,workspace-module.controller,workspace-module.service}.ts`, the workspace onboarding and module models, and `NiWa-backend/src/tests/module-management.test.ts`. Web integration points include `NiWa-frontend/lib/workspace/use-workspace-modules.ts`, `lib/api/api-client.ts`, the sidebar, responsive navigation, command palette, universal create modal and the existing AI Agent Studio.
