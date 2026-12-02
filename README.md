<div align="center">

## DirtyReadme

**A calm, browser-only GitHub Profile README Studio — design visually, build from scratch or from templates, drag and drop sections, and push in one commit.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-121417?style=for-the-badge&logo=github)](https://pathumsandeepa.github.io/dirtyReadme/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-1E293B?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-EA580C?style=for-the-badge)](LICENSE)

[Live Site](https://pathumsandeepa.github.io/dirtyReadme/) · [Visual Tour](#visual-tour) · [Features](#features) · [How It Works](#how-it-works) · [Getting Started](#getting-started) · [Contributing](#contributing)

</div>

---

![DirtyReadme Landing Page](docs/screenshots/landing-hero.png)

## Why DirtyReadme

Most developers want a clean, expressive GitHub profile README without fighting raw HTML tables, broken badge URLs, or local generators.

**DirtyReadme** runs 100% in your browser with zero sign-up and zero backend:

- **Focused floating-bento workspace**: Light mode by default (with persistent Dark mode saved in `localStorage`), a far-left tool rail, a collapsible outline & blocks sidebar, accordion inspectors on the right, and **no editor toolbars cluttering the top of your README preview**.
- **Build your way**: Start from a completely blank canvas and add sections **one by one**, or load one of **40 starter templates** and tailor every piece visually.
- **Smooth canvas drag-and-drop**: Reorder README sections, tech stack groups, badges, and link buttons directly on the canvas or from the outline panel.

---

## Visual Tour

### Studio Workspace — Light Mode (Default) & Dark Mode

Switch seamlessly between crisp **Light Mode** and obsidian **Dark Mode** (persisted in browser `localStorage`), while toggling the README preview surface independently between GitHub Light and GitHub Dark.

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/editor-light.png" alt="DirtyReadme Studio in Light Mode" />
      <br />
      <sub><b>Light Mode (Default)</b> — Floating bento workspace & tool-free canvas</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/editor-dark.png" alt="DirtyReadme Studio in Dark Mode" />
      <br />
      <sub><b>Dark Mode</b> — Saved automatically in browser storage</sub>
    </td>
  </tr>
</table>

### Build From Scratch, One Section at a Time

Clear the canvas anytime and assemble your profile piece by piece (`Header & About`, `Tech Stack`, `Social Links`, `Creature or Banner`, `Activity Stats`) with inline `+ Add` actions and full Undo/Redo support.

![DirtyReadme From-Scratch Blank Builder](docs/screenshots/editor-scratch.png)

### 40 Starter Templates

Browse, filter by category, search by keyword, preview layouts live at GitHub scale, and either **replace** your draft or **append** below.

![DirtyReadme Template Gallery](docs/screenshots/template-gallery.png)

### One-Push Publish Flow

Review every generated file (`README.md`, `readme-assets/`, optional `creature.webp`, `creature-config.json`, or GitHub Actions schedule), paste a temporary token, or download a `.zip` bundle.

![DirtyReadme Publish Screen](docs/screenshots/publish-light.png)

---

## Features

| Area | Capabilities |
| :--- | :--- |
| **Clutter-Free Canvas** | True GitHub `848px` visual editor powered by TipTap 3, toggleable raw Markdown source view, fullscreen preview, and GitHub Light/Dark surface switch. |
| **From-Scratch & Templates** | Guided blank-canvas builder to add sections one by one, plus 40 searchable templates across Balanced, Engineering, Open Source, AI/ML, Design, and Minimal styles. |
| **Drag & Drop Everywhere** | Smooth pointer drag-and-drop to reorder top-level sections, tech stack groups, 200+ curated badges, and action links directly on the canvas or palette. |
| **Organized Inspectors** | Progressive accordion panels on the right (`Edit`, `Format`, `Page`) for header sync, rich blocks/emojis/dynamic tokens, badge curation, link buttons, and pixel banners. |
| **Responsive Layout** | Dedicated 3-column desktop studio, collapsible tablet drawers with quick Inspector pill, and mobile bottom pill dock with bottom sheets. |
| **In-Browser Image Studio** | Upload local images, crop visually in-browser with `react-easy-crop`, and export optimized WebP files under `readme-assets/`. |
| **Optional Pixel Creature** | Toggle an animated pixel companion banner (`creature.webp` / `gif`) that evolves with your public contribution count. |
| **Daily Auto-Update Workflow** | Optional GitHub Actions workflow generator to refresh dynamic stats and creature telemetry on your chosen schedule and timezone. |

---

## How It Works

1. **Connect** — Enter your GitHub username or profile URL to fetch public languages, contribution stats, and existing profile details (or skip straight to customizing).
2. **Repository** — Verify your public `username/username` profile repository exists, or follow the built-in guided creation checklist.
3. **Customize** — Start blank one section at a time or apply a template, drag and drop sections/badges/links, edit prose inline, and inspect Markdown live.
4. **Publish** — Review your file bundle and commit everything atomically from your browser, or download a `.zip` archive to push manually.

---

## Privacy & Security

DirtyReadme runs **entirely client-side** in your browser with no backend server or database:

- Your GitHub Personal Access Token stays only in **React component state in memory** for the active tab.
- Tokens are **never** written to cookies, `localStorage`, or external servers, and are cleared from memory immediately after a successful push.
- Prefer zero token entry? Use **Download `.zip`** on the Publish screen and commit files manually.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, static export) & React 19 |
| **Styling & UI** | Tailwind CSS 4, Base UI (`@base-ui/react`), Lucide React |
| **Rich Text Editor** | TipTap 3 (`@tiptap/react`, `@tiptap/starter-kit`, tables, images, alignment) |
| **Media & Badges** | `react-easy-crop`, `react-color-palette`, `gifenc`, `simple-icons` |
| **Language & Tooling** | TypeScript 5, ESLint 9, `pnpm` |

---

## Getting Started

```bash
git clone https://github.com/PathumSandeepa/dirtyReadme.git
cd dirtyReadme
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start the local Next.js development server |
| `pnpm build` | Build the static production bundle to `out/` |
| `pnpm lint` | Run ESLint across the repository |
| `pnpm deploy` | Build static output and publish to GitHub Pages |

---

## Project Structure

```text
src/
  app/             Next.js App Router entry points, layout, and global styles
  application/     Studio state controller, undo/redo history, and GitHub sync hooks
  components/ui/   Shared Base UI + Tailwind primitives
  config/          Brand metadata and repository constants
  domain/          Profile entities, Markdown builder/sync, templates, and creature logic
  infrastructure/  Browser storage, WebP/GIF encoders, ZIP builder, and GitHub REST client
  presentation/    Studio shell, responsive canvas, inspectors, dialogs, and landing view
public/            Static icons, creature sprites, and landing assets
docs/              Screenshots and documentation assets
```

---

## Contributing

Contributions, bug reports, and UI suggestions are always welcome!

1. Open an issue in [GitHub Issues](https://github.com/PathumSandeepa/dirtyReadme/issues) describing the bug or proposal.
2. Fork the repository and create a focused branch.
3. Review the Next.js 16 notes in [AGENTS.md](AGENTS.md) before modifying Next.js framework APIs.
4. Verify before opening a pull request:
   ```bash
   pnpm exec tsc --noEmit
   pnpm lint
   pnpm build
   ```

---

## License

Licensed under the **MIT License**. See [LICENSE](LICENSE) for full details.

<div align="center">
  <sub>Built by <a href="https://github.com/PathumSandeepa">Pathum Sandeepa</a></sub>
</div>
