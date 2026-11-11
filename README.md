# 🏆 Keshu Arena — Free Fire Tournament Platform

[![Next.js](https://img.shields.io/badge/Next.js-15.1.7-black?style=flat&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0.0-blue?style=flat&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8?style=flat&logo=tailwind-css)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ecf8e?style=flat&logo=supabase)](https://supabase.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.38-c5f74f?style=flat&logo=drizzle)](https://orm.drizzle.team/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?style=flat&logo=vercel)](https://vercel.com/)

A modern, production-grade Free Fire esports tournament platform built for Nepali esports organizer and YouTuber **@KeshuWithStory**. Powered by Next.js 15 (App Router), Supabase PostgreSQL, Drizzle ORM, and Tailwind CSS.

---

## ⚡ Features

- **🎮 Free Fire Aesthetic & Theme**: Fully themed with tactical dark UI (`#e65b3c` fiery orange, `#f5ca69` gold, `#202938` card background, `#327b67` emerald teal), custom esports typography (`DM Sans`, `Space Grotesk`, `Space Mono`), and smooth responsive layouts.
- **🛡️ Battle Royale & Clash Squad Support**:
  - **BR Mode**: Multi-map scoring across Bermuda, Purgatory, Kalahari, Alpine, and NeXTerra.
  - **CS Mode**: 4v4 knockout brackets with round tracking.
- **🔒 Secure Room Credential Gating**: Custom Room ID and Password are strictly protected and only revealed to teams with an **`approved`** registration status or verified admins.
- **⚡ Atomic Registration & Concurrency Control**: Prevents over-subscription past tournament slot limits using PostgreSQL row-level locking (`FOR UPDATE`) within Drizzle transactions.
- **💳 eSewa QR Payment Verification**: Upload transaction screenshots with an admin review queue (`Pending` $\rightarrow$ `Approved` $\rightarrow$ `Slot Assigned`).
- **🎯 Anti-Crasher Rapid UID Check-In Desk**: Instant in-game UID scanner/lookup to verify if players inside a custom room lobby belong to an approved roster, enabling fast moderation against room infiltrators.
- **📊 Real-Time Dynamic Leaderboard**: Live standings calculating placement points (official Free Fire point matrix: 12, 9, 8, 7, 6, 5, 4, 3, 2, 1) and kill points.
- **👥 Player Profiles & Squad Builder**: Save recurring duo/squad rosters for 1-click tournament registration.
- **🛠️ Dedicated Admin Ops Desk**:
  - Metric overview (active tournaments, total prize pool, revenue, pending reviews).
  - Room ID and password broadcaster.
  - eSewa payment proof review with 1-click approvals and slot assignment.
  - Rapid UID verification desk.
  - Multi-map score entry.

---

## 🏗️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15.1 (App Router, Server & Client Components) |
| **Runtime / UI** | React 19 LTS, TypeScript 5.7 |
| **Styling** | Tailwind CSS 3.4, Radix UI Primitives, Lucide Icons |
| **State & Data Fetching** | TanStack React Query v5 |
| **Database** | Supabase PostgreSQL (Transaction Pooler port 6543) |
| **ORM** | Drizzle ORM + `postgres.js` |
| **Auth** | Supabase Auth (`@supabase/ssr`) with role-based access |
| **Storage** | Supabase Storage (`payment-proofs`, `esewa-qr`) |
| **Deployment** | Vercel Serverless / Edge Functions |

---

## 📁 Repository Structure

```
├── app/
│   ├── layout.tsx                              # Root layout (Theme, AuthProvider, Navbar, Footer, Toaster)
│   ├── globals.css                             # Tailwind styling & Free Fire CSS tokens
│   ├── page.tsx                                # Home & Tournament Feed
│   ├── not-found.tsx                           # Free Fire themed 404 page
│   ├── tournaments/
│   │   └── [id]/page.tsx                       # Tournament Details, Rules, Leaderboard & Registration Modal
│   ├── my-tournaments/page.tsx                 # Registrations, private Room ID/Pass reveal, eSewa proof upload
│   ├── profile/page.tsx                        # Player profile (IGN, UID, Phone/WhatsApp, Squad Builder)
│   ├── admin/page.tsx                          # Admin Ops Desk (Rooms, Payments, UID Check-In, Scoring)
│   ├── auth/                                   # Authentication pages (Sign In / Sign Up)
│   └── api/                                    # 22 Next.js App Router Route Handlers
├── components/
│   ├── auth-modal.tsx                          # Free Fire themed login/signup dialog
│   ├── auth-provider.tsx                       # Supabase auth context provider
│   ├── navbar.tsx                              # Responsive navbar with user profile dropdown
│   ├── footer.tsx                              # Site footer
│   └── ui/                                     # 48+ Radix UI / shadcn components
├── lib/
│   ├── auth.ts                                 # Server auth helpers & admin verification
│   ├── tournament-service.ts                   # Serialization, credential sanitization & leaderboard logic
│   ├── utils.ts                                # Currency (NPR en-IN), date formatters, cn
│   ├── db/
│   │   ├── index.ts                            # Drizzle ORM client (Supabase transaction pooler port 6543)
│   │   └── schema.ts                           # PostgreSQL database schema definitions
│   └── supabase/                               # Supabase browser, server & admin clients
├── scripts/
│   └── seed.ts                                 # Database seeder with sample tournaments & maps
├── public/                                     # Static assets (logo.svg, favicon.svg, robots.txt)
├── .env.example                                # Supabase, Vercel & Admin environment variables
├── drizzle.config.ts                           # Drizzle Kit configuration
└── next.config.ts                              # Next.js configuration
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** 20+ (Node 24 recommended)
- **pnpm** 9+ (`npm install -g pnpm`)
- A **Supabase** account ([supabase.com](https://supabase.com))

### 2. Clone the Repository
```bash
git clone https://github.com/abdulhadinp/Keshu-Arena.git
cd Keshu-Arena
```

### 3. Install Dependencies
```bash
pnpm install
```

### 4. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Fill in your Supabase project keys:
```env
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOi..."
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOi..."

# Supabase Transaction Pooler URL (Port 6543, prepare: false)
DATABASE_URL="postgresql://postgres.[REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"

# Admin email whitelist
ADMIN_EMAIL="admin@keshuwithstory.com"
```

### 5. Push Database Schema & Seed Data
Push all schemas to your Supabase PostgreSQL database:
```bash
pnpm run db:push
```

Seed initial tournaments and maps:
```bash
pnpm run db:seed
```

### 6. Start the Development Server
```bash
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🗄️ Database Schemas

- **`tournaments`**: Title, mode (`BR`/`CS`), team size (1/2/4), entry fee (NPR), max slots, schedule, rules, and encrypted room credentials.
- **`tournament_maps`**: Map rotation (Bermuda, Purgatory, Alpine, etc.), start times, status, and individual map room details.
- **`tournament_registrations`**: Team name, captain UID/IGN, contact phone, roster JSON, eSewa payment proof asset ID, assigned slot, and review status.
- **`map_results`**: Team placements, kills, placement points, kill points, and total score per match.
- **`tournament_check_ins`**: Fast UID verification log for physical or in-lobby check-ins.
- **`player_profiles`**: Free Fire in-game name (IGN), UID, contact info, bio, and lifetime stats.
- **`player_teams`**: Reusable squad rosters for quick registration.
- **`upload_assets`**: File metadata tracking for payment screenshots and eSewa QR codes.

---

## ☁️ Deployment on Vercel

1. Push your changes to GitHub:
   ```bash
   git push origin main
   ```
2. Import the repository in the [Vercel Dashboard](https://vercel.com/new).
3. In **Settings $\rightarrow$ Environment Variables**, add the variables from `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `DATABASE_URL`
   - `ADMIN_EMAIL`
4. Click **Deploy**. Vercel will automatically optimize your pages and route handlers for serverless execution.

---

## 📄 License

Built for **@KeshuWithStory** Community Tournaments. All rights reserved.
