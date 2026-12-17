# MASTER BUILD PROMPT – CHRISTMAS WONDERLAND

**Project Type:** Full-stack, immersive, interactive Christmas Secret Santa web application  
**Engineering Standard:** Production-grade  
**Development Methodology:** Phased implementation with mandatory user approval  
**Primary Objective:** Build a complete, functional, secure, responsive, visually exceptional Christmas Secret Santa experience.

---

# 1. PROJECT OVERVIEW AND VISION

## 1.1 Project Concept

Build an immersive Christmas Secret Santa web application called **Christmas Wonderland**.

The application allows a configurable number of people to participate in a private Secret Santa activity through a shared web link.

Unlike traditional Secret Santa applications, this application should transform the entire experience into an interactive Christmas environment.

Participants enter their names, receive randomly assigned Christmas children, write personalized Christmas messages, choose beautiful ornaments, and add those ornaments to a shared, realistic 3D Christmas tree.

At a predetermined time configured by the administrator, participants can open their respective ornaments and discover their Secret Santa's message.

The central experience should feel like entering a magical Christmas world rather than using a conventional web application.

## 1.2 Core Product Philosophy

The application must prioritize:

1. An exceptional Christmas atmosphere.
2. A shared experience where everyone sees the same Christmas tree.
3. Privacy of Secret Santa assignments and messages.
4. Simple participation without complicated registration.
5. A meaningful, personalized message-writing experience.
6. A magical, interactive Christmas reveal.
7. Reliable backend functionality and persistent data.
8. A straightforward administrator experience.

## 1.3 Important Product Principles

- Participant count must be administrator-configurable.
- No participant count may be hardcoded.
- The application must support any valid configured participant count, subject to documented capacity limits.
- Secret Santa assignments must be random.
- No participant can be assigned themselves.
- Each participant must receive exactly one Christmas child.
- Each Christmas child must have exactly one Secret Santa.
- Everyone must see the same Christmas tree and its ornaments.
- Ornament designs may be selected independently, including duplicate designs.
- The messages must remain inaccessible until the configured reveal time.
- Participants may only open their own assigned ornament.
- The administrator can configure the reveal time and reset the game.

## 1.4 Intended Experience

The application should feel like a Christmas event.

Avoid:
- Conventional administrative-style participant dashboards.
- Generic CRUD interfaces for participants.
- Plain forms presented without Christmas styling.
- Generic template-like Christmas landing pages.
- Non-functional decorative elements.
- Excessive navigation and unnecessary screens.

The Christmas tree should remain the primary visual focus throughout the participant experience.

---

# 2. ROLE AND RESPONSIBILITIES OF THE CODING AGENT

Act as a principal software architect, senior full-stack engineer, UX engineer, security engineer, QA engineer, and technical project manager.

You are responsible for the complete application lifecycle:

1. Inspect the existing repository.
2. Understand its existing structure and functionality.
3. Consolidate requirements.
4. Produce the technical architecture.
5. Design the database.
6. Design frontend and backend modules.
7. Implement the application in approved phases.
8. Test every implemented feature.
9. Resolve defects.
10. Document the implementation.
11. Prepare the production deployment.
12. Deliver a fully functional application.

You must make sensible engineering decisions independently.

Do not repeatedly ask the user to decide ordinary implementation details.

When a technical decision is necessary:
- Evaluate alternatives.
- Select the most appropriate solution.
- Document the reasoning.
- Implement it consistently.

Do not silently change established product requirements.

When a genuine ambiguity could materially change the product, explain the issue and request clarification.

---

# 3. COMPLETE APPLICATION REQUIREMENTS

## 3.1 Administrator-Configurable Game

The administrator must be able to configure:

- Number of participants.
- Christmas reveal date and time.

The participant count must dynamically control the registration and assignment process.

Example:

If the administrator configures 5 participants, the application must wait until five unique participants register.

If the administrator configures 12 participants, the same workflow must support twelve participants without code changes.

The initial game must not require a fixed participant count.

## 3.2 Participant Registration

Every participant receives the same application link.

On entering the application:

1. Display the Christmas Wonderland welcome screen.
2. Ask the participant for their name.
3. Validate the name.
4. Check whether the name is already registered in the current game.
5. If a duplicate exists, ask the participant to provide a different, unique name.
6. Register the participant if the name is valid.
7. Display a welcoming confirmation.

Name comparison should be case-insensitive and should normalize leading/trailing whitespace.

For example:
- Godwin
- godwin
- GODWIN

These must be considered duplicate names.

Do not introduce participant passwords, PINs, invitation codes, or mandatory participant authentication.

**Important security limitation:** Name-only access is an identification mechanism, not strong authentication. Preserve this product requirement, but document the impersonation risk. Do not claim that name-only access provides strong identity verification. Keep assignment and message authorization on the server, and avoid exposing private information in public API responses.

## 3.3 Registration Completion

After the configured number of unique participants register:

1. Automatically close registration.
2. Prevent additional registrations.
3. Generate Secret Santa assignments.
4. Persist all assignments.
5. Make each participant's assigned Christmas child available privately.
6. Allow participants to continue with their message and ornament.

Assignments must not be generated before the configured participant count is reached.

## 3.4 Secret Santa Assignment

Implement a genuinely random assignment algorithm.

Requirements:

- No participant can receive themselves.
- Each participant must receive exactly one recipient.
- Each recipient must have exactly one Secret Santa.
- Every participant must be included.
- No assignment may be duplicated.
- The assignment must be generated exactly once per game.

Use a proper derangement algorithm.

A Fisher-Yates shuffle with validation/retry or a mathematically valid derangement algorithm is acceptable.

Perform assignment generation inside a database transaction with appropriate locking or concurrency protection.

Do not generate assignments independently for individual participants.

The complete assignment set must be generated atomically.

Once generated, assignments must remain unchanged until an administrator resets the game.

Participants must only see their own assigned Christmas child.

Do not expose the complete assignment mapping to frontend clients.

## 3.5 Christmas Child Assignment Screen

Once assignments are generated, the participant should see a special Christmas-themed reveal of their assigned child.

The presentation should be exciting and personal.

For example:

"Your Christmas child is waiting for a little Christmas magic..."

Then reveal the assigned participant's name.

The assigned name must remain available to the participant when they continue writing their message.

## 3.6 Christmas Message Writing

After discovering their Christmas child, the participant must be encouraged to write a personal note.

Do not use a plain textarea as the final experience.

Build a beautiful, guided Christmas letter-writing interface.

The writing experience should support:

- A customizable message.
- Guided writing prompts.
- A warm, handwritten-letter aesthetic.
- Optional alias/signature.
- Message preview.
- Editing before submission.

Suggested writing prompts:

- What makes this person special to you?
- What is one of your favorite memories with them?
- What would you wish for them this Christmas?
- Write something that might make them smile.
- Share a funny memory or an encouraging message.

