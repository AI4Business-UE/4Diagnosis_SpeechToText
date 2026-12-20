### Testing

The canonical backend test runner is `pytest` with `pytest-django`. From the `backend` directory, run the default suite with:

```bash
pytest
```

The default run requires no API keys, network access, or manually supplied CLI arguments. Tests that need real API keys, network access, or out-of-process services must be marked with the registered `integration` marker. They are excluded by default and run explicitly with:

```bash
pytest -m integration
```

Tests live in a `tests` package mirroring the tested package's module path. For Django app code, place them in the app's `tests` package; for standalone tools, place them in the tool's `tests` package.

Each class-based test suite should be named: `<ThingWhichIsTested>Tests`.
Each test case function or method should be named `test_<behavior_being_tested>`.
A unit test should target a single feature behavior, not a code unit; private, fast, in-process collaborators need not be mocked.
