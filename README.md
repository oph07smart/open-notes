<div align="center">
  <img src="src/assets/images/open_notes_banner_title_1794312342543.jpg" alt="Open Notes — calm, private notes for Windows & Web" width="100%" />

  <br />
  <br />

  **A calm, open-source notes app for Windows & Web, inspired by Apple Notes.**

  **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

  [![Build Windows .exe](https://github.com/oph07smart/open-notes/actions/workflows/build-desktop.yml/badge.svg)](https://github.com/oph07smart/open-notes/actions/workflows/build-desktop.yml)
  [![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](#)
  [![React](https://img.shields.io/badge/React-19-61DAFB.svg)](#)
  [![MCP Ready](https://img.shields.io/badge/MCP-JSON--RPC%202.0-purple.svg)](#built-in-mcp-server)

</div>

---

## Ever wanted Apple Notes on Windows?

Yeah, me too. So I built it.

Here it is, **Open Notes**. Same calm, simple feel you love, now on your Windows PC. Free, open source, and your notes never leave your computer. No account, no sign-up, no tracking. Just open it and start writing.

- ✍️ **Just write.** Bold, headings, checklists and highlights show up as you type: `# ` for a heading, `- ` for a list, `[] ` for a checklist.
- 🔒 **Lock your private stuff.** Any note can be locked with a password (AES-256). Nobody can read it without your password, not even me.
- 🧮 **Quick maths.** Type `250 * 1.08 =` and the answer pops right in.
- 🕸️ **See how your ideas connect.** Link notes with `[[Note name]]` and open the graph.
- 🖊️ **Draw** with your pen or mouse, and record **voice memos**.
- 🤖 **Works with AI if you want it.** A built-in MCP server lets Claude, Cursor and others read your notes, only when you connect them.
- 🪶 **Light.** About 110 MB of RAM.

👉 **[Download Open Notes for Windows](../../releases/latest)** (grab `Open-Notes-Setup-<version>.exe`)

If you like it, a ⭐ helps a lot. It's how other people find it.

---

## Screenshots & Demo

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/demo-light.png" alt="Open Notes Light Mode" />
      <br />
      <sub><b>Light Mode · Ruled Paper</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/demo-dark.png" alt="Open Notes Dark Mode" />
      <br />
      <sub><b>Dark Mode</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/demo-graph.png" alt="Second Brain Knowledge Graph" />
      <br />
      <sub><b>Second Brain Knowledge Graph (Global &amp; Local Scope)</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/demo-vault.png" alt="AES-256-GCM Encrypted Vault" />
      <br />
      <sub><b>AES-256-GCM + PBKDF2-SHA256 Encrypted Note Vault</b></sub>
    </td>
  </tr>
</table>

---

## Why Open Notes?

- **Familiar, calm feel**: Clean 3-pane layout (Folders & Tags, Notes List/Gallery, Editor) with real rich text (bold, headings, lists, checklists, highlights) and Light & Dark themes.
- **Zero-Knowledge AES-256-GCM Vault**: Lock sensitive notes & passwords with real WebCrypto `PBKDF2-SHA256` (100,000 iterations) + `AES-256-GCM`. Locked notes auto-relock on switch/exit and require password verification to unlock or remove protection.
- **Second Brain Knowledge Graph**: Obsidian-inspired force-directed graph with Global & Local scope, `[[Note]]` / `>>Note` bi-directional linking, live autocomplete, and **Linked Mentions** backlinks.
- **Custom Tags & Folder Organization**: Create `#tags` inline in notes or via **`+ Add`** in the sidebar, filter instantly, and click **`Edit`** to delete or drag-and-drop reorder tags and custom folders.
- **Rich Markdown, Math Notes & Paper Styles**: San Francisco, New York (Serif), SF Rounded, and Monospace fonts; 5-color Sequoia highlighter; collapsible headings; interactive checklists; inline `250 * 1.08 =` Math Notes solver; Ruled, Grid, Dots, and Plain paper; drag-and-drop & paste image/file attachments.
- **Lenovo ThinkPad Stylus Drawing & Voice Memos**: Pressure-sensitive (`e.pressure`) PencilKit-inspired drawing canvas + built-in audio message recorder.
- **Built-in MCP Server**: Connect Claude Desktop, Cursor, Windsurf, or any MCP-compatible AI tool directly to your notes via HTTP (`/api/mcp`) or stdio (`mcp-server.ts`).

---

## Download

<p align="center"><img src="docs/screenshots/open-notes-demo.gif" alt="Open Notes demo" width="100%" /></p>

Go to the [Releases page](../../releases/latest) and download **`Open-Notes-Setup-<version>.exe`** — that's the one for most people. (`Open-Notes-Portable` runs without installing, e.g. from a USB stick.) No account or Node.js needed.

Windows may say "Windows protected your PC" because the app isn't code-signed yet: click **More info → Run anyway**.

Every build is checked automatically: GitHub launches the app on a clean Windows machine and confirms it opens (about 110 MB of RAM).

## Quick Start (Web & Local Dev)

```bash
# 1. Install dependencies
npm install

# 2. Start the full-stack dev server (port 3000)
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Build Windows Desktop App Locally (`.exe`)

```bash
npm run build
xcopy /E /I /Y dist desktop\dist
copy public\logo.svg desktop\logo.svg
cd desktop
npm install
npm run build:exe
```

Or double-click `desktop/build-windows-exe.bat` on Windows.

---

## Built-in MCP Server

Connect any AI coding assistant or MCP client to **Open Notes**:

```json
{
  "mcpServers": {
    "open-notes": {
      "command": "npx",
      "args": ["tsx", "/path/to/open-notes/mcp-server.ts"]
    }
  }
}
```

Or via HTTP JSON-RPC 2.0 at `http://localhost:3000/api/mcp`.

---

## Repository Structure

```text
open-notes/
├── .github/workflows/       # GitHub Actions workflow to build & upload Windows .exe
├── docs/screenshots/        # Live app screenshots for README showcase
├── src/
│   ├── assets/images/       # App logo & GitHub README banner
│   ├── components/          # Modular UI (Sidebar, NotesList, Editor, Graph, Modals)
│   ├── context/             # NotesContext (state, vault, custom tags)
│   └── utils/               # AES-256-GCM crypto, markdown/math/link helpers & tests
├── desktop/                 # Standalone Windows Electron (.exe) wrapper
├── public/                  # Static assets & SVG favicon
├── server.ts                # Express + Vite + /api/mcp JSON-RPC server
├── mcp-server.ts            # Stdio MCP bridge for AI tools
├── LICENSE                  # MIT License
└── README.md
```

---

## License

Released under the [MIT License](LICENSE).
