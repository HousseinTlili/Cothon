# 🌌 Cothon

[![Tauri](https://img.shields.io/badge/Tauri-v2-FFC107?logo=tauri&logoColor=white&style=flat-square)](https://tauri.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black&style=flat-square)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white&style=flat-square)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white&style=flat-square)](https://tailwindcss.com/)
[![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white&style=flat-square)](https://sqlite.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

**Cothon** is a feature-rich, local-first all-in-one personal dashboard, knowledge-management workspace, and academic productivity platform. Combining the power of a desktop application built on **Tauri v2** with a modern **React 19** frontend, Cothon delivers a high-performance, beautiful, and private workspace for students, developers, and power users.

---

## ✨ Key Features

### 🎓 Academic & Study Workspace
*   **Subject Hubs:** Dedicated workspaces to organize class materials, files, canvas boards, and notes.
*   **Revision Planner:** Interactive spaced-repetition scheduler utilizing the **SM2 algorithm** to maximize recall.
*   **Exam Vault:** Track past papers, exam deadlines, and performance analytics.
*   **Timetable:** A beautiful, responsive study planner for weekly schedules.

### 🧠 AI Companion & Chat
*   **Contextual PDF Assistant:** Chat directly with your local documents. PDF text extraction is performed on the Rust backend (`pdf-extract`) for lightning-fast speeds.
*   **AI Chat & Code Sandbox:** Dynamic chat interface with support for markdown, code block syntax highlighting, and live rendering of **Mermaid.js** flowcharts/diagrams.

### 📝 Note-Taking & Knowledge Graph
*   **Daily Notes & Calendar:** Maintain a markdown-based journal and log tasks relative to specific calendar dates.
*   **Interactive Knowledge Graph:** A 2D/3D relational graph built with **D3.js** mapping out interlinked concepts, tags, and markdown files.
*   **Rich Markdown Editor:** Clean inline markdown editing with frontmatter management.

### ⏱️ Productivity & Focus
*   **Focus Session Timer:** Subject-specific Pomodoro style timer to log study hours.
*   **Visual Study Heatmap:** Interactive Github-style heatmap showing your focus sessions and daily activity.
*   **Kanban Task Module:** Dynamic drag-and-drop task board built with `@hello-pangea/dnd`.

### 🎨 Creative Canvas & Terminal
*   **Infinite Sketchpad:** Integrated **Excalidraw** interface for mind-mapping, sketching, and diagrams.
*   **Integrated Shell:** A fully featured workspace terminal utilizing **Xterm.js** to run shell scripts and commands locally without leaving the application.

### 🎬 Entertainment Vault
*   **Media Tracker:** Log and organize your favorite Anime, Manga, Books, and TV Series.
*   **Auto-Fetching Metadata:** Seamless search and sync with external APIs (Jikan API for Anime/Manga, TVMaze for series metadata).

### 🎵 Media & Utilities
*   **Music/Ambient Player:** Integrated audio player supporting local files with ID3 tag parsing directly from Rust to display cover art, track titles, and artists.
*   **Command Palette:** Spotlight/Raycast-inspired quick search (`Ctrl+K` or `Cmd+K`) to jump to subjects, notes, and modules.

---

## 🛠️ Architecture & Tech Stack

Cothon is built with a decoupled desktop architecture:

```mermaid
graph TD
    A[React 19 / Vite Frontend] <-->|IPC / Tauri Bridges| B[Tauri v2 Core / Rust]
    A -->|UI & Layout| C[Tailwind CSS v4 & Framer Motion]
    A -->|State Management| D[Zustand]
    B -->|Database Query Engine| E[SQLite via Rusqlite]
    B -->|Utilities| F[pdf-extract & id3 metadata]
    B -->|Networking| G[Reqwest API Calls]
```

### Frontend
*   **Core:** React 19, TypeScript, Vite
*   **Styles:** Tailwind CSS v4, Framer Motion (for premium, hardware-accelerated micro-animations), Lucide React (Icons)
*   **Editor & Graph:** D3.js (Knowledge Graph), Excalidraw, Mermaid.js, React Markdown
*   **State Management:** Zustand (decoupled stores for performance)
*   **Tables & DnD:** `@tanstack/react-table`, `@dnd-kit/core`, `@hello-pangea/dnd`

### Backend (Tauri v2)
*   **Core:** Rust
*   **Database:** Local SQLite database parsed using `rusqlite`
*   **Audio Parsing:** `id3` for scanning and extraction
*   **Document Parsing:** `pdf-extract` for PDF reading
*   **Network:** `reqwest` for external HTTP requests

---

## 🚀 Getting Started

### Prerequisites

To run this project locally, ensure you have the following installed:

1.  **Node.js** (v18.x or later) & **npm** / **yarn** / **pnpm**
2.  **Rust & Cargo** (v1.75 or later)
    *   **Windows:** Install [Rustup](https://rustup.rs/) and Microsoft Visual Studio C++ Build Tools.
    *   **macOS:** `xcode-select --install`
    *   **Linux:** Install system build essentials, `webkit2gtk`, and `glib`. See [Tauri Prerequisites](https://tauri.app/start/prerequisites/).

### Installation

1.  **Clone the Repository:**
    ```bash
    git clone https://github.com/HousseinTlili/Cothon.git
    cd Cothon
    ```

2.  **Install Node Dependencies:**
    ```bash
    npm install
    ```

3.  **Set up Database (Prisma/SQLite):**
    Ensure Prisma generates code mappings if database integration is actively configured:
    ```bash
    npx prisma generate
    ```

### Running the App

Start the application in local development mode:

```bash
npm run dev
# or execute via Tauri CLI
npm run tauri dev
```

### Building for Production

Compile and bundle the production desktop application matching your host operating system:

```bash
npm run tauri build
```
The compiled binaries will be output to `src-tauri/target/release/bundle/`.

---

## 📂 Project Structure

```text
Cothon/
├── .github/               # CI/CD workflows
├── prisma/                # Prisma schemas and SQLite database configurations
├── public/                # Static assets (Vite)
├── src-tauri/             # Rust desktop backend
│   ├── src/               # Tauri command systems & model declarations
│   │   ├── commands/      # IPC Rust functions (e.g. academic, AI, music)
│   │   ├── models/        # Rust structs & database mapping models
│   │   └── main.rs        # Tauri entrypoint and app builders
│   ├── Cargo.toml         # Rust backend dependencies
│   └── tauri.conf.json    # Tauri app packaging configuration
├── src/                   # React frontend
│   ├── assets/            # Fonts, media assets, SVG shapes
│   ├── components/        # Universal UI layout, shells, and modals
│   ├── features/          # Modularized features (Academic, Focus, AI, etc.)
│   ├── lib/               # Utility scripts and hooks (fuzzy search, transitions)
│   ├── services/          # Third party integrations (Jikan API, TVMaze)
│   └── stores/            # Zustand global state management slices
├── tailwind.config.js     # Tailwind CSS configuration rules
├── tsconfig.json          # TypeScript project configurations
└── vite.config.ts         # Vite bundler rules
```

---

## 🔒 Privacy & Safety

Cothon is built as a **local-first** application.
*   Your study data, files, focus history, and logs are stored **privately** in a local SQLite database file on your system (`cothon.db`).
*   No personal data is uploaded to external clouds unless you manually configure and connect cloud-based LLM keys for the AI Chat module.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
