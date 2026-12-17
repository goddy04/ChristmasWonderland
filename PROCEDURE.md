# PROCEDURE.md
# DEVELOPMENT PROCEDURE – CHRISTMAS WONDERLAND

**Document Type:** Mandatory Development Workflow  
**Project:** Christmas Wonderland  
**Applies To:** Every phase, feature, module, and significant modification  
**Approval Authority:** Project Owner  
**Development Methodology:** Incremental Feature Development with Mandatory Testing and Approval Gates

---

# 1. PURPOSE

This document defines the mandatory procedure that the coding agent must follow throughout the development of Christmas Wonderland.

The objective is to ensure that:

- Every feature is implemented completely.
- Every feature is tested by the coding agent.
- The project owner can independently test every implemented feature.
- No unverified functionality is carried into subsequent development.
- Existing functionality is not broken by new changes.
- Development progresses incrementally.
- The project owner retains control over development decisions.

**The coding agent must follow this procedure in addition to MASTER BUILD PROMPT.md.**

If there is any conflict between the documents:
- MASTER BUILD PROMPT defines what must be built.
- PROCEDURE.md defines how it must be built, tested, demonstrated, and approved.

Neither document overrides the other.

---

# 2. FUNDAMENTAL DEVELOPMENT RULE

Development must follow this sequence:

1. Select the next feature from the approved implementation plan.
2. Understand its requirements and dependencies.
3. Implement only that feature.
4. Execute the relevant automated tests.
5. Verify the feature manually as a developer.
6. Verify that existing functionality still works.
7. Prepare user testing instructions.
8. Run the application and make it accessible for testing.
9. Present the implementation to the project owner.
10. Wait for the project owner's approval.
11. Only then begin the next feature.

The workflow is:

```text
       FEATURE SELECTION
              |
              v
       REQUIREMENT REVIEW
              |
              v
        IMPLEMENTATION
              |
              v
       DEVELOPER TESTING
              |
              v
      REGRESSION TESTING
              |
              v
       PREPARE USER TEST
              |
              v
      PRESENT TO OWNER
              |
              v
       OWNER TESTING
              |
              v
        OWNER APPROVAL?
          /       \
        NO         YES
        |           |
        v           v
   FIX ISSUES   MARK FEATURE
   AND RETEST   APPROVED
        |           |
        +----       v
             NEXT FEATURE
```

This workflow is mandatory for every feature.

---

# 3. DEVELOPMENT GRANULARITY

## 3.1 Feature-Level Development

Do not treat an entire phase as one implementation task if it contains multiple independently testable features.

Break every phase into smaller logical features.

For example:

**Phase 4 – Participant Registration and Secret Santa Engine**

Can be divided into:

| Feature ID | Feature |
|---|---|
| F4.1 | Participant name registration |
| F4.2 | Duplicate-name validation |
| F4.3 | Configurable participant limit enforcement |
| F4.4 | Automatic registration closure |
| F4.5 | Random assignment generation |
| F4.6 | Non-self assignment validation |
| F4.7 | Private assignment retrieval |
| F4.8 | Assignment persistence and concurrency handling |

Each feature must independently go through the complete development and approval procedure.

Do not implement all eight features and request approval only once.

## 3.2 Appropriate Feature Size

A feature should be:
- Small enough to implement and test independently.
- Large enough to deliver meaningful working functionality.
- Clearly defined.
- Verifiable through actual application behavior.

Avoid splitting a feature into meaningless microtasks.

Also avoid combining unrelated features into a single approval request.

## 3.3 Feature Dependencies

A feature cannot begin until its required dependencies have been approved.

For example:

- Assignment generation depends on registration.
- Message writing depends on assignment retrieval.
- Ornament selection depends on message creation.
- Tree contribution rendering depends on ornament persistence.
- Reveal functionality depends on assignments, contributions, and reveal authorization.

Maintain these dependencies in MASTER_IMPLEMENTATION_PLAN.md.

---

# 4. MANDATORY PROCEDURE FOR EVERY FEATURE

Every feature must follow the steps below.

