# MeetMind AI — Frontend (`Final-fe`)

React 19 + Vite 8 + Tailwind CSS v4 + React Router v7 + Axios frontend for **MeetMind AI**.

See [../README.md](../README.md) for full setup instructions.

## Quick start

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`.

## Pages

- `/auth` — Login / Sign up
- `/dashboard` — Stat cards (Meetings, Awaiting review, Sent, Open tasks), search, recent meetings table
- `/meetings/new` — Create meeting with dynamic attendee name + email rows
- `/meetings/:id` — Status stepper, drag-and-drop upload with progress, polling, transcript preview, retry
- `/meetings/:id/review` — Editable summary, key points, decisions, tasks table with assignee dropdown (amber highlight on unassigned), side-by-side transcript, Save / Regenerate / Approve
- `/meetings/:id/send` — Per-member HTML email preview, Send test to me, Send now, send history with Retry
- `/tasks` — Cross-meeting tasks overview filterable by person, status, and meeting
- `/settings` — Gemini, Gmail SMTP, and Whisper configuration status (no secrets exposed)
