<p align="center">
  <img src=".github/readme/banner.svg" alt="CogniOS" width="100%"/>
</p>

<h1 align="center">CogniOS</h1>

<p align="center"><b>Local-first AI desktop workspace with agents, connectors and secure auth</b></p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python"/>
  <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI"/>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Tauri-24C8DB?style=for-the-badge&logo=tauri&logoColor=white" alt="Tauri"/>
  <img src="https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white" alt="Rust"/>
  <img src="https://img.shields.io/badge/Alembic-6BA81E?style=for-the-badge" alt="Alembic"/>
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite"/>
</p>

<p align="center">
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-problem-statement">Problem</a> •
  <a href="#-solution">Solution</a> •
  <a href="#-workflow">Workflow</a> •
  <a href="#-code-snippet">Code</a> •
  <a href="#-getting-started">Getting Started</a>
</p>

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| **Desktop** | Tauri + TypeScript UI |
| **Runtime** | Python cogniwork agents |
| **Auth** | Alembic migrations, TOTP, rate limiting |
| **Data** | SQLite |

## ❗ Problem Statement

> AI assistants live in browser tabs, cannot act on your local files and tools, and send your data to the cloud.

## 💡 Solution

CogniOS is a desktop workspace where AI agents run locally, connect to your tools through connectors, and act on tasks with proper authentication and an action flow you can follow.

## 🔄 Workflow

<p align="center">
  <img src=".github/readme/workflow.svg" alt="Workflow diagram" width="100%"/>
</p>

<details>
<summary><b>Step by step</b></summary>

1. User opens desktop app
2. Authenticate (password + TOTP)
3. Describe a task
4. Agent plans steps
5. Connectors run actions
6. Results shown in workspace

</details>

## 🧩 Code Snippet

From [`cogniwork/agent.py`](cogniwork/agent.py):

```python
def _enabled_connector_tools(secrets: SecretStore) -> tuple[set[str], set[str]]:
    connectors = {c["name"]: c for c in connector_list(secrets)}
    enabled_connectors = {
        name
        for name, c in connectors.items()
        if c.get("connected") and c.get("enabled")
    }
    enabled_tools = {
        tool["name"]
        for c in connectors.values()
        if c.get("name") in enabled_connectors
        for tool in c.get("tools", [])
        if tool.get("enabled")
    }
    return enabled_connectors, enabled_tools
```

## 📸 Screenshots

<p align="center">
  <img src="docs/images/02-artifacts-live-html-preview.png" alt="02-artifacts-live-html-preview.png" width="48%"/>
  <img src="docs/images/Screenshot%202026-09-16%20100821.png" alt="Screenshot 2026-09-16 100821.png" width="48%"/>
  <img src="docs/images/Screenshot%202026-09-16%20101213.png" alt="Screenshot 2026-09-16 101213.png" width="48%"/>
  <img src="docs/images/Screenshot%202026-09-16%20101411.png" alt="Screenshot 2026-09-16 101411.png" width="48%"/>
</p>

## 🚀 Getting Started

You need Python 3.10+, Node.js 22.12+ and Git LFS (for the offline voice model, about 108 MB). On Windows, run these in Git Bash:

```bash
git clone https://github.com/chyk2468/CogniOS.git
cd CogniOS
bash packaging/setup_dev_env.sh
./start_cognios.bat
```

The setup script also downloads the voice model. `cognios-action-flow` is a separate private project; CogniOS runs without it.

## 📁 Project Structure

```text
CogniOS/
├── assets/  (6 files)
├── cogniwork/  (149 files)
├── docs/  (26 files)
├── packaging/  (10 files)
├── photos/  (10 files)
├── stt/  (4 files)
├── surfaces/  (270 files)
├── tests/  (93 files)
├── architecture.html
├── cognios-action-flow
├── CogniOS.txt
├── COGNIOS_FULL_PROJECT_REPORT.txt
├── LICENSE
├── pyproject.toml
├── README.md
├── start_cognios.bat
└── … 1 more
```

---

<p align="center">Built by <a href="https://github.com/chyk2468"><b>@chyk2468</b></a> · ⭐ Star this repo if it helped you</p>
