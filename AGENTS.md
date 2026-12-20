## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/` (not version controlled). See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the five default canonical label names. See `docs/agents/triage-labels.md`.

### Domain docs

Domain docs use the single-context layout. See `docs/agents/domain.md`.

### General standards

The repository UI and user surfacing errors should be in **Polish** language.

### General testing standards

#### Unit tests

When writing unit tests the unit should be considered a single **feature behavior**, not a *code unit* (e.g. each class or function).
As for isolation, as long as collaborator of the system under test is private (not creates a shared surface across tests),
not slow or out-of-process, then the code can be used and does not have to be mocked.

### Backend coding standards

When working on backend code reference `docs/agents/backend/code_standards.md`.

### Frontend coding standards

When working on frontend code reference `docs/agents/frontend/code_standards.md`.