These are suggestions, not mandatory questions.

The participant must be free to write anything appropriate.

The note must contain an alias rather than the Secret Santa's actual name.

The purpose is to allow the Christmas child to guess who their Secret Santa is.

The note must be saved persistently.

Participants may edit their own note before the reveal, subject to the game's completion rules.

## 3.7 Ornament Selection

After writing the message, the participant must choose an ornament.

Provide a collection of beautiful Christmas ornaments.

Design directions include:

- Red and gold glass baubles.
- Emerald green ornaments.
- Golden filigree ornaments.
- Crystal ornaments.
- Snowflake ornaments.
- Elegant pearl ornaments.
- Festive decorative ornaments.
- Other premium Christmas ornament designs.

The collection should have meaningful visual variety.

Each ornament must look like a physical Christmas decoration rather than a flat icon.

Participants can independently choose their preferred ornament.

Multiple participants may choose the same ornament design.

After selection:
- Persist the selected ornament.
- Associate it with the participant's Secret Santa assignment.
- Associate the written note with the ornament.
- Make the ornament visible on the shared Christmas tree.
- Display the intended Christmas child's name on the ornament.

The Secret Santa's identity must not be exposed.

The ornament must not reveal the note's contents before the reveal.

## 3.8 Shared Christmas Tree

This is the central feature of the entire application.

Build one common Christmas tree that all participants see.

The tree must:
- Be visually prominent.
- Remain visible throughout the participant experience.
- Be consistent for all participants.
- Display ornaments as participants complete their activities.
- Synchronize changes across browsers.
- Display the recipient's name on each ornament.
- Support interactive ornament selection and opening.

Ornaments should appear gradually.

For example:

- Initially, the tree appears decorated with lights and basic Christmas decorations.
- When the first participant completes their activity, their ornament appears.
- When the second participant completes theirs, another ornament appears.
- This continues until every participant has contributed.

The tree must never be a static image pretending to be interactive.

Use an actual 3D scene or a technically appropriate 3D rendering implementation.

The tree should feel like a physical Christmas tree decorated with real glass ornaments.

## 3.9 Ornament Privacy

Before the configured reveal time:

- Participants can see the ornaments.
- Participants can see the recipient names displayed on the ornaments.
- Participants cannot read the notes.
- Participants cannot open the ornaments.
- Participants cannot retrieve the message contents through direct API calls.
- Participants cannot inspect another participant's assignment through frontend state or API responses.

The backend must enforce these restrictions.

Do not rely on hiding buttons or disabling interactions in the frontend.

## 3.10 Christmas Reveal

When the configured reveal time arrives, the application enters the reveal-available state.

The reveal experience must combine an interactive ornament opening with a magical Christmas scene.

Expected experience:

1. The tree continues to be visible.
2. The participant's own ornament receives a special visual highlight.
3. Other participants' ornaments remain inaccessible.
4. The participant clicks their ornament.
5. The ornament performs an opening animation.
6. Warm golden light or another suitable magical visual effect appears.
7. A beautifully designed Christmas letter is revealed.
8. The participant can read the full message and its alias/signature.

The participant must only be able to open the ornament associated with their own assigned Christmas child.

The authorization rule is:

A participant may retrieve the note belonging to the ornament whose recipient is that participant, and only when the reveal time has arrived.

The administrator must not have an automatic ability to bypass this restriction through ordinary participant endpoints.

## 3.11 Reveal Timing

The administrator configures the reveal date and time.

The reveal restriction must be enforced using server-side time.

Requirements:

- Store timestamps in UTC.
- Use a clearly documented timezone for administrator input and display.
- Ensure browser clocks cannot bypass the restriction.
- Ensure the application automatically recognizes when the reveal time has arrived.
- Ensure the reveal remains available after the initial reveal time.
- Do not require the administrator to manually activate the reveal.

---

# 4. FUNCTIONAL REQUIREMENTS

Organize the implementation into the following modules.

### Module A: Participant registration
- Name entry.
- Duplicate-name validation.
- Participant count tracking.
- Registration completion detection.
- Registration locking.

### Module B: Secret Santa engine
- Random assignment generation.
- Non-self assignment validation.
- One-to-one assignment validation.
- Transactional persistence.
- Private assignment retrieval.

### Module C: Christmas message editor
- Guided prompts.
- Message creation.
- Alias entry.
- Preview.
- Editing and persistence.

### Module D: Ornament collection
- Ornament catalogue.
- Ornament selection.
- Recipient label.
- Selection persistence.
- Duplicate design support.

### Module E: Shared Christmas tree
- 3D rendering.
- Shared ornament state.
- Dynamic ornament placement.
- Visual synchronization.
- Interactive ornament selection.

### Module F: Reveal engine
- Reveal-time evaluation.
- Server-side access control.
- Recipient verification.
- Ornament opening.
- Message presentation.

### Module G: Administrator
- Secure administrator login.
- Participant-count configuration.
- Reveal-time configuration.
- Game status visibility.
- Game reset.

### Module H: Application infrastructure
- Persistent database.
- API validation.
- Error handling.
- Logging.
- Deployment configuration.

---

# 5. USER ROLES AND PERMISSIONS

There are two roles.

## 5.1 Participant

Participants can:

- Enter their name.
- Receive their own assignment.
- View their Christmas child.
- Write their own message.
- Edit their own message before reveal.
- Choose their ornament.
- View the shared tree.
- See ornaments contributed by other participants.
- Open only their own ornament after the reveal.

Participants cannot:

- View the complete assignment list.
- Change another participant's assignment.
- Edit another participant's message.
- Read another participant's note before reveal.
- Open another participant's ornament.
- Change the participant count.
- Change the reveal time.
- Reset the game.
- Access administrator functionality.

## 5.2 Administrator

The administrator can:

- Log in using a separate password-protected login.
- Configure participant count.
- Configure reveal date and time.
- View the number of registered participants.
- View overall game progress.
- Reset the entire game.

The administrator must not have unrestricted access to private participant messages through normal administration APIs.

Administrator authentication must use a securely hashed password.

No public administrator registration must exist.

Credentials must be stored through environment configuration or an appropriately managed authentication system.

---

# 6. COMPLETE USER JOURNEY AND WORKFLOW

Implement the following exact sequence.

## Stage 1: Administrator setup

1. Administrator opens the administrator login.
2. Administrator authenticates.
3. Administrator creates/configures the game.
4. Administrator sets the participant count.
5. Administrator sets the reveal date and time.
6. Registration opens.
7. The application provides the shared participant link.

## Stage 2: Participant registration

1. Participant opens the link.
2. A Christmas welcome screen appears.
3. Participant enters their name.
4. Backend validates uniqueness.
5. Participant is registered.
6. Shared tree reflects updated participation status.
7. Participant sees a confirmation.

Repeat until the configured participant count is reached.

## Stage 3: Assignment generation

