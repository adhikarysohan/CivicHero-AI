# CivicHero AI

CivicHero AI is a **production-ready, highly scalable hyperlocal community problem-solving application** designed to help millions of citizens report, track, and resolve municipal infrastructure issues (such as potholes, water leaks, and illegal dumping) in real-time.

---

## 🏗️ System Architecture & Diagram

```
                 [ CITIZEN / VOLUNTEER CLIENTS ]
                               │
               (HTTPS / SPA - React & Tailwind)
                               │
                               ▼
                        [ Reverse Proxy ] (Nginx / Cloud Run)
                               │
         ┌─────────────────────┴─────────────────────┐
         ▼                                           ▼
  [ REST API Gateway ]                      [ Static File Server ]
 (Express.js / Node / server.ts)              (Compiled dist SPA)
         │
         ├──────────────────────┬──────────────────────┐
         ▼                      ▼                      ▼
  [ Gemini AI Pipeline ]  [ Live Memory DB ]  [ Geocoding Engine ]
  (gemini-2.5-flash)     (JSON File Storage)  (Coordinate Matrix)
```

---

## 🧬 Technology Stack Matrix

### Frontend Portal
- **Framework:** React 19 / TypeScript 5.8
- **Styling:** Tailwind CSS v4 & Lucide Icons
- **Performance:** Dynamic single-view state machine with polling updates

### Backend Services
- **Environment:** Node.js 22 (supports native TypeScript type stripping)
- **Framework:** Express.js (REST controllers)
- **Database System:** Persistent local JSON storage (`/data/issues.json`) with automated pre-seeded active civic events
- **AI Core Integration:** `@google/genai` (utilizing real-time `gemini-2.5-flash` model inference for visual analysis, description generation, and chat copilots)

---

## 🚀 Key Production Capabilities

1. **AI Diagnostics Pipeline**
   - Direct image integration through `gemini-2.5-flash`. On image upload, the model runs structural safety reviews, auto-draftingtitles, categories, severities, and priority scores.
   - Falls back gracefully to automated metadata regex heuristics in case of missing API credentials, ensuring seamless user experiences.

2. **Hyperlocal Duplicate Detection Heuristics**
   - Uses the Haversine formula to compute distance in meters between GPS coordinates.
   - Automatically merges and groups issues of the same category reported within a 120m radius, increasing trust confidence without duplicating work orders.

3. **Multi-User Simulation Stand**
   - Features a live Persona Switcher at the top of the header so municipal reviewers can toggle between:
     - **Citizen (Alex Rivera):** Reports issues, comments on cards, and redeems vouchers.
     - **Municipal Officer (Officer Bradley):** Reviews verifications, schedules contractor dispatch, and seals work orders as Completed.
     - **Volunteer Moderator (Sarah Jenkins):** Performs on-site checks to elevate trust scores.

4. **Gamification Engine & Reward Center**
   - Active users earn impact points. Positive verifications yield 150 points, while file inputs yield 300 points.
   - Points can be immediately redeemed in the **Eco Store** for municipal assets (such as weekly public transit passes, library late-fee waivers, or tree planting donations).

---

## 🛠️ Local Development & Scaling Instructions

### 1. Prerequisites
- Node.js >= 22.0.0
- NPM or PNPM

### 2. Configuration (`.env`)
Make sure to create a `.env` file in the root directory (based on `.env.example`):
```env
GEMINI_API_KEY="YOUR_ACTUAL_API_KEY"
APP_URL="http://localhost:3000"
```

### 3. Execution Commands
```bash
# Install package dependencies
npm install

# Run full-stack development server (runs Express API & Vite concurrently)
npm run dev

# Build optimized production assets
npm run build

# Start production full-stack container
npm run start
```

### Horizontal Scaling Plan for Millions of Reports
In a production cloud environment, the local storage structure is replaced with:
- **Database:** PostgreSQL with **PostGIS** extension for geospatial grid indexing (`GIST(location)`).
- **Caching & Sessions:** **Redis Cluster** for throttling API rate limits, tracking online volunteer counts, and holding active chat logs.
- **Assets Storage:** AWS S3 or MinIO Bucket for caching user-uploaded photos, serving optimized assets via Cloudflare CDN.
- **Background Dispatchers:** Spring Boot 3 / Celery worker threads to analyze image queues asynchronously.
