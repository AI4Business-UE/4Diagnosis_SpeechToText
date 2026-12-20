#!/usr/bin/env bash
set -euo pipefail

repo_root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "Błąd: uruchom skrypt wewnątrz repozytorium Git." >&2
  exit 1
}

cd "$repo_root"

if [ ! -x ".githooks/pre-commit" ]; then
  echo "Błąd: brak wykonywalnego pliku .githooks/pre-commit." >&2
  exit 1
fi

git config --local core.hooksPath .githooks

echo "Zainstalowano hook pre-commit (core.hooksPath = .githooks)."