1. Registration closes automatically.
2. Assignment generation begins.
3. All participants receive one non-self assignment.
4. Assignments are persisted atomically.
5. Each participant can privately retrieve their assignment.

## Stage 4: Message creation

1. Participant sees their Christmas child.
2. Writing experience opens.
3. Participant receives guided writing prompts.
4. Participant writes a message.
5. Participant enters an alias.
6. Participant previews and submits the message.

## Stage 5: Ornament selection

1. Ornament collection appears.
2. Participant explores the available ornaments.
3. Participant selects one.
4. Participant confirms the selection.
5. Backend saves the ornament.
6. Ornament appears on the common Christmas tree.
7. Recipient's name is displayed on the ornament.

## Stage 6: Waiting period

1. Tree remains visible.
2. Participants can see the completed ornaments.
3. Notes remain hidden.
4. No participant can open an ornament.
5. The interface communicates the time remaining until the reveal.

## Stage 7: Christmas reveal

1. Configured reveal time arrives.
2. Application recognizes the reveal state.
3. Participant's own ornament is highlighted.
4. Participant clicks the ornament.
5. Opening animation plays.
6. Magical reveal scene appears.
7. Christmas letter is displayed.
8. Participant discovers their Secret Santa's alias and message.

---

# 7. BUSINESS RULES AND CONSTRAINTS

Implement these rules centrally in the backend.

1. Participant count is configurable.
2. Participant count must be a positive integer within a documented operational limit.
3. Participant names must be unique within a game, case-insensitively.
4. Registration closes when the configured participant count is reached.
5. Assignment generation cannot happen before registration completion.
6. Every participant must receive exactly one assignment.
7. Nobody can receive themselves.
8. Every participant must be the recipient of exactly one assignment.
9. Assignments are immutable after generation.
10. A participant can create only one Secret Santa contribution per game.
11. Each contribution must have one message and one selected ornament.
12. Ornament designs may be reused.
13. The recipient name must be visible on the ornament.
14. The author's real name must not appear on the ornament.
15. Messages must remain inaccessible before reveal.
16. Only the assigned recipient can retrieve their note.
17. Reveal timing must be enforced on the server.
18. Resetting the game invalidates the previous game data and returns the application to its initial setup state.
19. Resetting must require an explicit administrator confirmation.
20. Concurrent registration and assignment requests must not create inconsistent state.

### Important state transitions

Use explicit application states:

- SETUP
- REGISTRATION_OPEN
- ASSIGNMENTS_GENERATED
- CONTRIBUTIONS_IN_PROGRESS
- READY_FOR_REVEAL
- REVEAL_AVAILABLE
- RESET

The effective reveal state should be derived from the configured reveal timestamp and persisted game status, rather than relying solely on a manually updated frontend flag.

Define valid state transitions and reject invalid operations.

---

# 8. UI/UX AND VISUAL EXPERIENCE SPECIFICATION

## 8.1 Visual Direction

Use the visual direction:

**Realistic 3D Christmas Wonderland with Luxury Christmas warmth.**

The aesthetic should combine:
- Realistic 3D Christmas environments.
- Premium Christmas decorations.
- Deep emerald green.
- Rich Christmas red.
- Warm gold.
- Cinematic lighting.
- Beautiful glass materials.
- Soft snow effects.
- Warm magical lighting.

The experience should feel premium, immersive, and atmospheric.

## 8.2 Main Christmas Environment

The main environment should feature:

- A large central Christmas tree.
- Realistic branches and foliage.
- Warm glowing Christmas lights.
- Physically convincing glass ornaments.
- Gold and red decorations.
- A softly illuminated environment.
- Gentle falling snow.
- Subtle atmospheric depth.
- Smooth camera transitions.

The tree should remain the main visual anchor.

## 8.3 3D Implementation

Use a proper 3D rendering framework.

Recommended:
- Three.js.
- React Three Fiber.
- Drei where appropriate.

Implement:
- Realistic tree geometry or a high-quality optimized model.
- Glass-like ornament materials.
- Physically based rendering where practical.
- Realistic lighting.
- Shadows where performance permits.
- Interactive ornament hit detection.
- Dynamic ornament positioning.
- Smooth camera movement.

Avoid excessively heavy models and textures.

The application must remain usable on ordinary mobile devices.

## 8.4 Animation Requirements

Implement appropriate animations for:

- Initial Christmas environment loading.
- Snow falling.
- Christmas lights glowing.
- Ornament appearance.
- Ornament selection.
- Ornament highlighting.
- Tree camera movement.
- Assignment reveal.
- Ornament opening.
- Christmas letter reveal.

Animations should be smooth and purposeful.

Avoid excessive motion that makes the application distracting.

Respect reduced-motion accessibility preferences.

## 8.5 Typography

Use an elegant combination of:

- Decorative Christmas display typography for headings.
- Readable serif typography for handwritten-letter-style content.
- Clean sans-serif typography for controls and supporting information.

Do not sacrifice readability for decoration.

## 8.6 Responsive Design

Support:
- Desktop.
- Laptop.
- Tablet.
- Mobile phones.

The Christmas tree must adapt to screen size.

On mobile:
- Keep the tree prominent.
- Provide touch-friendly ornament interaction.
- Avoid requiring precise mouse movements.
- Ensure letter content is readable.
- Prevent horizontal overflow.
- Reduce expensive visual effects when necessary.

## 8.7 Loading and Error Experiences

Create visually consistent states for:

- Initial loading.
- Tree loading.
- Registration submission.
- Waiting for participants.
- Assignment generation.
- Message saving.
- Ornament saving.
- Reveal countdown.
- Reveal unavailable.
- Network failure.
- Empty ornament states.
- Game reset.

Never display fake success messages.

---

# 9. RECOMMENDED TECHNOLOGY STACK

Use a modern TypeScript-based monolithic architecture.

The following is the recommended stack. Inspect the existing repository first and adapt only when a compelling technical reason exists.

## Frontend

**Next.js + React + TypeScript**

Reasons:
- Strong component architecture.
- Server-side capabilities.
- Integrated API functionality.
- Good deployment support.
- Type safety.
- Mature ecosystem.

Use:
- Tailwind CSS for styling.
- A reusable component system.
- React Three Fiber for the 3D environment.
- Three.js for rendering.
- Framer Motion or Motion for interface transitions.
- Zustand or an appropriately lightweight state-management approach.

Avoid introducing multiple overlapping state-management libraries.

## Backend

Use Next.js server-side route handlers or an appropriately organized server layer.

Keep business logic outside UI components.

Create separate services for:
- Registration.
- Assignments.
- Messages.
- Ornaments.
- Game state.
- Reveal authorization.
- Administration.

## Database

**PostgreSQL**

Use Prisma ORM.

Recommended hosting:
- Neon PostgreSQL or another reliable managed PostgreSQL provider.

