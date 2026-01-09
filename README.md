# Prompt Builder Frontend

Google AI Studio-inspired playground for composing prompts, switching between AI providers, and forwarding runs to an N8N workflow. The focus is on a cinematic dark interface with expressive typography, model selection eye candy, and a staged chat timeline.

## Features

- Gemini 3 Pro-powered chat architect that interviews the user for project details and responds in a conversational UI.
- "Draft Prompt" action that asks Gemini 3 Pro to synthesize the conversation into a ready-to-use system prompt plus a verification checklist.
- Explicit approval gate: the workflow trigger is disabled until the user reviews the prompt and clicks **Approve**.
- Workflow trigger endpoint that posts the approved prompt to `APP_WORKFLOW_URL` (or whatever you type into the Workflow URL field) and surfaces the returned project URL inside the chat.
- Markdown rendering for Gemini responses so headings, numbered questions, and checklists stay readable in the chat.
- Minimal, focused interface with stat pills, glass panels, and background gradients defined in `app/globals.css`.

## Getting Started

1. Install dependencies: `npm install`.
2. Copy `.env.example` (or create a new `.env.local`) and set:
   - `GEMINI_API_KEY` – required; generate from Google AI Studio.
   - `GEMINI_MODEL_ID` – optional override (defaults to `gemini-3.0-pro`).
   - `APP_WORKFLOW_URL` – optional; points to your N8N/app-builder webhook. When omitted, a mock URL is returned.
   - `NEXT_PUBLIC_WORKFLOW_URL` – optional; prefills the client-side Workflow URL input.
3. Start the dev server: `npm run dev`.
4. Visit localhost:3000 in a browser to chat with the prompt architect.

## Available Scripts

- `npm run dev` – start the Next.js development server.
- `npm run build` – create an optimized production build.
- `npm run start` – serve the production build locally.
- `npm run lint` – run ESLint across the project.

## Customization Notes

- Gemini logic lives in `app/api/chat/route.ts`. Adjust `followupInstruction` and `finalInstruction` to steer tone or response shapes.
- `GEMINI_MODEL_ID` lets you test different Gemini families (we default to `gemini-3.0-pro`).
- The workflow bridge is located in `app/api/workflow/route.ts`. Point `APP_WORKFLOW_URL` to an authenticated endpoint (or set the Workflow URL field per-session) or keep the mock response while prototyping.
- The React UI and state machine (phases, approvals, workflow trigger) are defined inside `app/page.tsx`.

## Tech Stack

- Next.js App Router with TypeScript
- React 19 function components and hooks
- Tailwind CSS v4 (inline theme)
- lucide-react icons + clsx helpers
