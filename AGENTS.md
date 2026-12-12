# WISH APP (Web-based Item Sharing Hub) — Agent Instructions

## Overview
**WISH APP (Web-based Item Sharing Hub)** is an Exchange Gift Application for celebrations (e.g., Secret Santa, holidays, birthdays, and group gift exchanges) consisting of:
- `frontend/`: React + Vite + TypeScript + Tailwind CSS web application
- `backend/`: Node.js + Express + TypeScript API (Firebase Admin + SMTP/Resend email + atomic Secret Santa derangement)
- `firebase/`: Firestore deny-by-default security rules, indexes, and local emulator configuration

## AI Skills
Project-level skills live in `.agents/skills/`:
- **Universal Dev Orchestrator**: `.agents/skills/universal-dev-orchestrator/SKILL.md`
  Use this skill for planning, TDD, implementation, code review, verification, database/security work, and multi-agent orchestration.

## Repository Conventions
- **Secrets**: Never commit `.env` files, service account keys, or API secrets. Only commit `.env.example` templates.
- **Privacy & Security**: Protect participant wishlists, gift exchange pairings (e.g., Secret Santa assignments), and user data with strict authorization checks.
- **Scope**: Keep application layers cleanly separated as the project structure is scaffolded.