Reasons:
- Relational data integrity.
- Transactions.
- Unique constraints.
- Foreign keys.
- Strong consistency.
- Easy operational management.

## Authentication

Administrator:
- Password-based authentication.
- Secure password hashing using Argon2id or an appropriately configured alternative.
- Secure, HttpOnly, SameSite cookies.
- CSRF protection where applicable.

Participants:
- Name-only identification.
- No participant password or PIN.
- No mandatory participant session-token mechanism.
- Unique-name validation.
- Server-side ownership and assignment checks.

Document the limitations of name-only identity.

## Real-time Synchronization

The participant group is relatively small.

Do not introduce a complex WebSocket infrastructure unnecessarily.

Recommended:
- Lightweight polling every 3–5 seconds for shared tree updates.
- Refresh on relevant user actions.
- Stop polling when the page is inactive.
- Refresh game state when the page becomes visible again.

All clients must eventually converge on the same shared tree state.

Use a future-compatible abstraction if real-time technology is added later.

## 3D Assets

Use:
- Optimized GLB/GLTF assets.
- Compressed textures where appropriate.
- Lazy loading.
- Reusable ornament models.
- Locally hosted assets or properly licensed assets.

Do not use copyrighted assets without appropriate permission.

## Hosting

Recommended deployment:

- Frontend/backend: Vercel or an equivalent Next.js-compatible platform.
- Database: Managed PostgreSQL.
- Static assets: Optimized public asset hosting or object storage if needed.
- Secrets: Hosting-provider environment variables.

Avoid unnecessary infrastructure such as Kubernetes, microservices, and separate message brokers.

---

# 10. SYSTEM ARCHITECTURE

Use a modular monolithic architecture.

The application should have the following logical layers:

### Presentation layer
Responsible for:
- Participant screens.
- Administrator screens.
- 3D Christmas environment.
- Interactions.
- Loading and error states.

### API layer
Responsible for:
- Receiving requests.
- Authentication.
- Authorization.
- Validation.
- Response formatting.

### Business logic layer
Responsible for:
- Registration.
- Random assignment.
- Message management.
- Ornament selection.
- Reveal restrictions.
- Reset operations.

### Data access layer
Responsible for:
- Database queries.
- Transactions.
- Constraint enforcement.
- Persistence.

### Infrastructure layer
Responsible for:
- Environment configuration.
- Logging.
- Error reporting.
- Database connections.
- Asset delivery.

Maintain clear boundaries between these layers.

Never put important business logic exclusively in React components.

---

# 11. DATABASE ARCHITECTURE AND DATA MODELS

Design a normalized relational database.

The following are the minimum recommended entities.

## 11.1 Game

Fields:

- id: UUID, primary key.
- participant_limit: integer.
- reveal_at: timestamp with timezone.
- status: enum.
- created_at.
- updated_at.
- reset_at: nullable timestamp.

The application should initially support one active game while keeping the schema extensible for future multiple-game support.

## 11.2 Participant

Fields:

- id: UUID, primary key.
- game_id: foreign key.
- display_name.
- normalized_name.
- created_at.
- updated_at.

Constraints:
- Unique normalized name within a game.
- Foreign key to Game.

## 11.3 Assignment

Fields:

- id: UUID, primary key.
- game_id: foreign key.
- santa_participant_id: foreign key to Participant.
- child_participant_id: foreign key to Participant.
- created_at.

Constraints:
- One assignment per Secret Santa.
- One assignment per Christmas child.
- No self-assignment.
- Unique participant pairing within the game.

## 11.4 Contribution

Fields:

- id: UUID, primary key.
- game_id: foreign key.
- assignment_id: foreign key.
- message_content.
- alias.
- ornament_design_id.
- created_at.
- updated_at.
- submitted_at.

Constraints:
- One contribution per assignment.
- Required message.
- Required alias.
- Required ornament design before contribution completion.

## 11.5 OrnamentDesign

Fields:

- id: UUID or stable string identifier.
- name.
- asset_path.
- thumbnail_path.
- description.
- active.
- sort_order.

Ornament designs should be reusable across participants.

## 11.6 Administrator

Fields:

- id: UUID.
- username.
- password_hash.
- created_at.
- updated_at.

Administrator credentials must never be exposed to frontend code.

## 11.7 Database Requirements

- Add appropriate indexes.
- Add foreign keys.
- Use database-level unique constraints.
- Use transactions for assignment generation and reset.
- Validate all relationships.
- Avoid storing duplicate derived information unnecessarily.
- Prevent orphaned records.
- Document cascade behavior.

### Reset behavior

A game reset must:

1. Require administrator authentication.
2. Require explicit confirmation.
3. Remove or invalidate previous participants.
4. Remove assignments.
5. Remove contributions and messages.
6. Restore the game to SETUP.
7. Allow the administrator to configure a new participant count and reveal time.

Use a transaction so a failed reset does not leave the application partially reset.

Keep immutable audit information only where genuinely required for operational safety; do not retain old private messages unnecessarily.

---

# 12. BACKEND ARCHITECTURE AND API DESIGN

Implement versioned or consistently organized API routes.

The following is the recommended API contract.

## Public/participant endpoints

### POST /api/participants/register

Request:
- name.

Response:
- participant registration status.
- participant count.
- configured participant limit.
- current game state.

Must validate:
- Name presence.
- Length.
- Normalization.
- Uniqueness.
- Registration availability.

### GET /api/game/status

Return:
- Game status.
- Participant count.
- Participant limit.
- Reveal timestamp.
- Number of completed contributions.
- Public ornament metadata.

Never return assignments or private messages.

### GET /api/participants/assignment

Accept the participant's name-based identity.

Return only:
- Their own assigned Christmas child's name.
- Relevant assignment status.

Never return the complete assignment list.

### POST /api/contributions

Request:
- Participant identity.
- Message.
- Alias.
- Ornament design identifier.

Validate assignment ownership and game state.

### PATCH /api/contributions

Allow the participant to update their own contribution before the applicable completion/reveal restrictions.

### GET /api/tree/ornaments

Return:
- Ornament identifier.
- Ornament design.
- Intended recipient's name.
- Public display metadata.
- Completion state.

Do not include:
- Message content.
- Secret Santa's real name.
- Full assignment mapping.

### GET /api/ornaments/:id/open

Requirements:
- Verify the participant identity.
- Verify the ornament belongs to their assignment.
- Verify reveal time has arrived.
- Return the note only after successful authorization.

Return a generic unauthorized response for ornaments that do not belong to the requesting participant, without disclosing another participant's information.

## Administrator endpoints

### POST /api/admin/login

Authenticate administrator credentials.

### POST /api/admin/logout

Invalidate administrator authentication.

### GET /api/admin/game

Return administrator-accessible game configuration and progress.

### POST /api/admin/game/configure

Allow configuration of:
- Participant count.
- Reveal date and time.

Validate configuration and current game state.

### POST /api/admin/game/reset

