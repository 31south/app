# Backend Setup

This backend uses an isolated Python virtual environment in `.venv/`.

## Setup

```bash
cd /app/backend
python -m venv .venv
.venv/bin/python -m pip install --upgrade pip setuptools wheel
.venv/bin/pip install -r requirements.txt
```

## Activate the environment

```bash
cd /app/backend
source .venv/bin/activate
```

## Run the server

From `/app/backend`:

```bash
cd /app/backend
.venv/bin/python -m uvicorn server:app --reload --host 0.0.0.0 --port 8000
```

From the repository root `/app`:

```bash
cd /app
backend/.venv/bin/python -m uvicorn backend.server:app --reload --host 0.0.0.0 --port 8000
```

Note: `.venv/` is ignored by the repository-level `.gitignore`.
