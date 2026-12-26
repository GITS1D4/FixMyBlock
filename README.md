# FixMyBlock — Civic Issue Intelligence & Resolution Platform

A full-stack civic issue reporting, deduplication, prioritization, and resolution MVP built for urban municipalities (pre-seeded with realistic Hyderabad civic issues).

## Key Features

- **Smart Duplicate Detection**: When a citizen reports an issue whose `category` and `area` (case-insensitive) match an existing `OPEN` or `IN_PROGRESS` issue, FixMyBlock automatically merges the report instead of creating clutter—incrementing `report_count` and boosting priority.
- **Dynamic Priority Scoring**:
  ```text
  priority_score = severity * 2 + report_count * 1.5
  ```
- **Role-Based Dual Views**:
  - **Citizen View**: Submit new civic issues (`Road`, `Garbage`, `Water`, `Streetlight`, `Drainage`), receive immediate duplicate-merge alert banners, and browse live community reports with status badges.
  - **Admin / Authority View**: Monitor live KPI cards (`Total`, `Open`, `In Progress`, `Resolved`), inspect category distribution, filter the priority-sorted triage table, and advance issues through the enforced workflow (`OPEN -> IN_PROGRESS -> RESOLVED`).
- **Pre-Seeded Hyderabad Data**: Automatically seeds 6 realistic issues across Madhapur, Banjara Hills, Kukatpally, Gachibowli, Begumpet, and Jubilee Hills when the SQLite database is empty.

---

## Project Structure

```text
FixMyBlock/
├── backend/
│   ├── main.py              # FastAPI app, SQLite persistence, seeding & endpoints
│   ├── requirements.txt     # Python dependencies
│   ├── Dockerfile           # Container image for backend service
│   ├── schema.sql           # PostgreSQL-compatible reference schema
│   └── tests/
│       └── test_api.py      # Pytest suite (deduplication, priority, transitions, analytics)
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   └── src/
│       ├── api.ts           # Typed API client
│       ├── types.ts         # Shared TypeScript interfaces
│       ├── App.tsx          # Header, Citizen/Admin view toggle & data orchestration
│       └── components/
│           ├── CitizenView.tsx
│           ├── AdminView.tsx
│           └── StatusBadge.tsx
└── README.md
```

---

## Quick Start

### 1. Run the Backend (FastAPI + SQLite)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

- API base URL: `http://localhost:8000`
- Interactive Swagger docs: `http://localhost:8000/docs`
- SQLite DB file `backend/fixmyblock.db` is created and seeded automatically on startup.

#### Optional: Run Backend with Docker

```bash
cd backend
docker build -t fixmyblock-backend .
docker run -p 8000:8000 fixmyblock-backend
```

### 2. Run the Frontend (React + Vite + TypeScript + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`
- Optional: Copy `.env.example` to `.env` if your backend runs on a different host/port.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/issues` | List issues sorted by `priority_score DESC`. Optional query params: `status`, `category`, `area`. |
| `POST` | `/issues` | Report an issue. Merges into matching active (`OPEN`/`IN_PROGRESS`) issue with same `category` + case-insensitive `area`, returning `{ "duplicate_detected": true, "issue": ... }`. |
| `PATCH` | `/issues/{id}/status` | Update status following strict transitions: `OPEN -> IN_PROGRESS -> RESOLVED`. |
| `GET` | `/analytics` | Returns `total_issues`, `by_status`, `by_category`, and `top_priority_issues`. |
| `GET` | `/health` | Health check endpoint. |

---

## Running Backend Tests

```bash
cd backend
pytest -v
```

---

## Screenshots

> Add captured screenshots to `docs/screenshots/` and update the links below.

### Citizen View — Issue Submission & Duplicate Detection Alert
![Citizen View Placeholder](docs/screenshots/citizen-view.png)

### Admin / Authority View — KPI Cards & Priority Triage Table
![Admin View Placeholder](docs/screenshots/admin-view.png)
