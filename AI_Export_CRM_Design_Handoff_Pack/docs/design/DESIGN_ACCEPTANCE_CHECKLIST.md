# UI/UX Design Acceptance Checklist

Use this checklist during the design-only phase and again during responsive QA. Mark an item only after viewing or testing the actual screen.

## Product-wide

- [ ] Every route in `ROUTE_SCREEN_INVENTORY.csv` exists or has a documented redirect.
- [ ] Every page has a defined purpose, user role, primary action and secondary actions.
- [ ] Every dynamic page has loading, empty, error and permission states where applicable.
- [ ] Global Trade Desk tokens are used consistently; no random new color palette appears.
- [ ] Contrast has been checked; status never relies on color alone.
- [ ] Focus indicators and keyboard navigation work.
- [ ] Buttons and links all have real destinations/actions; no `href="#"` or inert CTA.
- [ ] No fake metrics, testimonials, customer logos, awards, prices, limits or legal claims.
- [ ] Fixture/demo content is visibly marked and cannot be written to production data accidentally.
- [ ] Layout uses CSS logical properties and is structurally ready for RTL.
- [ ] Reduced-motion preference is respected.

## Public marketing pages

- [ ] Home page tells visitors what AI Export CRM does and who it is for without unsupported claims.
- [ ] Home page shows the capture → review → follow-up workflow.
- [ ] Product preview reflects planned UI instead of generic AI stock imagery.
- [ ] Features page explains the MVP capabilities and clearly separates future scope.
- [ ] Pricing page does not invent prices, seat limits, trials, plan quotas or discounts.
- [ ] Contact form validates input, preserves values on failure and confirms only after successful persistence.
- [ ] Privacy and Terms are marked for legal/business review; no false compliance statement.
- [ ] Header/footer navigation works on desktop and mobile.

## Authentication and onboarding

- [ ] Login, register, forgot password and reset password are distinct flows.
- [ ] Password visibility and validation work accessibly.
- [ ] Auth errors do not disclose account existence unnecessarily.
- [ ] Invitation page shows organization/role only after token validation.
- [ ] Expired/revoked/used invitation states are designed.
- [ ] Workspace is not shown as created until backend confirmation.

## CRM shell and dashboards

- [ ] Sidebar active route and page title are clear.
- [ ] Mobile bottom navigation exposes Dashboard, Contacts, Capture, Follow-ups and More.
- [ ] Capture is visibly easy to access on mobile.
- [ ] Employee dashboard is limited to employee workload where required.
- [ ] Manager dashboard shows team-level overview only for the current organization.
- [ ] Admin shortcuts do not create a separate inconsistent dashboard design.
- [ ] Failed dashboard widget does not blank the entire page.

## Capture and AI review

- [ ] Capture flow has card image, notes, AI process, review/approve and save steps.
- [ ] Camera and upload paths are designed.
- [ ] Original notes survive AI failure and route changes where promised.
- [ ] Upload/AI/save failures do not discard work.
- [ ] AI-generated content is labelled.
- [ ] Unknown fields remain unknown; no guessed values.
- [ ] Suggested actions are visually separate from buyer facts.
- [ ] Duplicate candidates require a human decision; no auto-merge.
- [ ] Approval is explicit and shows who/when after successful persistence.
- [ ] Success appears only after persistence is confirmed.

## Permissions and CRM records

- [ ] Employees can read all contacts in their own organization.
- [ ] Employees can edit only contacts assigned to them.
- [ ] Unassigned/other-owned contacts show correct read-only state to employees.
- [ ] Managers/admins have permitted organization-level edit/reassignment actions.
- [ ] UI visibility is not treated as authorization; backend and RLS enforce the policy.
- [ ] Linked tasks/interactions/deals/drafts do not bypass contact permissions.
- [ ] Contact detail clearly distinguishes original notes and AI summary.
- [ ] All contact/deal stage changes that require history show timeline/audit evidence.

## Follow-ups, tasks and emails

- [ ] Today/Upcoming/Overdue/Waiting/Drafts views have truthful query definitions.
- [ ] Overdue calculation uses a documented timezone rule.
- [ ] Task actions reflect real status changes.
- [ ] Email drafts are editable and saveable.
- [ ] Copy and mail-client link work where valid.
- [ ] Sent/reply status is manually recorded in MVP.
- [ ] No automatic email send/delivery/open/reply claim appears.
- [ ] AI email draft uses approved CRM facts only.

## Pipeline and deals

- [ ] Seven initial pipeline stages appear in the specified order.
- [ ] Pipeline can be used without drag-and-drop (keyboard/list alternative).
- [ ] Mobile uses list/stage-filter approach, not a cramped seven-column board.
- [ ] Estimated deal amount appears only when entered by a user.
- [ ] Won/Lost stage transition confirmation is designed.
- [ ] Stage history is visible and AI does not move stages.

## Team, notifications, search and settings

- [ ] Admin/manager/employee views differ according to permissions.
- [ ] Role management is admin-only by default.
- [ ] Notification links route only to records the user can access.
- [ ] Global search shows no unauthorized snippets/results.
- [ ] Search keyboard behavior is clear.
- [ ] Settings show only implemented preferences and controls.
- [ ] Arabic is not enabled before translation coverage is complete.

## Responsive review

- [ ] Screenshots captured at 1440px, 1024px, 768px and 390px widths.
- [ ] All critical flows work at 390px and at minimum 320px width.
- [ ] Tables transform into usable mobile layouts.
- [ ] Form actions do not become hidden behind mobile browser UI.
- [ ] Touch targets are comfortable and appropriately spaced.
- [ ] No accidental page-level horizontal overflow.

## Design approval record

- [ ] Agent supplied screenshots and click-through route.
- [ ] Known deviations and open decisions are listed.
- [ ] User approved design version/date before feature implementation starts.
