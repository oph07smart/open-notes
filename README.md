<div align="center">
  <img src="src/assets/images/open_notes_banner_1794309196900.jpg" alt="Open Notes Banner" width="100%" />

  <br />
  <br />

  <img src="src/assets/images/open_notes_logo_1794309197081.jpg" alt="Open Notes Logo" width="88" />

  # Open Notes

  **An open-source Apple Notes clone for Windows & Web — with AES-256-GCM encryption, Second Brain Knowledge Graph, ThinkPad Stylus Drawing, Liquid Glass UI, and a built-in MCP Server.**

  [![Build Windows .exe](https://github.com/YOUR_USERNAME/open-notes/actions/workflows/build-desktop.yml/badge.svg)](../../actions/workflows/build-desktop.yml)
  [![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](#)
  [![React](https://img.shields.io/badge/React-19-61DAFB.svg)](#)
  [![MCP Ready](https://img.shields.io/badge/MCP-JSON--RPC%202.0-purple.svg)](#built-in-mcp-server)

</div>

---

## Screenshots & Demo

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/demo-light.png" alt="Open Notes Light Mode" />
      <br />
      <sub><b>Light Mode · Liquid Glass Toolbar &amp; Ruled Paper</b></sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/demo-dark.png" alt="Open Notes Dark Mode" />
      <br />
      <sub><b>Dark Mode · macOS Sonoma Traffic Lights</b></sub>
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

- **Authentic Apple Notes Feel**: Clean 3-pane layout (Folders & Tags, Notes List/Gallery, Distraction-Free Editor), Light & Dark themes, toggleable **Windows 11 Fluent / macOS Sonoma** window chrome, and **Liquid Glass** frosted toolbar.
- **Zero-Knowledge AES-256-GCM Vault**: Lock sensitive notes & passwords with real WebCrypto `PBKDF2-SHA256` (100,000 iterations) + `AES-256-GCM`. Locked notes auto-relock on switch/exit and require password verification to unlock or remove protection.
- **Second Brain Knowledge Graph**: Obsidian-inspired force-directed graph with Global & Local scope, `[[Note]]` / `>>Note` bi-directional linking, live autocomplete, and **Linked Mentions** backlinks.
- **Custom Tags & Folder Organization**: Create `#tags` inline in notes or via **`+ Add`** in the sidebar, filter instantly, and click **`Edit`** to delete or drag-and-drop reorder tags and custom folders.
- **Rich Markdown, Math Notes & Paper Styles**: San Francisco, New York (Serif), SF Rounded, and Monospace fonts; 5-color Sequoia highlighter; collapsible headings; interactive checklists; inline `250 * 1.08 =` Math Notes solver; Ruled, Grid, Dots, and Plain paper; drag-and-drop & paste image/file attachments.
- **Lenovo ThinkPad Stylus Drawing & Voice Memos**: Pressure-sensitive (`e.pressure`) PencilKit-inspired drawing canvas + built-in audio message recorder.
- **Built-in MCP Server**: Connect Claude Desktop, Cursor, Windsurf, or any MCP-compatible AI tool directly to your notes via HTTP (`/api/mcp`) or stdio (`mcp-server.ts`).

---

## Try It Now (Download Windows `.exe` from GitHub Actions)

You don't even need Node.js installed to test the Windows app:

1. Push this repo to GitHub and open the **Actions** tab.
2. Click **Build Windows (.exe)** → **Run workflow** (or push to `main`).
3. Once finished, download **`Open-Notes-Windows-x64`** from the **Artifacts** section at the bottom of the workflow run — it contains both the standalone portable `.exe` and installer.

---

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
│   ├── context/             # NotesContext (state, vault, sync, custom tags)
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
