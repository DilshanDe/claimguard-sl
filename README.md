# ClaimGuard SL

Proactive construction claim management for the Engineer, built on the standard conditions of contract **CIDA 2007 (SBD 02)** and the **RIBA Plan of Work 2020**.

The app turns the checklist and action plan flow (Figure 2) from the IRC 2026 paper *"The Proactive Approach of the Engineer's Claim Management under the Standard Conditions of Contract CIDA 2007 – SBD 02"* (Paper ID 469, KDU) into a working web system, the "digital dashboard" the paper lists as future work.

## Features

| Area | What it does |
| --- | --- |
| Projects | RIBA stage 0–7 tracker, Table 1 traditional-stage mapping, team with Engineer / Employer / Contractor roles |
| Checklist wizard | Figure 2 flow: pick stage → walk each check → clarification (SBD 02 clauses + case studies) → activities → stage action plan |
| Master plan | All stage plans combined into one project plan, exported as PDF |
| Claim register | Log claim events, notice deadline from the shortest clause time-bar (default 28 days), status flow, Engineer's determination (Cl. 3.4), documents, history |
| Time-bar alerts | Daily job at 08:00 (Asia/Colombo) sends reminders 7, 3, 1 and 0 days before the notice deadline, then marks the claim Time-barred; in-app and email |
| Dashboard | Claims per RIBA stage compared with the paper's Table 2 baseline (38% pre-contract / 62% post-contract), open claims, EOT and cost |
| Case study library | The paper's 20 case studies (Sri Lanka and Oman), searchable by stage, clause and country; add your own |
| SBD 02 clauses | Clause list with editable titles and time-bars |

## Tech stack

- **Server:** Node.js, Express 5, MongoDB with Mongoose, JWT auth, Multer, node-cron, Nodemailer, Cloudinary (optional)
- **Client:** React 19, Vite, Tailwind CSS 4, React Router, Recharts, jsPDF

## Folder structure

```
claimguard-sl/
├── server/          Express API
│   ├── src/
│   │   ├── config/        MongoDB connection
│   │   ├── controllers/   auth, projects, plans, claims, stats, notifications, reference data
│   │   ├── jobs/          daily deadline alerts
│   │   ├── middleware/    auth, roles, uploads, errors
│   │   ├── models/        9 Mongoose models
│   │   ├── routes/
│   │   ├── seed/          RIBA stages, clauses, case studies from the paper
│   │   └── utils/         time-bar, project access, notifications, file storage
│   └── tests/
└── client/          React app
    └── src/
        ├── api/  components/  context/  pages/  utils/
```

## Getting started (Windows / PowerShell)

Requirements: Node.js 20+, and MongoDB (local Community Server or a free Atlas cluster).

### 1. Server

```powershell
cd server
npm install
Copy-Item .env.example .env
# edit .env: MONGO_URI, JWT_SECRET (and optional mail / Cloudinary)
npm run seed
npm run dev
```

The API runs on http://localhost:5000. `npm run seed` loads the RIBA stages, clauses, the paper's 20 case studies, starter checks and a demo user:

- **engineer@claimguard.lk / Password123**

### 2. Client

In a second terminal:

```powershell
cd client
npm install
npm run dev
```

Open http://localhost:5173. In development Vite forwards `/api` to the server, so no client `.env` is needed.

## Tests

```powershell
cd server
npm test
```

Unit and route tests run without a database. The full API flow test runs when a test database is given:

```powershell
$env:MONGO_URI_TEST="mongodb://127.0.0.1:27017/claimguard_test"; npm test
```

## Roles

| Action | Engineer | Contractor | Employer |
| --- | --- | --- | --- |
| Create project, add members | ✓ | | |
| Checklist wizard and action plans | ✓ | view | view |
| Log claim event | ✓ | ✓ | |
| Submit notice / particulars | ✓ | ✓ | |
| Determination, agree / dispute | ✓ | | |
| Upload documents | ✓ | ✓ | |
| Edit clause time-bars, add case studies | ✓ | | |

Admin accounts can't be self-registered; set `role: "admin"` in the database if needed.

## Data to confirm

- **Clause titles and time-bars.** SBD 02 numbering differs from FIDIC 1999, so only the titles named in the paper are filled in (3.1, 3.4, 8.4). The rest are marked "TBC". Confirm them against the CIDA SBD 02 document and edit them on the *SBD 02 clauses* page.
- **Checks.** The paper's full list of 98 checks is not in the paper text. The seed creates one starter check per case study (20). Replace `server/src/seed` data with the full list from the authors when available.

## Deployment

- **API (Render):** root directory `server`, build `npm install`, start `npm start`, add the `.env` values. Set `CLIENT_URL` to the client URL.
- **Client (Vercel):** root directory `client`, framework Vite, set `VITE_API_URL=https://<api-host>/api`, and add a rewrite of all routes to `/index.html`.
- **Sleeping hosts:** call `GET /api/jobs/check-deadlines` daily from cron-job.org with header `x-job-secret: <JOB_SECRET>`.
- **Single host:** build the client (`npm run build` in `client`) and set `SERVE_CLIENT=true` on the server.

## Reference

W.H.A. Dilshika, R.M.M.Y. Ranaweera and L.P. Jayawardena, "The Proactive Approach of the Engineer's Claim Management under the Standard Conditions of Contract CIDA 2007 – SBD 02", IRC 2026, Paper ID 469, General Sir John Kotelawala Defence University.

## Author

P.L.D. De Silva · [github.com/DilshanDe](https://github.com/DilshanDe)

License: MIT
