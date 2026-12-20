### Separation of concerns

Business logic should be separated from React components
which should directly manage only the state of UI.
The logic should be placed in custom hooks if the logic
naturally falls into React lifecycle, or should be 
encapsulated in a **manager** class (kept under `app/src/lib/managers/`)
if it doesn't, eg. `AudioStreamManager.ts` interfaces browser 
AudioWorklet API. The manager can be integrated directly with the UI
via `useSyncExternalStore` hook and implementation of `GenericManager` interface.
If use case requires coordination of multiple managers, a **controller**
class (kept in `app/src/lib/controllers`) can be introduced 
which orchestrates their work. In this casethe managers 
should extend `EventTarget` interface 
and communicate in Subscriber-Publisher pattern.

### Testing

The canonical frontend test runner is Vitest via Bun. From the `app` directory, run the default unit suite with:

```bash
bun run test
```

The default run uses jsdom and requires no API keys, network access, or out-of-process services. Tests that need a real browser or external services must be kept out of the default suite; the extension's Playwright end-to-end suite is run separately with `bun run test:e2e` from the `extension` directory.

Tests live in a `tests` directory mirroring the tested module's path: `tests/<testedPackageName>/<testedArtifactName>.test.tsx` (or `.test.ts` for non-JSX modules). Each suite describes the tested artifact or feature, and each test case is named by the behavior it verifies. A unit test should target a single feature behavior, not a code unit; private, fast, in-process collaborators need not be mocked.
