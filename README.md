# 4Diagnosis Speech Recorder

Aplikacja wspierająca lekarzy patomorfologów w nagrywaniu głosowych notatek i generowaniu strukturalnych opisów makroskopowych. Umożliwia zarządzanie pacjentami, badaniami i nagraniami audio z przeszukiwalną historią.

## Architektura

Projekt składa się z trzech głównych komponentów:

- **Frontend**: React SPA z nowoczesnym UI (TypeScript + Tailwind CSS)
- **Backend STT**: Django + Channels dla strumieniowej transkrypcji głosu
- **REST API**: Django Ninja dla interfejsu HTTP

### Wymagania wstępne

- **Node.js** (wersja 18+)
- **Bun** (runtime JavaScript)
- **Python** (wersja 3.8+)
- **pip** (menedżer pakietów Python)
- **Redis** (dla WebSocket)
- **ffmpeg** (dla przetwarzania audio)

### Instalacja i uruchomienie

#### 1. Klonowanie repozytorium

```bash
git clone <repository-url>
cd 4Diagnosis_SpeechRecorder
```

#### 2. Stworzenie pliku z kluczami środowiskowymi
Utwórz plik `.env` w katalogu `backend`. Host modelu (kto serwuje żądania do
modeli) wybierasz jawnie zmienną `LLM_HOST` — `openrouter` (domyślnie) albo
`openai`. Klucz API musi odpowiadać wybranemu Hostowi:

```bash
# OpenRouter (domyślny Host)
LLM_HOST='openrouter'
OPENROUTER_API_KEY='twoj_klucz_openrouter'
```

lub:

```bash
# OpenAI (bezpośrednio)
LLM_HOST='openai'
OPENAI_API_KEY='twoj_klucz_openai'
```

Na Hoście OpenAI działają wyłącznie modele z referencją `openai/*` (np.
`openai/gpt-transcribe`); pozostałe referencje wymagają Hosta OpenRouter.

#### 3. Frontend (React + Bun)

```bash
# Przejdź do katalogu frontendu
cd app

# Zainstaluj zależności
bun install

# Uruchom serwer deweloperski
bun dev
```

Frontend będzie dostępny na `http://localhost:3010`

#### Testy frontendu

Testy frontendu uruchamia się z katalogu `app/` (po zainstalowaniu zależności przez `bun install`) za pomocą `bun run test`:

```bash
cd app
bun run test
```

Domyślny zestaw testów nie wymaga kluczy API ani dostępu do sieci.

#### 4. Backend (Django)

```bash
# Przejdź do katalogu backendu
cd backend

# Utwórz virtual environment
python3 -m venv venv

# Aktywuj virtual environment (Linux)
source venv/bin/activate
# Albo na Windowsie .\venv\Scripts\Activate.ps1 

# Zainstaluj zależności
pip install -r requirements.txt

# Jeśli masz problemy z PyTorch (torch._C), przeinstaluj:
pip uninstall torch torchvision torchaudio
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu

# Uruchom kontener Qdrant (z głównego katalogu repozytorium)
docker-compose up qdrant -d

# Przeprowadź migrację bazy Qdranta (z src/)
python manage.py index_qdrant

# Przeprowadź migracje bazy danych
python src/manage.py migrate

# Uruchom serwer Django (ASGI dla WebSocket)
# Aktywuj virtual environment
source venv/bin/activate
# albo na Windowsie .\venv\Scripts\Activate.ps1 

# Opcja 1: Uruchom z katalogu src/
cd src && daphne -p 8000 stt.asgi:application

# Opcja 2: Uruchom z katalogu backend/ z PYTHONPATH
PYTHONPATH=src daphne -p 8000 stt.asgi:application
```

Backend będzie dostępny na `http://localhost:8000`

#### Testy backendu

Testy backendu uruchamia się z katalogu `backend/` (w aktywnym środowisku wirtualnym, po zainstalowaniu zależności z `requirements.txt`) za pomocą `pytest`:

```bash
cd backend
pytest
```

Domyślny zestaw testów nie wymaga kluczy API ani dostępu do sieci. Testy integracyjne oznaczone markerem `integration` uruchamia się jawnie:

```bash
pytest -m integration
```

#### Hook pre-commit

Repozytorium zawiera lokalny hook `pre-commit`, który przy każdym commicie uruchamia pełne zestawy testów jednostkowych: backendu (`pytest` z pominięciem testów `integration`), frontendu `app` oraz rozszerzenia `extension` (`bun run test`, bez testów e2e). Testy działają na bieżącym drzewie roboczym i trwają około 25 sekund; przy porażce commit jest przerywany.

Aby włączyć hook w danym klonie repozytorium (wymagane raz na klon):

```bash
./scripts/install-git-hooks.sh
```

Skrypt ustawia lokalne `core.hooksPath` na `.githooks`. Hook korzysta z `backend/venv/bin/python` (lub `pytest` z `PATH`) oraz z zainstalowanych zależności frontendowych (`bun install` w `app/` i `extension/`).

### ✅ Weryfikacja działania

Po uruchomieniu obu części sprawdź czy wszystko działa:

```bash
# Sprawdź frontend
curl -I http://localhost:3010

# Sprawdź backend (powinien odpowiadać)
curl http://localhost:8000
```

### 🔧 Konfiguracja

#### Frontend
Konfiguracja WebSocket i Audio znajduje się w:
- `app/src/config.ts`

Dodatkowa konfiguracja dotycząca resamplingu jest w:
- `app/src/audio-worklets/BaseProcessor.ts`

Aplikacja jest domyślnie skonfigurowana do używania portu 8000 dla backendu.
W przypadku wysyłania audio, frontend normalizuje sample rate do 16000 Hz.

#### Backend
Główne ustawienia w `backend/src/stt/settings.py`:
- Baza danych: SQLite (domyślnie)
- Debug mode: włączony dla developmentu

## 📁 Struktura projektu

```
4Diagnosis_SpeechRecorder/
├── app/                    # Frontend (React + Bun)
│   ├── src/
|   |   ├── audio-worklets # Worklety do grafu przetwarzania dźwięku
│   │   ├── components/    # Komponenty React
│   │   ├── pages/         # Strony aplikacji
│   │   ├── lib/           # Logika biznesowa
│   │   ├── contexts/      # React contexts
|   |   ├── utils/         # Funkcjonalności pomocnicze
|   |   ├── types/         # Typy TypeScript
|   |   └── hooks/         # Custom hooki Reacta
│   ├── package.json
│   └── tsconfig.json
├── backend/               # Backend (Django)
│   ├── src/
│   │   ├── app_stt/       # Główna aplikacja Django
│   │   ├── stt/           # Ustawienia projektu
│   │   └── utils/         # Narzędzia audio
│   ├── requirements.txt
│   └── pytest.ini
├── extension/              # Rozszerzenie przeglądarkowe (Manifest V3)
│   ├── src/                # background, content scripts, options, core
│   ├── mock/               # Mock Target Page (localhost:3011)
│   ├── tests/              # unit testy (vitest)
│   ├── e2e/                # testy Playwright z załadowanym rozszerzeniem
│   └── README.md           # instalacja "from source" i konfiguracja
└── README.md
```

## 🔌 Rozszerzenie przenoszenia danych (extension/)

Przenosi wartości pól transkrypcji (Dane pacjenta) do formularza na otwartej
stronie zewnętrznej bez jego wysyłania. Instalacja z repozytorium, konfiguracja
profilu i mapowania pól oraz lista kontrolna wdrożenia produkcyjnego:
patrz [`extension/README.md`](extension/README.md). Decyzje projektowe:
`docs/adr/0001` (tymczasowe szerokie uprawnienia hostów) i
`docs/adr/0002` (kontrakt app↔extension przez `postMessage`).

## 🔄 Kluczowe funkcjonalności

### Nagrywanie i transkrypcja
- Strumieniowe nagrywanie audio przez WebSocket
- Ekstrakcja Named-Entity Recognition elementów badania
- Retrieval podobnych, zatwierdzonych transkrypcji badania
- Korygowanie tekstu przez LLM, w oparciu o NER + Retrieval
