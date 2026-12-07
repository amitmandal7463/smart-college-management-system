# Smart College Notification & Announcement Management System

A role-based college portal for announcements, compulsory work, attendance and absent appeals, midterm marks and exam sheets, exam seating, and in-app alerts.

## Architecture and technology

- **Frontend:** React 19, Vite, React Router, Axios, Tailwind CSS 4, and Lucide icons.
- **Backend:** Node.js, Express 5 REST API, Sequelize 6, and Sequelize CLI migrations/seeders.
- **Database:** Oracle MySQL 8.0, database `smart_college_db`.
- **Security and uploads:** JWT authentication, bcrypt password hashing, server-side role/ownership checks, Helmet, and private Multer-managed uploads (PDF/JPG/PNG, maximum 5 MB).
- **Notifications:** In-app notification records and dispatch logs. SMTP and mock channels are configured separately when those integrations are enabled.

The frontend runs on `http://localhost:5173`; the API defaults to `http://localhost:5000/api`.

## Local setup

### Prerequisites

- Node.js 20.19+ (or 22.12+) and npm.
- Oracle MySQL Server 8.0 running locally, with a MySQL account allowed to create/use `smart_college_db`.
- Do not use XAMPP MySQL or the unrelated `school_db` database.

### 1. Configure and install the backend

From the repository root, in PowerShell:

```powershell
Set-Location backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` locally and set `DB_HOST=127.0.0.1`, your MySQL user, `DB_PASSWORD`, and a local-only `DEMO_PASSWORD` before seeding. Keep this file private; it is ignored by Git. The example uses placeholders and targets only the `smart_college_db` schema.

The backend environment variables are:

| Variable | Purpose |
| --- | --- |
| `PORT` | Express listening port (default `5000`) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | MySQL-compatible database connection; use `smart_college_db` |
| `DB_SSL` | Set to `true` to require validated TLS (including TLS 1.2+) for TiDB Cloud |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Signing key and token lifetime |
| `DEMO_PASSWORD` | Local-only password used by the demo seeder; never use or seed demo accounts in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional SMTP delivery configuration |
| `CORS_ORIGIN` | Allowed frontend origin (defaults to `http://localhost:5173`) |

Create only the project database on Oracle MySQL. The `-p` option prompts for the root password; it does not put the password in the command:

```powershell
mysql -h 127.0.0.1 -P 3306 -u root -p -e "CREATE DATABASE IF NOT EXISTS smart_college_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Do not substitute another MySQL service or database.

Create the schema and seed demo accounts. The latest migrations add the official college name to existing user records using a default value, so the migration is safe for already-seeded data:

```powershell
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all
```

Place `@@TNP Data Format  LNCTE CSE 2024-2028 Batch (Responses)@@.xlsx` in the project root and run this import to add/update CSE students from its `Form Responses 1` and `Sheet1` worksheets:

```powershell
npm run import:students --prefix backend
```

The importer verifies the active database is MySQL 8.0 `smart_college_db`, validates enrollment numbers and email uniqueness, and applies the import in one transaction. Each imported student's initial password is their enrollment number. Students can sign in with their enrollment number, password, and an email address; a successful sign-in updates the student's email if it is not already in use.

Start the API:

```powershell
npm run dev
```

Verify database connectivity at `http://localhost:5000/api/health`. A healthy response is:

```json
{ "status": "ok", "database": "connected" }
```

### 2. Configure and start the frontend

In a second terminal from the repository root:

```powershell
Set-Location frontend
npm install
Copy-Item .env.example .env
npm run dev
```

`frontend/.env` should contain `VITE_API_URL=http://localhost:5000/api`. Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

Frontend quality checks:

```powershell
npm run lint
npm run build
```

## Render and Vercel deployment

1. Push the repository to GitHub. Do not commit `.env` files; the checked-in `.env.example` files contain placeholders only.
2. Create a Render Web Service with the root directory set to `backend`, build command `npm install`, and start command `npm start`. Set `PORT` (Render supplies this), database connection variables (`DB_HOST`, `DB_PORT`, `DB_NAME=smart_college_db`, `DB_USER`, `DB_PASSWORD`), `DB_SSL=true` for TiDB Cloud, a unique `JWT_SECRET`, and `CORS_ORIGIN` to the deployed Vercel origin. Set optional SMTP variables only when configured.
3. Configure the Render service to connect to the TiDB Cloud `smart_college_db` database with `DB_SSL=true`; do not run the seeders against a production database containing real college data.
4. Create a Vercel project with the root directory set to `frontend`, build command `npm run build`, and output directory `dist`. Set `VITE_API_URL` to the Render API base URL ending in `/api`, then redeploy.
5. `frontend/vercel.json` rewrites client-side routes to `index.html`. Verify the Render `/api/health` endpoint and reload a nested Vercel route after deployment.

## Demo accounts

Local seeded demo accounts use the `DEMO_PASSWORD` value from `backend/.env`; the development login chips prefill account IDs but never passwords. Students imported from the Excel file use their enrollment number as the initial password.

| Role | Email |
| --- | --- |
| Admin | `admin@smartcollege.test` |
| Faculty (CSE) | `faculty.cse@smartcollege.test` |
| Faculty (ECE) | `faculty.ece@smartcollege.test` |
| Mentor (CSE, section A) | `mentor.cse@smartcollege.test` |
| Seeded Student (before Excel import) | `student1@smartcollege.test` |
| Seeded Student (before Excel import) | `student2@smartcollege.test` |
| Seeded Student (before Excel import) | `student3@smartcollege.test` |
| Parent (linked to student 1) | `parent1@smartcollege.test` |
| Parent (linked to student 2) | `parent2@smartcollege.test` |

After importing, use a student's enrollment number as both the login ID and initial password; the email entered at login is saved to that student account when available. Never run the demo seeder or use demo accounts in a production environment.

## Account activation and password policy

There is no public signup. An admin must first create student and parent records. A pre-enrolled student or parent can then use **Activate College Account** on the login page with the registered email and the student's enrollment number; parent activation checks the linked student's enrollment number. The college name is fixed to **Lakshmi Narain College of Technology Excellence (LNCTE), Bhopal**. Activation requires a password with at least 8 characters, including uppercase, lowercase, a number, and a supported special character. All signed-in roles can change their password from their dashboard.

## Feature overview

- **Authentication and access control:** JWT login, pre-enrolled student/parent account activation, protected role dashboards, password changes, and backend-enforced RBAC and ownership.
- **Admin management:** Departments, subjects, users, exam seating allocation, and academic overview.
- **Notices and holidays:** Department-scoped notices, private attachments, and holiday calendar.
- **Compulsory work:** Create assignments, acknowledge as a student, and review department progress.
- **Attendance and appeals:** Faculty attendance entry; student appeals with screenshot proof; mentor/admin review.
- **Midterm academics:** Faculty marks entry and exam-sheet uploads; students and parents have scoped read-only views.
- **Exam seating:** Admin single or bulk assignments with duplicate student/room-seat conflict checks; student/parent seat tickets.
- **Notifications and audit trail:** In-app alerts, unread/read actions, and dispatch logs available to admins and mentors.

Uploaded files are accessed through authenticated, audience-checked API routes rather than public static file serving.