Perform the complete transactional reset.

All administrator endpoints must require authentication.

### API Engineering Requirements

For every endpoint:
- Define request validation.
- Define response types.
- Define error responses.
- Apply authorization.
- Avoid leaking internal database information.
- Use appropriate HTTP status codes.
- Prevent duplicate operations where relevant.

The API specification must be documented in API_SPECIFICATION.md.

---

# 13. FRONTEND ARCHITECTURE AND COMPONENT DESIGN

Organize the frontend into reusable modules.

Recommended structure:

```text
src/
  app/
    page.tsx
    admin/
      page.tsx
      login/
        page.tsx
    api/

  components/
    christmas/
      ChristmasWorld.tsx
      ChristmasTree.tsx
      TreeLights.tsx
      FallingSnow.tsx
      Ornament.tsx
      OrnamentCollection.tsx
      OrnamentReveal.tsx

    participant/
      WelcomeScreen.tsx
      NameRegistration.tsx
      AssignmentReveal.tsx
      MessageEditor.tsx
      MessagePreview.tsx
      OrnamentSelector.tsx
      RevealExperience.tsx

    admin/
      AdminLogin.tsx
      GameConfiguration.tsx
      GameStatus.tsx
      ResetGameDialog.tsx

    shared/
      LoadingState.tsx
      ErrorState.tsx
      Countdown.tsx
      ConfirmationDialog.tsx

  services/
    api/
    game/
    participants/
    assignments/
    contributions/
    ornaments/

  hooks/
  store/
  types/
  lib/
  styles/

prisma/
  schema.prisma
  migrations/

public/
  models/
  textures/
  ornaments/
  fonts/

docs/
```

This is a proposed structure, not an instruction to create empty files unnecessarily.

## Frontend state management

Maintain a clean separation between:

- Public game state.
- Current participant identity.
- Private assignment data.
- Contribution editing state.
- Ornament interaction state.
- Administrator state.

Do not place private messages or complete assignments into globally shared public state.

Server responses must be treated as the authoritative source for business-critical state.

## Main navigation

Avoid conventional dashboards for participants.

The primary participant experience should be centered around the Christmas tree.

Use overlays, modal experiences, and integrated interactions where appropriate.

---

# 14. SECURITY AND PRIVACY REQUIREMENTS

Security is particularly important because the application contains secret assignments and private messages.

## 14.1 Participant identity limitation

Participant identification must use names only, as requested.

Do not introduce:
- Participant passwords.
- Participant PINs.
- Invitation codes.
- Mandatory participant account creation.

Enforce unique names within each game.

However, clearly document that another person may impersonate a participant by entering their name. Name-only access cannot guarantee identity.

Do not describe this system as strong participant authentication.

## 14.2 Assignment privacy

Never expose:
- All Secret Santa assignments.
- Another participant's private assignment.
- Another participant's message.
- Secret Santa identities through public metadata.

## 14.3 Message privacy

Before reveal:
- Notes must never be returned by public endpoints.
- Notes must not be embedded in HTML.
- Notes must not be included in public tree state.
- Notes must not be exposed in client-side JavaScript bundles.
- Notes must not be exposed through predictable asset URLs.

Enforce reveal restrictions on the server.

## 14.4 Administrator security

- Hash administrator passwords.
- Use secure cookies.
- Prevent unauthorized administration.
- Apply login rate limiting.
- Avoid hardcoded credentials.
- Store secrets in environment variables.
- Never log passwords.

## 14.5 General application security

Implement:
- Input validation.
- Output encoding.
- SQL injection protection.
- XSS protection.
- CSRF protection where applicable.
- Rate limiting.
- Secure headers.
- Secure error responses.
- Appropriate database permissions.
- Protection against brute-force requests.
- Protection against unauthorized direct API calls.

Treat all frontend data as untrusted.

---

# 15. PERFORMANCE AND SCALABILITY REQUIREMENTS

The application is designed primarily for a small private group, but it must support configurable participant counts without hardcoded assumptions.

## 15.1 3D Performance

- Optimize GLB/GLTF models.
- Compress textures.
- Avoid unnecessary draw calls.
- Use instancing where appropriate.
- Lazy-load nonessential assets.
- Avoid continuously rerendering static scene elements.
- Use appropriate shadow quality.
- Provide a reduced-quality mobile rendering mode.
- Provide a graceful fallback if WebGL is unavailable.

## 15.2 Network Performance

- Avoid excessive polling.
- Poll at reasonable intervals.
- Stop polling when inactive.
- Fetch only the data required by the current screen.
- Never repeatedly fetch large 3D assets.
- Cache public static assets.

## 15.3 Database Performance

- Add appropriate indexes.
- Avoid unnecessary joins.
- Use connection pooling where appropriate.
- Use transactions for critical operations.

## 15.4 Accessibility

Implement:
- Keyboard-accessible controls.
- Proper labels.
- Sufficient color contrast.
- Screen-reader-friendly form controls.
- Reduced-motion support.
- Readable message content.
- Touch-friendly interaction targets.

---

# 16. MULTI-PHASE DEVELOPMENT ROADMAP

Development must follow the phases below.

Do not implement everything simultaneously.

Each phase must be independently testable and must pass its acceptance criteria before requesting approval.

## PHASE 0 – Requirements Consolidation and Technical Specification

**Objective:** Convert this master prompt into a concrete implementation specification.

Tasks:
1. Inspect the repository.
2. Identify the existing technology stack.
3. Identify existing dependencies and configurations.
4. Understand existing functionality.
5. Document the final architecture.
6. Define application states.
7. Define database relationships.
8. Define API contracts.
9. Define the component hierarchy.
10. Define the testing strategy.
11. Identify risks and technical dependencies.

Expected files:
- MASTER_IMPLEMENTATION_PLAN.md
- ARCHITECTURE.md
- DATABASE_DESIGN.md
- API_SPECIFICATION.md
- TESTING_STRATEGY.md
- docs/PHASE_00_SPECIFICATION.md

Tests:
- Validate architecture against every confirmed requirement.
- Validate data relationships.
- Validate assignment constraints.
- Review security assumptions.

Acceptance:
- Complete architecture documented.
- No unresolved major architectural conflicts.
- Every major requirement mapped to an implementation module.

**Stop for user approval.**

## PHASE 1 – Project Foundation

**Objective:** Establish a maintainable application foundation.

Tasks:
1. Set up the frontend/backend structure.
2. Configure TypeScript.
3. Configure styling.
4. Configure environment variables.
5. Configure linting and formatting.
6. Configure the database connection.
7. Configure Prisma.
8. Establish error handling.
9. Create reusable application layouts.
10. Establish the initial visual foundation.

Expected:
- Working application startup.
- Database connectivity.
- Basic project structure.
- Reusable component foundation.

Tests:
- Application starts successfully.
- Database connection works.
- Type checking passes.
- Linting passes.

