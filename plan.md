# Sahulat marketplace implementation plan

## Product and implementation

Build on the initialized React/Express/tRPC/Drizzle/MySQL app. Use the existing Manus OAuth session, persisted `users` records and owner-admin role; keep browsing public, but require an authenticated account to submit a booking or provider application. Store applications, service listings and bookings in additive MySQL tables. Expose public catalogue queries, customer mutations for booking/application submission, and role-checked provider/admin operations through tRPC. Admin mutations are protected by the server-side admin role; provider job ownership is bound to a stable user ID stored on listings and bookings. Booking and payment transitions are guarded server-side, so a booking cannot be repeatedly accepted/rejected/completed out of order, and cash payment cannot be recorded before completion or refunded unless previously recorded.

The customer flow is search/browse → compare professionals → choose a service and time → enter address/details → review a PKR total → submit a booking → track confirmation/completion and payment status. Payment v1 supports cash after service and a clear payment-state ledger. Stripe was not selected in the saved feature choices, so do not collect card details or simulate a successful online charge; present online payment as not yet connected. Provider applications remain pending until an admin decision. Admin screens cover pending applications, booking decisions, service listings and payment status. Admin can create listings only for an approved provider. Provider listings assign each booking to that provider account.

## Design

Three style directions, with tail probabilities: contemporary editorial marketplace (0.06); playful pastel service directory (0.04); quiet luxury concierge (0.03). Choose contemporary editorial marketplace, aligned with the supplied Sahulat reference.

- **Design Movement:** Contemporary editorial commerce with a warm South Asian service-marketplace character.
- **Core Principles:** Help customers choose confidently; make trust and price legible; keep actions calm and direct; let status be visible without jargon.
- **Color Philosophy:** Deep ink and warm ivory create dependable contrast, while a saturated leaf-green signature marks progress, trust and primary actions. Clay and saffron appear only as restrained service accents.
- **Layout Paradigm:** Offset, magazine-like hero composition with a narrow trust rail, a search card spanning the fold, then horizontally browsable categories and roomy provider cards; dashboards use a practical side rail with a dense but readable work area.
- **Signature Elements:** A small four-petal Sahulat mark; pill-shaped verification/status labels; subtle dotted route motifs around service discovery.
- **Interaction Philosophy:** Every primary action has an immediate visible outcome, forms have clear steps and price summaries, and review decisions show pending/approved/rejected states with confirmation.
- **Animation:** Brief opacity/vertical entrance for hero and cards, gentle hover elevation on actionable cards, crisp progress/status transitions, and reduced-motion support; no motion that delays navigation.
- **Typography System:** Use a confident geometric sans for headings and a highly legible neutral sans for body and UI; use tabular numerals for PKR prices, clear heading scale and short line lengths.
- **Brand Essence:** Trusted neighbourhood help, booked with clarity; personality: capable, welcoming, straightforward.
- **Brand Voice:** Headlines name the customer's task; CTAs use direct verbs. Examples: “A good fix starts with a trusted pro.” and “See who’s ready in your neighbourhood.”
- **Wordmark & Logo:** A custom four-petal service mark beside a lower-case Sahulat wordmark, with the mark reused as a compact icon.
- **Signature Brand Color:** Leaf green.

## Project structure

- `client/src/pages/Home.tsx`: home, category discovery, service cards and cross-links into booking, applications and dashboards.
- `client/src/pages/Services.tsx`: searchable catalogue with city/category filters.
- `client/src/pages/Booking.tsx`: provider detail, booking form, cash-only payment selection and confirmation.
- `client/src/pages/ProviderApply.tsx`: provider application form and pending-state explanation.
- `client/src/pages/Account.tsx`: customer booking history/status and provider job actions.
- `client/src/pages/Admin.tsx`: protected application, booking, listing and payment review interface.
- `client/src/components/`: shared navigation, page shell, provider/service cards, badges, forms and responsive components.
- `client/src/App.tsx` and `client/src/index.css`: routes, global theme and responsive visual language.
- `drizzle/schema.ts`, `drizzle/relations.ts`, `drizzle/migrations/`: additive persistent marketplace schema and migration history.
- `server/db.ts`: parameterized data-access helpers and guarded status transitions.
- `server/routers.ts`: public, signed-in and admin-gated tRPC procedures.

## Constraints

The existing production reference cannot be attached as source code from its URL, so this is an improved new Webdev project. No Stripe integration or card processing is enabled. Persistent operations require a valid Manus login and the initialized managed database; admin authority is based on the server-side user role, not a browser-only switch.
