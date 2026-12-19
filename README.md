# Bloom — Cycle Tracker

A soft, simple menstrual wellness companion with EWMA-based cycle prediction, a spin-to-reveal phase wheel, daily check-ins, expanded diet ideas, Yoga & Self-Care guides, and educational resources.

No external AI services or AI API keys are required. The flower mascot is a pure inline SVG design element.

## Setup

```bash
npm install
cp .env.example .env.local
```

To connect a live Supabase project, add your credentials to `.env.local`:

```env
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

If these environment variables are not set, Bloom automatically runs with a local browser-storage fallback so the app can still be previewed and used on a single device.

## Run Locally

```bash
npm run dev
```

## Features

- **Cycle Tracking & Predictions**: Period logging, calendar view, EWMA cycle-length smoothing, and 4-cycle estimates.
- **Diet & Nourishment**: Breakfast, lunch, dinner, healthy snacks, fruits, dry fruits/nuts/seeds, and healthy drinks with strict Vegan/Vegetarian/Eggetarian/Non-vegetarian filtering and approximate per-serving estimates.
- **Yoga & Self-Care**: Phase-based and gentle restorative yoga poses, menstrual hygiene guides (pads, tampons/TSS, menstrual cups, period panties), and educational information on period cramps and common medicines.
- **Daily Check-in**: Log moods, physical symptoms, digestion, and lifestyle factors once per date, with editing, deletion, and History integration.
- **Accounts & Privacy**: Email/password sign-up and login (with optional phone number stored in user metadata), profile summary/edit view, Log Out, per-user state isolation, and transparent Privacy Policy & Terms & Conditions pages.

## Project Structure

```text
bloom-app/
├── src/
│   ├── App.jsx               # Main UI, cycle math, diet, yoga & care, check-ins, info pages
│   ├── Auth.jsx              # Sign up / Login screen
│   ├── main.jsx              # Entry point & auth session gate
│   └── services/supabase.js  # Real Supabase client with localStorage fallback
├── index.html
├── .env.example
├── vite.config.js
└── package.json
```

## Contact

**Aditi Pathania** — [aditipathania2401@gmail.com](mailto:aditipathania2401@gmail.com)