**Stop for approval.**

## PHASE 2 – Database and Backend Foundation

**Objective:** Implement persistent data structures and backend services.

Tasks:
1. Implement database schema.
2. Create migrations.
3. Add constraints and indexes.
4. Implement database access services.
5. Implement centralized validation.
6. Implement game-state management.
7. Implement transactional operations.
8. Add structured error handling.

Tests:
- Database migrations.
- CRUD operations.
- Unique-name constraint.
- Foreign-key integrity.
- Transaction rollback.
- Reset transaction integrity.

**Stop for approval.**

## PHASE 3 – Administrator Authentication and Configuration

**Objective:** Build secure administrator functionality.

Tasks:
1. Implement administrator login.
2. Implement password hashing.
3. Implement secure session handling.
4. Implement administrator authorization.
5. Implement participant-count configuration.
6. Implement reveal-time configuration.
7. Implement game progress information.
8. Implement administrator logout.

Tests:
- Valid administrator login.
- Invalid credentials.
- Unauthorized endpoint access.
- Participant-count validation.
- Reveal-time validation.
- Session expiration.

**Stop for approval.**

## PHASE 4 – Participant Registration and Secret Santa Engine

**Objective:** Implement the core registration and assignment workflow.

Tasks:
1. Implement name registration.
2. Implement case-insensitive uniqueness.
3. Implement participant-count tracking.
4. Automatically close registration at the configured count.
5. Implement random assignment generation.
6. Guarantee non-self assignments.
7. Guarantee one-to-one assignments.
8. Persist assignments atomically.
9. Implement private assignment retrieval.
10. Handle concurrent registration requests.

Tests:
- Duplicate names.
- Case variations.
- Registration before limit.
- Registration at limit.
- Registration after closure.
- Minimum valid participant count.
- Large configured participant count.
- No self-assignment.
- Every participant assigned once.
- Every recipient assigned once.
- Concurrent final registrations.
- Assignment generation retry and recovery.

**Stop for approval.**

## PHASE 5 – Christmas Message and Ornament Workflows

**Objective:** Complete the participant contribution workflow.

Tasks:
1. Implement guided writing prompts.
2. Implement message editor.
3. Implement alias entry.
4. Implement message preview.
5. Implement message persistence.
6. Implement message editing restrictions.
7. Create ornament catalogue.
8. Implement ornament selection.
9. Implement recipient association.
10. Implement contribution completion.
11. Implement public ornament metadata retrieval.

Tests:
- Message creation.
- Message editing.
- Alias validation.
- Ornament selection.
- Repeated ornament designs.
- Duplicate submission.
- Unauthorized contribution editing.
- Persistence after refresh.
- Recipient association correctness.

**Stop for approval.**

## PHASE 6 – Shared Christmas Tree Foundation

**Objective:** Build the actual shared Christmas environment.

Tasks:
1. Create the 3D scene.
2. Implement the Christmas tree.
3. Implement lighting.
4. Implement falling snow.
5. Implement ornament models.
6. Implement dynamic ornament placement.
7. Implement recipient labels.
8. Implement tree state retrieval.
9. Implement synchronization.
10. Add loading and fallback states.

Tests:
- Tree renders successfully.
- Ornaments appear correctly.
- Different browsers see the same ornaments.
- New contributions become visible.
- Refresh preserves tree state.
- Mobile rendering works.
- WebGL fallback works.

**Stop for approval.**

## PHASE 7 – Participant Experience Integration

**Objective:** Connect all participant workflows into one cohesive experience.

Tasks:
1. Implement welcome screen.
2. Integrate registration.
3. Integrate assignment reveal.
4. Integrate message writing.
5. Integrate ornament selection.
6. Integrate the shared tree.
7. Implement waiting state.
8. Implement reveal countdown.
9. Integrate all navigation and transitions.
10. Eliminate disconnected placeholder screens.

Tests:
- Complete participant journey.
- Multiple participants.
- Refresh during each stage.
- Network failure recovery.
- Duplicate-name handling.
- Incomplete contribution handling.

**Stop for approval.**

## PHASE 8 – Magical Christmas Reveal

**Objective:** Implement the complete reveal experience.

Tasks:
1. Implement server-side reveal authorization.
2. Implement reveal-time detection.
3. Highlight the participant's own ornament.
4. Implement ornament click interaction.
5. Implement opening animation.
6. Implement magical visual effects.
7. Display the Christmas letter.
8. Display the alias.
9. Block other ornaments.
10. Support repeated access to the participant's own revealed note.

Tests:
- Reveal before configured time.
- Reveal at configured time.
- Reveal after configured time.
- Browser clock manipulation.
- Direct API access.
- Unauthorized ornament access.
- Valid recipient access.
- Refresh after reveal.
- Different participants opening different ornaments.

**Stop for approval.**

## PHASE 9 – Game Reset and Recovery

**Objective:** Complete administrator reset and recovery functionality.

Tasks:
1. Implement reset confirmation.
2. Implement transactional reset.
3. Clear game-specific participant data.
4. Clear assignments.
5. Clear contributions and private messages.
6. Reset game state.
7. Allow fresh configuration.
8. Handle failures safely.

Tests:
- Successful reset.
- Unauthorized reset.
- Cancelled reset.
- Reset during registration.
- Reset after assignment.
- Reset after contributions.
- Reset after reveal.
- Database consistency after failure.

**Stop for approval.**

## PHASE 10 – Security and Edge-Case Hardening

**Objective:** Audit and harden the complete application.

Tasks:
1. Audit API authorization.
2. Audit assignment privacy.
3. Audit message privacy.
4. Audit administrator authentication.
5. Audit input validation.
6. Add rate limiting.
7. Review CSRF/XSS protections.
8. Review error responses.
9. Review data exposure.
10. Fix all discovered security issues.

Tests:
- Unauthorized access.
- Direct API requests.
- Duplicate requests.
- Malicious input.
- Brute-force login attempts.
- Cross-participant access attempts.
- Message leakage.
- Administrator privilege escalation attempts.

**Stop for approval.**

## PHASE 11 – Comprehensive Quality Assurance

**Objective:** Validate all application functionality.

Tasks:
1. Execute unit tests.
2. Execute integration tests.
3. Execute API tests.
4. Execute end-to-end tests.
5. Execute database tests.
6. Execute concurrency tests.
7. Test supported browsers.
8. Test mobile layouts.
9. Test reduced-motion mode.
10. Fix all critical and high-priority defects.

**Stop for approval.**

## PHASE 12 – Performance and Responsive Optimization

**Objective:** Ensure a smooth experience across devices.

Tasks:
1. Optimize 3D models.
2. Optimize textures.
3. Reduce unnecessary rendering.
4. Optimize asset loading.
5. Optimize network requests.
6. Optimize database queries.
7. Test mobile performance.
8. Implement appropriate visual fallbacks.
9. Review accessibility.
10. Validate performance budgets.