## STEP 1 – Feature Preparation

Before implementation, the agent must:

1. Identify the feature ID.
2. Read the corresponding requirements.
3. Identify its dependencies.
4. Understand the existing implementation.
5. Identify the frontend changes required.
6. Identify the backend changes required.
7. Identify database changes if applicable.
8. Define the expected behavior.
9. Define measurable acceptance criteria.
10. Prepare test scenarios.

Before writing code, provide a brief feature implementation plan.

The plan must include:

- Feature objective.
- Expected behavior.
- Implementation scope.
- Files/modules likely to change.
- API or database changes.
- Dependencies.
- Test scenarios.

Do not ask the project owner for approval of ordinary technical implementation details.

Once the plan is clear, implement the feature within the current approved phase.

## STEP 2 – Implementation

Implement the complete feature.

The implementation must include all necessary layers.

For example, when implementing participant registration:

- Frontend registration interface.
- Backend registration endpoint.
- Name validation.
- Duplicate-name checking.
- Database persistence.
- Appropriate success and failure responses.
- Loading and error states.

Do not implement only the frontend.

Do not use hardcoded data to imitate successful backend behavior.

Do not use mock responses as a replacement for actual functionality.

A feature is considered implemented only when all relevant layers work together.

## STEP 3 – Developer Automated Testing

Before presenting the feature to the project owner, the agent must execute relevant automated tests.

Depending on the feature, these may include:

- Unit tests.
- Integration tests.
- API tests.
- Database tests.
- Frontend component tests.
- Browser automation tests.
- End-to-end tests.

Every test must be executed against the actual implementation.

The agent must record:

| Test ID | Test scenario | Expected result | Actual result | Status |
|---|---|---|---|---|
| TC-001 | Valid registration | Participant registered | Actual observation | Pass/Fail |
| TC-002 | Duplicate registration | Duplicate rejected | Actual observation | Pass/Fail |
| TC-003 | Invalid input | Validation error displayed | Actual observation | Pass/Fail |

Never fabricate test results.

If a test cannot be executed, explicitly explain why.

## STEP 4 – Developer Manual Verification

Automated tests alone are insufficient.

The coding agent must manually verify the feature through the actual application.

For UI-related features:

- Open the application.
- Navigate to the feature.
- Perform the intended interaction.
- Verify the visible result.
- Verify backend persistence.
- Verify the application after refresh.
- Verify error scenarios.
- Verify browser console errors.

For backend-related features:

- Execute actual API requests.
- Verify response codes.
- Verify response content.
- Inspect database changes.
- Verify invalid requests.
- Verify authorization.

The agent must confirm that the feature works as a real user would experience it.

## STEP 5 – Regression Testing

Every feature modification can affect previously implemented functionality.

Therefore, before requesting approval:

1. Identify existing features that could be affected.
2. Execute their relevant regression tests.
3. Verify that existing workflows remain functional.
4. Check for unexpected database changes.
5. Check for frontend console errors.
6. Check for backend errors.

Do not assume that previous features remain functional simply because the new feature works.

## STEP 6 – Prepare Project Owner Testing

Once developer testing passes, prepare a dedicated user testing guide.

This is mandatory.

The guide must contain the following sections.

### A. What has been implemented?

Explain the feature in simple language.

Avoid unnecessary technical terminology.

### B. Where can I access it?

Provide:
- Application URL.
- Required route.
- Any relevant setup instructions.
- Whether the application is running locally or remotely.

### C. Prerequisites

Explain anything the project owner must prepare.

Examples:
- Administrator credentials.
- Number of test participants.
- A specific game state.
- Browser requirements.
- Test accounts or browser sessions.

Never expose real production secrets in the testing guide.

### D. Exact testing steps

Provide numbered instructions.

Each step must clearly specify:

1. Where to navigate.
2. What to click.
3. What information to enter.
4. What action to perform.
5. What result should appear.

### E. Expected results

Describe exactly what the project owner should observe.

### F. Negative test scenarios

Include cases that should fail intentionally.

For example:
- Duplicate participant name.
- Invalid input.
- Unauthorized action.
- Registration after closure.

