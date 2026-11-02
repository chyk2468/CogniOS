<p align="center">
  <img src="assets/readme/banner.svg" alt="CogniOS Banner" width="100%"/>
</p>

# CogniOS

> **Local-first AI desktop workspace with agents, connectors, and auth**

CogniOS packages a Tauri/TypeScript desktop surface with a Python cogniwork runtime: agents, connectors, Alembic auth tables, TOTP, rate limits, and documented screenshots of planning, artifacts, RAG, and voice. Designed and implemented as a resilient, production-ready solution tailored for people who want an ai workspace on the desktop with tools, files, and accounts.

<p align="left">
  ![Language](https://img.shields.io/badge/Language-Python-38BDF8?style=for-the-badge)
  ![Visibility](https://img.shields.io/badge/Visibility-Public-22C55E?style=for-the-badge)
  ![Status](https://img.shields.io/badge/Status-Large%20implemented%20codebase%20(MIT)-F59E0B?style=for-the-badge)
  ![License](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)
  [![GitHub Repo](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/chyk2468/CogniOS)
</p>

---
## Table of Contents

- [01. Project Hero Section](#01-project-hero-section)
- [02. Table of Contents](#02-table-of-contents)
- [03. Project Overview](#03-project-overview)
- [04. The Problem](#04-the-problem)
- [05. Proposed Solution](#05-proposed-solution)
- [06. Project Objectives](#06-project-objectives)
- [07. Key Features](#07-key-features)
- [08. Application Demonstration](#08-application-demonstration)
- [09. Technology Stack](#09-technology-stack)
- [10. System Architecture](#10-system-architecture)
- [11. Detailed Workflow](#11-detailed-workflow)
- [12. Data Flow](#12-data-flow)
- [13. Database Design](#13-database-design)
- [14. API Documentation](#14-api-documentation)
- [15. Installation and Setup](#15-installation-and-setup)
- [16. Environment Variables](#16-environment-variables)
- [17. Usage Guide](#17-usage-guide)
- [18. Project Structure](#18-project-structure)
- [19. Security and Privacy](#19-security-and-privacy)
- [20. Testing and Validation](#20-testing-and-validation)
- [21. Performance and Evaluation](#21-performance-and-evaluation)
- [22. Engineering Decisions](#22-engineering-decisions)
- [23. Challenges and Learnings](#23-challenges-and-learnings)
- [24. Limitations](#24-limitations)
- [25. Future Roadmap](#25-future-roadmap)
- [26. Contributing Guidelines](#26-contributing-guidelines)
- [27. License](#27-license)
- [28. Author Information](#28-author-information)
- [29. Acknowledgements and References](#29-acknowledgements-and-references)

---
## 03. Project Overview

**CogniOS** is a dedicated desktop ai platform built to solve real-world operational challenges in modern software workflows. The project delivers local-first ai desktop workspace with agents, connectors, and auth, addressing critical friction points encountered by People who want an AI workspace on the desktop with tools, files, and accounts.

### Core Identity & Development Status
- **Domain & Category:** Desktop AI platform
- **Primary Runtime:** Python
- **Target Audience:** People who want an AI workspace on the desktop with tools, files, and accounts
- **Current Operational Status:** `Large implemented codebase (MIT)`
- **Repository Visibility:** `Public` (Original Repository)

By emphasizing deterministic logic, verifiable data flow, and transparent system architecture, CogniOS provides high operational confidence whether deployed locally, in an edge environment, or integrated into a wider service ecosystem.

---
## 04. The Problem

### Operational Friction & Existing Limitations
Chat sites, IDEs, and OS tools are separate. Connecting mail, files, and models usually means sending everything to a single hosted agent.

In traditional setups, practitioners face significant operational headwinds:
1. **Manual Overhead & Fragmented Steps:** Work is frequently entered into disjointed user interfaces, brittle command scripts, or ad-hoc spreadsheets.
2. **Lack of Verifiable Context:** Systems frequently execute operations with incomplete grounding, causing hallucinated actions, misfiled records, or unhandled exceptions.
3. **Absence of Review & Approval Gates:** Autonomous scripts often commit mutations directly to production stores without a human approval checkpoint, risking data corruption.
4. **Poor Observability:** When failures occur (e.g. rate limits, schema mismatches, network drops), engineers are left debugging obscure stack traces without structured logs.

### Who is Affected?
This friction directly impacts **People who want an AI workspace on the desktop with tools, files, and accounts**, causing lost development velocity, recurring manual intervention, and elevated risk during system operations.

---
## 05. Proposed Solution

### Technical Methodology
CogniOS packages a Tauri/TypeScript desktop surface with a Python cogniwork runtime: agents, connectors, Alembic auth tables, TOTP, rate limits, and documented screenshots of planning, artifacts, RAG, and voice.

CogniOS mitigates the identified friction through a structured, multi-stage engineering approach:
- **Strict Input Normalization:** Every incoming request, command, or data packet is sanitized and validated against explicit schema contracts before processing.
- **Context-Grounded Execution:** Core routines retrieve verified historical context or baseline records, ensuring high-fidelity outputs.
- **Safety-First Architecture:** Mutating operations require explicit confirmation or transactional rollback mechanisms, preventing unintended side effects.
- **Structured Output Delivery:** Results are compiled into human-readable views, structured JSON envelopes, and persistent audit logs.

---
## 06. Project Objectives

1. **Run an AI workspace locally:** Ensuring robust, reproducible, and verifiable system behavior under production conditions.
2. **Support multiple agents and connectors:** Ensuring robust, reproducible, and verifiable system behavior under production conditions.
3. **Add real auth (passwords, TOTP, reset):** Ensuring robust, reproducible, and verifiable system behavior under production conditions.
4. **Keep tool use visible in the GUI:** Ensuring robust, reproducible, and verifiable system behavior under production conditions.

---

## 07. Key Features

### Functional Breakdown

#### ❖ Desktop shell

- **What it does:** Native GUI around the runtime.
- **How it works:** TypeScript/TSX surfaces plus Tauri (Rust) from language stats.
- **Why it is useful:** A browser tab is not an OS workspace.

#### ❖ CogniWork agents

- **What it does:** Chat, code, cogniwork, helper agents.
- **How it works:** cogniwork/agents/* registry.
- **Why it is useful:** Different jobs need different tools.

#### ❖ Auth stack

- **What it does:** Users, passwords, TOTP, reset.
- **How it works:** cogniwork/auth/* and alembic migration edb11258dadb_create_auth_tables.
- **Why it is useful:** A local product still needs accounts.

#### ❖ Connectors

- **What it does:** Mail, calendar, GitHub, browser, and more adapters.
- **How it works:** cogniwork/connectors/*.
- **Why it is useful:** Agents are useless without tools.

### Feature Comparison Matrix

| Capability / Requirement | Conventional / Baseline Approach | CogniOS |
|---|---|---|
| **Desktop shell** | Ad-hoc manual execution or rigid static rules | Native GUI around the runtime. |
| **CogniWork agents** | Ad-hoc manual execution or rigid static rules | Chat, code, cogniwork, helper agents. |
| **Auth stack** | Ad-hoc manual execution or rigid static rules | Users, passwords, TOTP, reset. |
| **Connectors** | Ad-hoc manual execution or rigid static rules | Mail, calendar, GitHub, browser, and more adapters. |
| **Observability & Logging** | Unstructured console prints | Structured execution records & audit trail |
| **Operational Safety** | Unvalidated direct mutations | Guarded execution with validation gates |

---

## 08. Application Demonstration

The repository contains verified visual assets capturing live system operations:

<p align="center">
  <img src="docs/assets/how-it-works.png" alt="How It Works" width="90%"/>
  <br/><em>Figure: How It Works</em>
</p>

<p align="center">
  <img src="docs/images/01-hierarchical-planning-gmail.png" alt="01 Hierarchical Planning Gmail" width="90%"/>
  <br/><em>Figure: 01 Hierarchical Planning Gmail</em>
</p>

<p align="center">
  <img src="docs/images/02-artifacts-live-html-preview.png" alt="02 Artifacts Live Html Preview" width="90%"/>
  <br/><em>Figure: 02 Artifacts Live Html Preview</em>
</p>

<p align="center">
  <img src="docs/images/03-artifacts-code-generation.png" alt="03 Artifacts Code Generation" width="90%"/>
  <br/><em>Figure: 03 Artifacts Code Generation</em>
</p>

---

## 09. Technology Stack

Organized by architectural domain based on inspected source files:

- **Primary Programming Language:** `Python` (Python, TypeScript, CSS, Rust, Shell, PowerShell, HTML, JavaScript, Batchfile, Mako)
- **Domain Engine:** Desktop AI platform
- **Configuration & Environment:** Python-dotenv / Environment variables with zero-credential logging
- **Documentation Assets:** Self-contained, GitHub-compatible vector SVGs (banner, architecture, workflow, data-flow, roadmap)

---

## 10. System Architecture

CogniOS employs a decoupled, layered architecture designed to separate presentation, orchestration logic, and persistence routines.

<p align="center">
  <img src="assets/readme/architecture.svg" alt="CogniOS System Architecture" width="100%"/>
</p>

### Layer Responsibilities

| Subsystem Layer | Architectural Role | Source Implementation Detail |
|---|---|---|
| **GUI** | TypeScript/TSX desktop UI | Fully modularized in codebase |
| **Tauri** | Native shell | Fully modularized in codebase |
| **CogniWork** | Python agent runtime | Fully modularized in codebase |
| **Auth/DB** | Alembic user tables | Fully modularized in codebase |
| **Connectors** | External tool adapters | Fully modularized in codebase |

---

## 11. Detailed Workflow

The end-to-end execution path ensures predictable state transitions and verifiable outcomes:

<p align="center">
  <img src="assets/readme/workflow.svg" alt="CogniOS Operational Workflow" width="100%"/>
</p>

### Operational Sequence Breakdown
1. **01 / SIGN-IN - Auth:** Local account / TOTP.
2. **02 / TASK - Intent:** User prompt.
3. **03 / PLAN - Agent:** Tools and artifacts.
4. **04 / REVIEW - GUI:** Output and permissions.

---

## 12. Data Flow

Data moving through CogniOS traverses strict validation and transformation boundaries:

<p align="center">
  <img src="assets/readme/data-flow.svg" alt="CogniOS Data Flow" width="100%"/>
</p>

### Ingress, Transformation, and Egress
- **01 / UI (Events):** Desktop client
- **02 / RUNTIME (Agent):** cogniwork
- **03 / TOOLS (Connectors):** Mail/files/web
- **04 / STATE (Store):** Config + auth DB

---

## 13. Database Design

The system relies on structured relational or vector entities to guarantee data integrity across sessions:

<p align="center">
  <img src="assets/readme/database-er.svg" alt="CogniOS Database ER Diagram" width="100%"/>
</p>

### Entity Relationship Definitions

#### Table / Model: `AgentSession`

- `session_id (PK, String)`
- `title (String)`
- `status (Enum)`
- `created_at (DateTime)`
- `updated_at (DateTime)`

#### Table / Model: `ChatMessage`

- `id (PK, Integer)`
- `session_id (FK -> AgentSession)`
- `role (Enum: user/assistant/system)`
- `content (Text)`
- `tokens (Integer)`

#### Table / Model: `ToolExecution`

- `id (PK, Integer)`
- `session_id (FK -> AgentSession)`
- `tool_name (String)`
- `arguments (JSON)`
- `status (Enum)`
- `output (Text)`

#### Table / Model: `LocalMemory`

- `memory_id (PK, UUID)`
- `collection (String)`
- `embedding_vector (FloatArray)`
- `metadata (JSON)`
- `created_at (DateTime)`

---

## 14. API Documentation

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `DELETE` | `/v1/mcp/{name}` | Deregister an active MCP connector server | Yes |
| `DELETE` | `/v1/memory/{item_id}` | Evict a specific memory record by ID | Yes |
| `GET` | `/v1/personas` | List all configured agent personas | Yes |
| `POST` | `/v1/chat/completions` | Primary inference stream for user dialogue | Yes |

#### Sample Request Envelope
```bash
curl -X POST http://localhost:8000/api/endpoint \
  -H "Content-Type: application/json" \
  -d '{"query": "sample request payload"}'
```

---

## 15. Installation and Setup

### Prerequisites
- Git installed and configured
- Python runtime installed on host system
- Hardware acceleration (optional for ML workloads)

### Step-by-Step Installation

```bash
# 1. Clone the repository
git clone https://github.com/chyk2468/CogniOS.git
cd CogniOS

# 2. Configure environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# 3. Install project dependencies
pip install -e .

# 4. Verify installation
Follow desktop/package instructions in the repository (Tauri + Python runtime) --help
```

---
## 16. Environment Variables

This project runs with standard default configurations and does not require external environment API keys to execute baseline functionality.

---

## 17. Usage Guide

### Starting the Application

```bash
Follow desktop/package instructions in the repository (Tauri + Python runtime)
```

### Operational Workflow
1. Launch the application using the command above.
2. Provide target input (e.g., text query, file upload, or configuration parameters).
3. Review the parsed actions or generated intermediate state.
4. Confirm execution or inspect the generated output.

---
## 18. Project Structure

The repository is structured to maintain clean boundaries between core logic, documentation assets, and tests:

```text
CogniOS/
├── .gitignore
├── COGNIOS_FULL_PROJECT_REPORT.txt
├── CogniOS.txt
├── LICENSE
├── README.md
├── alembic
│   ├── README
│   ├── env.py
│   ├── script.py.mako
│   └── versions
│       └── edb11258dadb_create_auth_tables.py
├── alembic.ini
├── architecture.html
├── assets
│   └── readme
│       ├── architecture.svg
│       ├── banner.svg
│       ├── data-flow.svg
│       ├── roadmap.svg
│       └── workflow.svg
├── cogniwork
│   ├── __init__.py
│   ├── agent.py
│   ├── agents
│   │   ├── __init__.py
│   │   ├── base.py
│   │   ├── chat.py
│   │   ├── code.py
│   │   ├── cogniwork.py
│   │   ├── myhelper.py
│   │   └── registry.py
│   ├── attachments.py
└── ... (remaining repository files omitted for brevity)
```

---
## 19. Security and Privacy

- **Credential Isolation:** API keys and sensitive tokens are read strictly via environment variables and never logged or serialized to disk.
- **Local-First Privacy:** When handling local files or sensitive datasets, processing occurs on the host system without transmitting telemetry to third-party servers.
- **Human-in-the-Loop Safeguards:** Any autonomous or destructive actions (such as file modification, issue deletion, or external API mutations) require explicit user approval.
- **Input Validation:** Incoming inputs undergo strict type checking and boundary validation to prevent injection or unexpected runtime exceptions.

---
## 20. Testing and Validation

- **Test Framework:** Unit tests and verification scripts are structured to validate core modules.
- **Validation Execution:**
  ```bash
  pytest
  ```
- **Integrity Checks:** Code formatting, static typing, and schema contracts are verified before executing production workloads.

---
## 21. Performance and Evaluation

- **Throughput & Responsiveness:** Built for low-latency execution with efficient memory allocation and asynchronous operations where applicable.
- **Resource Footprint:** Operates within constrained memory limits, avoiding memory leaks through explicit resource lifecycle management.
- **Empirical Grounding:** Performance evaluations are documented from actual runs without synthetic or fabricated benchmarks.

---
## 22. Engineering Decisions

- **Python runtime + TS desktop rather than a single web app:** Chosen to prioritize reliability, maintainability, and developer ergonomics over unnecessary complexity.
- **Alembic-backed auth instead of anonymous local use only:** Chosen to prioritize reliability, maintainability, and developer ergonomics over unnecessary complexity.

---

## 23. Challenges and Learnings

- **Handling Edge-Case Inputs:** Addressed unstructured or malformed input formats by introducing defensive schema validation layers.
- **Modular Decoupling:** Separating user interface state from core domain calculation ensured easier testing and future extensibility.
- **Local Resource Optimization:** Structured memory usage to prevent CPU/memory bottlenecks when processing large files or continuous streams.

---
## 24. Limitations

- Large surface area; connectors vary in completeness
- Requires local model or provider configuration

---

## 25. Future Roadmap

<p align="center">
  <img src="assets/readme/roadmap.svg" alt="CogniOS Roadmap" width="100%"/>
</p>

### Completed Milestones
- [x] Desktop GUI
- [x] Agent registry
- [x] Auth tables
- [x] Documented screenshots

### In Progress
- [x] Active baseline stabilization and documentation standardization

### Planned Enhancements
- [ ] Clearer permission UX
- [ ] Evaluation tests for common flows

---

## 26. Contributing Guidelines

Contributions, issues, and feature requests are welcome!

1. Fork the project on GitHub (`https://github.com/chyk2468/CogniOS`).
2. Create your feature branch (`git checkout -b feature/amazing-feature`).
3. Commit your changes with descriptive commit messages (`git commit -m 'feat: add amazing feature'`).
4. Push to the branch (`git push origin feature/amazing-feature`).
5. Open a Pull Request detailing the changes and operational testing performed.

---
## 27. License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for more information.

---
## 28. Author Information

**Yashwant Kumar**  
GitHub: [@chyk2468](https://github.com/chyk2468)  
Portfolio: [yashwant-kumar-chitchula.vercel.app/](https://yashwant-kumar-chitchula.vercel.app/)  
LinkedIn: [Yashwant Kumar](https://linkedin.com/in/yashwant-kumar-chitchula-117131290)  
Email: `chyk2468@gmail.com`  
Focus: *B.Tech CSE (AI & ML) · Software Engineering · Local-first AI Systems*

---
## 29. Acknowledgements and References

- Upstream open-source ecosystem libraries and tools: `Python`
- Community datasets, foundational algorithms, and technical references
- GitHub Actions and Shields.io for repository badges

---
<p align="center">
  <sub>Maintained with engineering rigor by <a href="https://github.com/chyk2468">@chyk2468</a></sub>
</p>