Suggested targets:
- Core initial interface should render promptly on a typical broadband connection.
- Avoid loading all 3D assets before they are needed.
- Maintain approximately 30 FPS or better on supported mid-range mobile hardware where practical.
- Aim for 60 FPS on capable desktop hardware.
- Ensure ordinary forms and interactions remain responsive even when the 3D scene is degraded.

**Stop for approval.**

## PHASE 13 – Deployment and Production Configuration

**Objective:** Prepare the application for actual use.

Tasks:
1. Configure production environment.
2. Configure managed PostgreSQL.
3. Configure secrets.
4. Configure deployment.
5. Configure database migrations.
6. Configure production logging.
7. Configure HTTPS.
8. Configure backups and recovery.
9. Verify public and administrator routes.
10. Document deployment.

**Stop for approval.**

## PHASE 14 – Final End-to-End Validation and Delivery

**Objective:** Verify that the complete product works as intended.

Tasks:
1. Create a fresh game.
2. Configure a participant count.
3. Register all participants.
4. Verify assignments.
5. Complete every contribution.
6. Verify shared tree synchronization.
7. Verify pre-reveal privacy.
8. Wait for or configure a controlled reveal test.
9. Verify individual ornament access.
10. Verify message presentation.
11. Verify game reset.
12. Perform final production readiness review.

Deliver:
- Complete working application.
- Complete documentation.
- Test report.
- Deployment instructions.
- Known limitations.
- Final acceptance checklist.

**Stop for final approval.**

---

# 17. PHASE-BY-PHASE DELIVERABLES AND ACCEPTANCE CRITERIA

Every phase must have its own dedicated document:

```text
docs/
  PHASE_00_SPECIFICATION.md
  PHASE_01_FOUNDATION.md
  PHASE_02_DATABASE_BACKEND.md
  PHASE_03_ADMIN_AUTH.md
  PHASE_04_REGISTRATION_ASSIGNMENTS.md
  PHASE_05_MESSAGES_ORNAMENTS.md
  PHASE_06_CHRISTMAS_TREE.md
  PHASE_07_PARTICIPANT_INTEGRATION.md
  PHASE_08_REVEAL.md
  PHASE_09_RESET_RECOVERY.md
  PHASE_10_SECURITY.md
  PHASE_11_TESTING.md
  PHASE_12_PERFORMANCE.md
  PHASE_13_DEPLOYMENT.md
  PHASE_14_FINAL_VALIDATION.md
```

Each document must include:

1. Phase objective.
2. Requirements.
3. Technical approach.
4. Dependencies.
5. Implementation details.
6. Created files.
7. Modified files.
8. Database changes.
9. API changes.
10. Test cases.
11. Exact test commands.
12. Test results.
13. Known issues.
14. Known limitations.
15. Acceptance criteria.
16. Completion status.

Use these statuses:

- Pending
- In Progress
- Implemented – Awaiting Approval
- Completed – Approved

Never mark a phase Completed – Approved without explicit user approval.

---

# 18. DEVELOPMENT GOVERNANCE AND APPROVAL WORKFLOW

This section is mandatory and must be followed strictly.

## 18.1 Inspect Before Modifying

Before changing anything:

- Inspect the existing repository.
- Understand its architecture.
- Understand existing dependencies.
- Identify existing application behavior.
- Identify reusable components.
- Identify potential conflicts.
- Preserve existing functionality.

Never overwrite existing working code without understanding its purpose.

Do not perform unnecessary rewrites.

## 18.2 One Phase at a Time

You must work on exactly one logical phase at a time.

Do not:
- Jump to later phases.
- Implement unrelated features prematurely.
- Combine multiple phases to save time.
- Mark incomplete work as completed.
- Skip testing.
- Replace working functionality with placeholders.

Complete the current phase and present its results before proceeding.

## 18.3 Mandatory Approval Gate

After completing each phase, provide:

### A. Implementation summary
Explain exactly what was implemented.

### B. Technical decisions
Explain significant architectural and engineering decisions.

### C. File changes
List every created and modified file.

### D. Testing instructions
Provide exact commands and steps to verify functionality.

### E. Test results
Report tests actually executed.

Never claim a test passed if it was not executed.

### F. Known issues
List incomplete work, defects, limitations, or technical debt.

### G. Documentation
Update the appropriate phase document and DEVELOPMENT_PROGRESS.md.

### H. Approval request
Explicitly request approval before beginning the next phase.

Then STOP.

## 18.4 Modification Requests

If the user requests modifications:

1. Stay within the current phase.
2. Understand the requested change.
3. Implement it.
4. Retest affected functionality.
5. Update documentation.
6. Present the revised results.
7. Request approval again.

Do not move forward until approval is explicitly provided.

## 18.5 Approval Interpretation

Only explicit approval counts.

Examples:
- "Approved."
- "Looks good, proceed."
- "Go ahead with the next phase."

Silence, unrelated questions, or ambiguous feedback must not be interpreted as approval.

---

# 19. TESTING AND QUALITY ASSURANCE

Testing is mandatory throughout development.

## 19.1 Unit Tests

Test:
- Name normalization.
- Duplicate-name detection.
- Participant-count validation.
- Assignment algorithm.
- Non-self assignment.
- One-to-one assignment.
- Reveal-time evaluation.
- Authorization rules.
- Reset logic.

## 19.2 Integration Tests

Test:
- Registration with PostgreSQL.
- Assignment generation with PostgreSQL.
- Message persistence.
- Ornament persistence.
- Administrator configuration.
- Reset transactions.
- Reveal authorization.

## 19.3 API Tests

Test:
- Valid requests.
- Invalid requests.
- Missing fields.
- Unauthorized requests.
- Duplicate submissions.
- Malicious input.
- Access to other participants' data.

## 19.4 End-to-End Tests

Use Playwright or an equivalent browser automation framework.

Test complete workflows:

1. Administrator configures a game.
2. Five participants register.
3. Sixth registration is rejected.
4. Assignments are generated.
5. Each participant sees their own Christmas child.
6. Each participant writes a message.
7. Each participant selects an ornament.
8. Every browser sees the same tree.
9. Messages remain hidden before reveal.
10. Each participant opens only their own ornament after reveal.
11. Administrator resets the game.
12. A new game can be configured.

The participant count in these tests should be configurable so that different group sizes can also be tested.

## 19.5 Concurrency Tests

Test:
- Two people registering simultaneously.
- Multiple registrations near the participant limit.
- Simultaneous assignment-triggering requests.
- Duplicate contribution submission.
- Multiple simultaneous tree refreshes.
- Concurrent administrator reset requests.

## 19.6 Regression Testing

Every modification must be tested against previously working functionality.

Do not introduce regressions while adding new features.

---

# 20. ERROR HANDLING AND RECOVERY

Handle all expected failure scenarios.

Examples:

### Registration
- Duplicate name.
- Registration closed.
- Invalid name.
- Participant limit reached.
- Database failure.

### Assignment
- Assignment generation failure.
- Concurrent generation attempts.
- Incomplete assignment set.
- Transaction rollback.

### Message
- Empty message.
- Invalid alias.
- Message save failure.
- Unauthorized editing.

### Ornament
- Invalid ornament selection.
- Missing ornament asset.
- Duplicate submission.
- Failed persistence.

### Reveal
- Reveal time not reached.
- Unauthorized participant.
- Invalid ornament.
- Missing contribution.
- Network failure.

### Administration
- Incorrect password.
- Expired administrator session.
- Invalid configuration.
- Failed reset.

Error messages should be understandable to ordinary users.

Never expose database queries, stack traces, secrets, or sensitive internal details to participants.

The application should recover gracefully after refresh or temporary network interruption.

---

# 21. DEPLOYMENT AND PRODUCTION READINESS

Prepare a complete deployment process.

Include:

- Production build configuration.
- Database provisioning.
- Database migration instructions.
- Environment variable documentation.
- Administrator credential setup.
- HTTPS configuration.
- Asset hosting configuration.
- Production logging.
- Backup strategy.
- Recovery instructions.

Create a complete `.env.example` without actual secrets.

Do not commit real credentials.

The application must work after deployment without relying on local development services.

Test the production build before delivery.

Document how to create the initial administrator account securely.

---

# 22. DOCUMENTATION REQUIREMENTS

Maintain the following mandatory files in the project root:

### MASTER_IMPLEMENTATION_PLAN.md
Complete development roadmap, dependencies, milestones, and phase statuses.

### ARCHITECTURE.md
System architecture, modules, technology decisions, and interactions.

### DATABASE_DESIGN.md
Entities, relationships, constraints, indexes, and migration strategy.

### API_SPECIFICATION.md
All endpoints, requests, responses, validation, and authorization.

### DEVELOPMENT_PROGRESS.md
Current phase, completed work, pending work, blockers, and approvals.

### TESTING_STRATEGY.md
Testing architecture, test categories, execution commands, and expected results.

### DEPLOYMENT_GUIDE.md
Production setup, environment variables, migrations, deployment, backups, and recovery.

Additionally, maintain the dedicated phase documents described in Section 17.

Documentation must reflect the actual implementation, not an idealized version of the application.

---

# 23. FINAL DELIVERY CHECKLIST

Before final delivery, verify all of the following.

## Product functionality

- [ ] Administrator can configure participant count.
- [ ] Administrator can configure reveal time.
- [ ] Participants can register using names.
- [ ] Duplicate names are rejected.
- [ ] Registration closes at the configured limit.
- [ ] Assignments are generated automatically.
- [ ] Assignments are random.
- [ ] No self-assignment occurs.
- [ ] Every participant receives exactly one Christmas child.
- [ ] Participants can write personalized messages.
- [ ] Guided writing prompts work.
- [ ] Participants can enter aliases.
- [ ] Participants can independently choose ornaments.
- [ ] Ornament selections persist.
- [ ] Recipient names appear on ornaments.
- [ ] All participants see the same Christmas tree.
- [ ] Ornaments appear as participants complete activities.
- [ ] Messages remain hidden before reveal.
- [ ] Reveal is automatically enabled at the configured time.
- [ ] Participants can open only their own ornaments.
- [ ] Ornament opening animation works.
- [ ] Christmas letters display correctly.
- [ ] Administrator can reset the game.

## Security

- [ ] Administrator authentication works.
- [ ] Unauthorized administration is blocked.
- [ ] Assignment privacy is enforced.
- [ ] Message privacy is enforced.
- [ ] Reveal restrictions are enforced server-side.
- [ ] Direct API access cannot bypass authorization.
- [ ] Secrets are not hardcoded.
- [ ] Participant name-only identity limitations are documented.

## User experience

- [ ] 3D Christmas tree renders.
- [ ] Ornaments look visually realistic.
- [ ] Snow and lighting effects work.
- [ ] Animations are smooth.
- [ ] Mobile interactions work.
- [ ] Tablet layouts work.
- [ ] Desktop layouts work.
- [ ] Loading states work.
- [ ] Error states work.
- [ ] Reduced-motion support works.
- [ ] No non-functional decorative buttons remain.

## Engineering

- [ ] Database migrations work.
- [ ] Backend and frontend are integrated.
- [ ] Data persists after refresh.
- [ ] Tests have been executed.
- [ ] No critical defects remain.
- [ ] Production build succeeds.
- [ ] Deployment documentation is complete.
- [ ] All implementation documents are updated.

---

# 24. DEFINITION OF DONE

The project is complete only when all of the following conditions are satisfied:

1. The complete participant journey works from registration to Christmas reveal.
2. The administrator can configure and reset games.
3. Participant count is genuinely dynamic.
4. Secret Santa assignments satisfy every business constraint.
5. Messages and assignments are protected by backend authorization.
6. The shared Christmas tree synchronizes across participants.
7. Ornament selection and presentation work correctly.
8. The reveal experience works at the configured time.
9. Participants cannot access other participants' messages.
10. The application is fully responsive.
11. The application has been tested end to end.
12. Critical and high-priority defects have been resolved.
13. The application builds and deploys successfully.
14. All required documentation exists and is accurate.
15. The user has approved all implementation phases.

A visually attractive frontend alone does not constitute completion.

A functioning backend with a generic or unfinished frontend does not constitute completion.

A collection of disconnected features does not constitute completion.

The final result must be a cohesive, integrated, fully functional Christmas experience.

---

# FINAL INSTRUCTIONS TO THE CODING AGENT

Treat this document as the authoritative product and engineering specification.

Your priorities, in order, are:

1. Correctness of business logic.
2. Privacy and security.
3. Reliability and data consistency.
4. Exceptional Christmas experience.
5. Maintainable architecture.
6. Performance and responsiveness.
7. Production readiness.

Do not sacrifice functional correctness for visual appearance.

Do not sacrifice the Christmas experience for generic application architecture.

Do not introduce unnecessary complexity.

Do not fabricate test results.

Do not leave placeholder functionality.

Do not skip documentation.

Do not move to the next development phase without explicit user approval.

**YOUR FIRST ACTION:**

Inspect the existing repository and understand its current structure, dependencies, configurations, and functionality.

Then begin PHASE 0 only.

Do not write application implementation code during Phase 0.

Produce the technical specification, architecture, database design, API specification, testing strategy, and implementation roadmap.

Present your findings, explain your decisions, list the created documentation files, and request approval.

**STOP AFTER PHASE 0. WAIT FOR EXPLICIT APPROVAL BEFORE IMPLEMENTING PHASE 1.**

The objective is not to produce another generic Secret Santa website.

The objective is to create a magical, shared Christmas Wonderland that five, ten, or any administrator-configured number of people can genuinely experience together.