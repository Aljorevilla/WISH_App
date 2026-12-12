# WISH APP (Web-based Item Sharing Hub)

**WISH APP** is an Exchange Gift Application for celebrations (Christmas, Halloween, New Year, Birthdays, Custom events, etc.) built with **React + TypeScript + Tailwind CSS**, a **Node.js/Express TypeScript API**, and **Firebase (Auth + Firestore)**.

## Project Structure

```text
WISH_APP/
├── .agents/skills/universal-dev-orchestrator/  # AI engineering orchestrator skill
├── frontend/                                   # React + Vite + Tailwind SPA
├── backend/                                    # Express + TypeScript API (Firebase Admin + Email)
├── firebase/                                   # Firestore security rules, indexes & emulator config
├── .env.example                                # Environment variable template
├── .gitignore
├── AGENTS.md
└── README.md
```

## Quick Start

1. **Configure Environment Variables**
   - Copy `backend/.env.example` to `backend/.env` and fill in Firebase Admin + Email (SMTP or Resend) credentials.
   - Copy `frontend/.env.example` to `frontend/.env.local` and fill in your Firebase Web config.
2. **Install Dependencies**
   ```powershell
   cd backend; npm install
   cd ..\frontend; npm install
   ```
3. **Run Development Servers**
   ```powershell
   # Terminal 1 (Backend API on http://localhost:4000)
   cd backend; npm run dev

   # Terminal 2 (Frontend SPA on http://localhost:5173)
   cd frontend; npm run dev
   ```
4. **Run Automated Tests**
   ```powershell
   cd backend; npm test
   cd ..\frontend; npm test
   ```