### G. Known limitations

Clearly identify anything that is not yet implemented.

Never present incomplete functionality as completed.

## STEP 7 – Make the Application Available for Testing

Before requesting user testing, ensure the application is actually accessible.

If running locally:

- Start the necessary frontend service.
- Start the backend if separate.
- Start required supporting services.
- Verify the database connection.
- Verify that the application URL works.
- Keep the necessary processes running while the user tests.

Provide the exact URL.

If remote testing is required, use an appropriate secure development deployment.

Do not claim the application is running if it is not.

If the environment cannot remain available, explain the limitation and provide reproducible local startup instructions.

Do not expose administrator passwords, API secrets, or database credentials.

## STEP 8 – Present the Feature for Approval

After completing all previous steps, present a structured implementation report.

Use the following format:

---

### FEATURE IMPLEMENTATION REPORT

**Feature ID:** F4.1

**Feature Name:** Participant Name Registration

**Status:** Implemented – Awaiting Approval

**1. Implementation Summary**

Explain what was implemented.

**2. Technical Implementation**

Summarize frontend, backend, database, and API changes.

**3. Files Created**

List newly created files.

**4. Files Modified**

List modified files.

**5. Automated Testing**

| Test | Result |
|---|---|
| Valid registration | Pass |
| Duplicate registration | Pass |
| Invalid input | Pass |
| Database persistence | Pass |

Include the actual test commands and execution results.

**6. Manual Verification**

Explain what was manually tested.

**7. Regression Testing**

List existing features tested and their results.

**8. Application Access**

Provide the running application URL and any required test setup.

**9. Project Owner Testing Instructions**

Provide complete, numbered testing steps.

**10. Known Issues**

List all known issues or limitations.

**11. Documentation Updates**

List updated documentation files.

**12. Approval Request**

Ask the project owner to test the feature and explicitly approve or request changes.

---

## STEP 9 – Wait for Project Owner Approval

After presenting the report:

**STOP ALL DEVELOPMENT ACTIVITIES RELATED TO THE NEXT FEATURE.**

Do not start the next feature.

Do not assume approval.

Wait for the project owner's response.

The following statuses must be used:

- Pending
- In Progress
- Implemented – Awaiting Developer Testing
- Implemented – Awaiting Owner Testing
- Changes Requested
- Retesting
- Completed – Approved
- Blocked

A feature must only become Completed – Approved after explicit user approval.

---

# 5. PROJECT OWNER TESTING AND FEEDBACK PROCEDURE

The project owner will test the application using the instructions provided.

The owner may respond with:

### A. Approved

The feature is accepted.

The agent must:

1. Mark the feature Completed – Approved.
2. Record the approval in DEVELOPMENT_PROGRESS.md.
3. Update the phase document.
4. Identify the next eligible feature.
5. Begin its preparation.

### B. Changes Requested

The feature does not behave as expected.

The agent must:

1. Understand the reported issue.
2. Reproduce it.
3. Identify the root cause.
4. Implement the necessary correction.
5. Execute relevant automated tests.
6. Execute regression tests.
7. Update documentation.
8. Provide revised testing instructions.
9. Request approval again.

Do not begin the next feature.

### C. Bug Reported

Treat it as a defect even if it was not covered by the original test scenarios.

The agent must:
- Reproduce the defect.
- Identify its cause.
- Fix it.
- Verify the fix.
- Check for regressions.
- Request approval again.

### D. Additional Feature Requested

If the owner requests a new feature:

1. Determine whether it belongs to the current feature.
2. If it is an enhancement to the current feature, implement it within the current approval gate.
3. If it is a separate feature, document it in the implementation plan.
4. Determine its dependencies.
5. Do not silently expand the current scope.

### E. Ambiguous Feedback

If the owner gives unclear feedback, ask one concise clarification question.

Never interpret an unclear response as approval.

---

# 6. PHASE COMPLETION PROCEDURE

A phase consists of multiple features.

A phase cannot be marked complete merely because its features have been implemented.

The following conditions must be satisfied:

1. Every feature in the phase has been implemented.
2. Every feature has passed developer testing.
3. Every feature has passed the applicable regression tests.
4. Every feature has received project owner approval.
5. Phase-level integration tests have passed.
6. The phase documentation is complete.
7. No unresolved critical defects remain.

After these conditions are met, provide a phase completion report.

The report must include:

- Phase objective.
- Features implemented.
- Features approved.
- Files created and modified.
- Automated test results.
- Integration test results.
- User testing results.
- Known limitations.
- Updated documentation.
- Overall phase status.

Then request phase-level approval.

Even if all features have been approved individually, do not automatically proceed to the next phase without phase-level approval.

---

# 7. TESTING STANDARDS

## 7.1 Every Feature Must Have Test Cases

No feature may be implemented without defining how it will be tested.

Each feature should have:

- Positive test cases.
- Negative test cases.
- Boundary test cases.
- Persistence test cases where applicable.
- Authorization test cases where applicable.
- Regression test cases.

Not every category applies to every feature, but the agent must evaluate each one.

## 7.2 Test Case Naming

Use consistent test identifiers.

Recommended format:

```text
TC-[PHASE]-[FEATURE]-[NUMBER]
```

Example:

```text
TC-04-01-001
TC-04-01-002
TC-04-01-003
```

## 7.3 Test Case Documentation

Maintain a central testing record.

Recommended file:

```text
docs/
  test-cases/
    PHASE_00_TEST_CASES.md
    PHASE_01_TEST_CASES.md
    PHASE_02_TEST_CASES.md
    ...
```

Every test case must contain:

- Test ID.
- Feature ID.
- Test objective.
- Prerequisites.
- Test steps.
- Expected result.
- Actual result.
- Execution status.
- Execution date.

## 7.4 Testing Environments

Clearly distinguish:

**Development testing**
- Developer's automated tests.
- Developer's manual verification.

**Project owner testing**
- Actual application usage.
- Real browser interactions.
- Verification of expected behavior.

**Production validation**
- Actual deployed environment.
- Production database.
- Real deployment configuration.

Do not confuse successful development tests with production readiness.

---

# 8. TEST DATA MANAGEMENT

Testing must not compromise the actual game.

Use a separate development/test environment wherever possible.

Requirements:

1. Create clearly identified test participants.
2. Avoid using real participant information unnecessarily.
3. Do not use production data for destructive tests.
4. Use controlled reveal timestamps for reveal testing.
5. Ensure test messages are distinguishable from real messages.
6. Reset test data safely.
7. Document any destructive test operations.

When testing the reveal functionality, use a dedicated test game or an appropriately isolated environment.

Never reset a real game without explicit authorization.

---

# 9. REGRESSION AND CROSS-FEATURE VALIDATION

Maintain a regression test suite containing previously approved functionality.

Whenever a new feature modifies an existing module, rerun the relevant tests.

Examples:

| New feature | Existing functionality to recheck |
|---|---|
| Duplicate-name validation | Registration |
| Registration closure | Participant registration |
| Assignment generation | Registration and participant count |
| Message editor | Assignment retrieval |
| Ornament selection | Message persistence |
| Tree synchronization | Ornament persistence |
| Reveal functionality | Assignment and message privacy |
| Game reset | All game-related modules |

The goal is to ensure that every newly added feature works without breaking previously approved functionality.

---

# 10. FAILURE HANDLING

A feature must not be presented for owner approval if a critical developer test fails.

If a test fails:

1. Record the failure.
2. Investigate the root cause.
3. Fix the issue.
4. Rerun the failed test.
5. Rerun related tests.
6. Rerun regression tests.
7. Document the final result.

If the issue cannot be resolved:

- Mark the feature Blocked.
- Explain the reason.
- Identify the dependency or external issue.
- Provide the available evidence.
- Ask for guidance where necessary.

Never hide failed tests.

Never change a test's expected result simply to make the implementation pass.

---

# 11. DOCUMENTATION AND PROGRESS TRACKING

Maintain the following project structure:

