# ULD Radar

![ULD Radar: tracking a ULD as it is loaded onto an aircraft](docs/images/banner.gif)

**A hybrid IoT and AI decision-support system for global Unit Load Device (ULD) tracking.**

Master's thesis project, National Kaohsiung Normal University (NKNU), Taiwan, 2026.
*Design and Evaluation of a Global ULD Tracking and Management System Driven by Hybrid IoT and AI.*

![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Gemini](https://img.shields.io/badge/LLM-Gemini-4285F4?logo=google&logoColor=white)
![AnyLogic](https://img.shields.io/badge/Simulation-AnyLogic-E4002B)
![License](https://img.shields.io/badge/License-MIT-blue)

**[▶ Run the AnyLogic simulation in your browser](https://cloud.anylogic.com/model/f5cb1bbb-7f30-4a3e-a3b1-41b6b0c7a65f)** (no installation needed)

> **Proof of concept.** All results come from a synthetic dataset of 5,000 ULD records and simulation.
> No real airline data or physical tracking hardware was used.

---

## The problem: the aviation information black hole

A ULD is scanned at a gate and marked "available". Then it moves to a warehouse, a ramp, or another
aircraft, and the system never hears about it again. Managers end up making repositioning, recovery
and shortage decisions from information they cannot trust.

ULD Radar treats this as a **systems problem**: tracking, risk interpretation, forecasting, recovery
planning and human decisions have to work as one connected workflow.

## What the system does

| Layer | What it does |
|---|---|
| **Hybrid IoT tracking** | RFID at checkpoints, BLE indoors, NB-IoT outdoors, Iridium satellite as fallback |
| **Rule-based risk engine** | Classifies every record as normal, operational warning, or critical review using 11 transparent thresholds |
| **Ridge Regression forecasting** | Estimates demand, safe reusable supply and shortage risk for 10 destination hubs (built from scratch, no ML library) |
| **AI Agent Mission Planner** | Turns 1,133 exception cases into 17 ranked missions; Gemini is used only to word explanations |
| **Recovery Simulation** | Walks a single ULD through diagnosis, scenario selection, layer playback and human review |
| **Human-in-the-loop** | No recovery, escalation or email happens without explicit manager approval, enforced in code |

## Architecture

![ULD Radar architecture](docs/images/architecture.png)

Four layers: hybrid IoT tracking feeds a transparent rule engine and forecasting model, the AI Agent turns exceptions into ranked missions, and every action waits for a manager's approval. The AnyLogic model validates the workflow end to end.

## Screenshots

**Dashboard:** 5,000 ULDs mapped across 10 destination routes, with a detail panel for the selected unit.
![Dashboard](docs/images/dashboard.png)

**AI Agent Mission Planner:** exception cases grouped into ranked missions, each with an action package for manager review.
![AI Agent](docs/images/ai-agent.png)

**Recovery Simulation:** a single ULD played through diagnosis, the tracking layers and human review.
![Recovery Simulation](docs/images/recovery-simulation.png)

**AI Forecast:** demand, safe reusable supply and shortage risk per destination hub.
![AI Forecast](docs/images/forecast.png)

## Key results (synthetic data)

| Metric | Result |
|---|---|
| Critical review rate | 22.3% (1,115 of 5,000 records) |
| Tracking layer split | NB-IoT 54.78%, BLE 34.34%, Iridium 10.08%, RFID 0.80% |
| AI Agent output | 1,133 exception cases grouped into 17 missions (13 urgent) |
| Network shortage forecast | 7,416 ULDs (demand 8,449 vs safe reusable supply 1,033) |
| AnyLogic run (50 agents) | All 3 NB-IoT failures recovered by Iridium; 39 cases reached human review (20 recovered, 19 escalated) |
| First-year deployment cost | USD 895,436 for a 4,992-unit fleet (USD 179.37 per ULD) |

### Forecasting model comparison

Ridge was compared against LightGBM and two naive baselines on a chronological hold-out
(1,154 hub-day observations, 926 train / 228 test). The full, reproducible analysis is in
[`ml-experiments/forecasting_comparison.ipynb`](ml-experiments/forecasting_comparison.ipynb).

| Model | Thesis RMSE | Notebook RMSE |
|---|---|---|
| Naive persistence | 2.755 | 2.755 |
| Naive mean | 1.851 | 1.851 |
| Ridge (lambda 0.8) | 1.903 | 1.890 |
| LightGBM | 1.851 | 1.852 |

![RMSE comparison](docs/images/model_comparison_rmse.png)

Neither learned model beats the naive mean, because the synthetic data was designed without
seasonality, weekday cycles or trend. LightGBM stops after one or two trees. Ridge is kept in the
backend because, at matched accuracy, it is closed-form, auditable and needs no external library.

## Tech stack

- **Backend:** Node.js, Express, csv-parser, Nodemailer, Google Generative AI SDK, Helmet, express-rate-limit
- **Frontend:** React, Vite, Tailwind CSS, Recharts, Leaflet (react-leaflet), React Router
- **ML experiments:** Python, pandas, scikit-learn, LightGBM, Jupyter
- **Simulation:** AnyLogic 8.9 (Process Modeling Library)

## Project structure

```
uld-radar/
├── backend/            Express API: dataset, risk engine, forecasting, AI Agent, recovery engine
│   └── src/
│       ├── routes/     dataset, ai-agent and recovery endpoints
│       └── services/   one service per component
├── frontend/           React dashboard (7 pages)
├── dataset/            Synthetic ULD dataset (5,000 records, 91 columns)
├── ml-experiments/     Ridge vs LightGBM comparison notebook
├── simulation/         AnyLogic process model (.alp)
└── docs/images/        Figures used in this README
```

## Getting started

**Requirements:** Node.js 20 or newer. Python 3.10+ only if you want to run the notebook.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm start                 # http://localhost:5000
```

The backend runs without any API keys. Without `GEMINI_API_KEY`, the AI Agent uses its
deterministic fallback reports. Email delivery needs a Gmail app password and an allowed recipient
domain in `ALLOWED_EMAIL_DOMAINS`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev               # http://localhost:5173
```

### 3. ML notebook (optional)

```bash
cd ml-experiments
pip install -r requirements.txt
jupyter notebook forecasting_comparison.ipynb
```

### 4. AnyLogic model (optional)

Run it online in [AnyLogic Cloud](https://cloud.anylogic.com/model/f5cb1bbb-7f30-4a3e-a3b1-41b6b0c7a65f), or open `simulation/ULD_Complete_System.alp` in AnyLogic 8.9 or newer. See
[`simulation/README.md`](simulation/README.md).

## API overview

| Group | Endpoints |
|---|---|
| `/api/dataset` | `load`, `ulds`, `summary`, `alerts`, `forecast`, `ml-training-data`, `forecast/airport-demand-ml` |
| `/api/ai-agent` | `priority-queue`, `mission-queue`, `investigate`, `email-report`, `email-action-log`, `system-summary` |
| `/api/recovery` | `health`, `scenarios`, `scenarios/:scenarioId`, `uld-options`, `uld/:uldId`, `analyze` |

## Security

Controls in the prototype (thesis Section 4.12):

- Security headers (Helmet) and CORS restricted to the frontend origins (ports 5173 and 3000)
- Rate limiting: 300 API requests per minute, 20 email reports per 15 minutes
- Raw language model output and model error text are never returned to the client
- Approved email reports are written to a persistent log file (`backend/logs/`)
- Recipient domain allowlist before any email is sent
- HTML escaping of report content and a Gmail app password instead of an account password
- The human approval flag is a fixed value in code, so model output cannot mark a case as cleared

Not implemented, because they belong to a real deployment: authentication and role-based access,
HTTPS, prompt data minimization, enterprise mail, and a database-backed audit trail.

## Limitations

- Synthetic data only; every figure is a proof-of-concept result, not airline performance
- No physical RFID, BLE, NB-IoT or Iridium hardware; locations are mapped by airport code, not GPS
- Forecasts reflect dataset assumptions; the data has no temporal patterns
- The Recovery Simulation demonstrates recovery reasoning, not physical recovery in the field

## Author

**Syed Meraj Ahmad**
M.S., Engineering International Graduate Program (Software Engineering and Management), NKNU, Taiwan
Advisor: Dr. Pei-Chen Sun

GitHub: [@SyedMeraj1998](https://github.com/SyedMeraj1998)

## License

Released under the [MIT License](LICENSE).
