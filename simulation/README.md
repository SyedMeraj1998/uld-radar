# AnyLogic Process Model

`ULD_Complete_System.alp` is the AnyLogic model used in the ULD Radar thesis (Section 3.11 and 4.6).
It shows how ULD cases move from tracking through risk classification, AI Agent investigation and
human review to manual recovery or supervisor escalation.

- **Tool:** AnyLogic 8.9 (Personal Learning Edition is enough to open it)
- **Method:** Discrete event simulation, Process Modeling Library
- **Blocks:** 3 Source, 55 Delay, 20 SelectOutput, 6 Sink
- **Run size:** 50 ULD agents

## Scenarios

| ID | Scenario | What it tests |
|---|---|---|
| 0 | Normal workflow | Routine records pass without false alerts |
| 1A | RFID metal interference (80% failure) | Limits of standard tags on metal ULDs |
| 1B | On-metal tag recovery (95% success) | Engineering fix for 1A |
| 2A | NB-IoT remote airport failure | Loss of cellular coverage |
| 2S | Iridium satellite fallback | Fourth layer recovers 2A cases |
| 3A | 72-hour SLA dwell breach | Critical review branch |
| 4 | 168-hour missing declaration | Missing ULD branch and human review |

## Results (50 agents)

| Metric | Count |
|---|---|
| RFID success / failure | 49 / 1 |
| NB-IoT success / failure | 46 / 3 |
| Iridium recovered / failed | 3 / 0 |
| Reached human review | 39 |
| Manually recovered | 20 |
| Escalated to supervisor | 19 |

## Run it online

The model is public on AnyLogic Cloud and runs in the browser without installing anything:
**[ULD_Complete_System on AnyLogic Cloud](https://cloud.anylogic.com/model/f5cb1bbb-7f30-4a3e-a3b1-41b6b0c7a65f)**

## How to open locally

1. Install [AnyLogic](https://www.anylogic.com/downloads/) (8.9 or newer)
2. File, Open, select `ULD_Complete_System.alp`
3. Run the Simulation experiment