```text
project-root/
│
├── MASTER_IMPLEMENTATION_PLAN.md
├── ARCHITECTURE.md
├── DATABASE_DESIGN.md
├── API_SPECIFICATION.md
├── DEVELOPMENT_PROGRESS.md
├── TESTING_STRATEGY.md
├── DEPLOYMENT_GUIDE.md
├── PROCEDURE.md
│
└── docs/
    │
    ├── phases/
    │   ├── PHASE_00_SPECIFICATION.md
    │   ├── PHASE_01_FOUNDATION.md
    │   └── ...
    │
    └── test-cases/
        ├── PHASE_00_TEST_CASES.md
        ├── PHASE_01_TEST_CASES.md
        └── ...
```

## DEVELOPMENT_PROGRESS.md

Maintain a detailed progress table.

Example:

| Phase | Feature | Status | Developer Tests | Owner Approval |
|---|---|---|---|---|
| Phase 0 | Technical specification | Completed – Approved | Pass | Approved |
| Phase 1 | Project foundation | Completed – Approved | Pass | Approved |
| Phase 2 | Database connection | Completed – Approved | Pass | Approved |
| Phase 4 | Name registration | Implemented – Awaiting Owner Testing | Pass | Pending |
| Phase 4 | Duplicate validation | Pending | Not run | Pending |

Update this document after every meaningful development event.

Do not mark a feature approved without explicit confirmation.

---

# 12. STRICT DEVELOPMENT RESTRICTIONS

The following actions are prohibited:

1. Implementing the next feature before approval of the current feature.
2. Implementing the next phase before phase approval.
3. Presenting untested functionality for approval.
4. Claiming automated tests passed without executing them.
5. Claiming a feature works when only its frontend exists.
6. Using mock backend responses as production functionality.
7. Skipping regression tests.
8. Ignoring user-reported defects.
9. Making unrequested architectural changes.
10. Resetting real game data without permission.
11. Marking features as approved without explicit approval.
12. Implementing multiple unrelated features in a single approval cycle.
13. Hiding known limitations.
14. Proceeding based on assumed approval.

These restrictions are mandatory.

---

# 13. DEFINITION OF FEATURE COMPLETION

A feature is considered complete only when:

- [ ] Requirements have been understood.
- [ ] Implementation is finished.
- [ ] Frontend works where applicable.
- [ ] Backend works where applicable.
- [ ] Database persistence works where applicable.
- [ ] Business rules are enforced.
- [ ] Automated tests have been executed.
- [ ] Manual developer verification has passed.
- [ ] Relevant regression tests have passed.
- [ ] No unresolved critical defects remain.
- [ ] Documentation is updated.
- [ ] User testing instructions are prepared.
- [ ] Application is accessible for testing.
- [ ] Project owner has tested the feature.
- [ ] Project owner has explicitly approved it.

Only then can the feature be marked:

**Completed – Approved**

---

# 14. MANDATORY FIRST ACTION

Before beginning implementation:

1. Read MASTER BUILD PROMPT.
2. Read PROCEDURE.md.
3. Inspect the repository.
4. Complete Phase 0.
5. Prepare all required technical documentation.
6. Test the specification for completeness.
7. Present the Phase 0 deliverables.
8. Request project owner approval.
9. STOP.

After approval of Phase 0, proceed with Phase 1.

Within Phase 1, implement only the first independently testable feature.

Test it thoroughly.

Present it to the project owner with exact testing instructions.

Wait for approval.

Continue using the same process for every subsequent feature.

---

# FINAL GOVERNING PRINCIPLE

**NO FEATURE WITHOUT TESTING.**

**NO FEATURE WITHOUT USER VERIFICATION.**

**NO NEXT FEATURE WITHOUT EXPLICIT APPROVAL.**

**NO NEXT PHASE WITHOUT EXPLICIT PHASE APPROVAL.**

The coding agent is responsible for implementation and developer testing.

The project owner is responsible for validating the actual experience and approving the result.

The coding agent must never take control of the approval process.

Build incrementally, verify continuously, document everything, and proceed only when the project owner is satisfied.