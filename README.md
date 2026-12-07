# Smart Clinic Management System (Full-Stack Capstone)

A production-grade, full-stack **Smart Clinic Management System** built with **React (Vite)**, **Node.js / Express**, **PostgreSQL**, **Socket.io**, **Cloudinary**, and **node-cron**.

## Architecture Overview

- **Frontend:** React 18, Vite, React Router v6 (with Protected Role Guards), Socket.io Client, Responsive CSS Grid/Flexbox (Desktop 1440px, Tablet 768px, Mobile 375px), Interactive SVG Analytics Charts.
- **Backend:** Node.js, Express (`/api/v1/...`), JWT Authentication + bcrypt, Role-Based Access Control (Admin, Doctor, Patient), Helmet, Rate Limiting, Input Sanitization, OpenAPI/Swagger Docs (`/api-docs`), Health Check (`/api/health`).
- **Database:** Normalized PostgreSQL schema with **8 interrelated tables** (`users`, `doctors`, `patients`, `doctor_schedules`, `appointments`, `medical_records`, `lab_attachments`, `notifications`), foreign key constraints, indexes, and automated demo seeders.
- **Advanced Workflows:**
  1. **Real-Time WebSockets (`Socket.io`):** Instant live notifications when appointments are booked, confirmed, cancelled, or when prescriptions are issued.
  2. **Background Job Queue (`node-cron` + `Nodemailer`):** Automated hourly worker checking upcoming 24-hour appointments and dispatching patient reminders (plus a manual Admin trigger for live demos).
  3. **Cloud Media Storage (`Cloudinary` + `Multer`):** Upload and attach lab test results and radiology scans (PDF/Images) to patient appointments.

---

## Demo Credentials (Pre-seeded)

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@smartclinic.com` | `Admin@123` | View analytics dashboard, filter/paginate all appointments, manage doctors, trigger reminder worker |
| **Doctor** | `dr.sarah@smartclinic.com` | `Doctor@123` | Manage weekly schedule slots, confirm/complete appointments, write diagnoses & prescriptions |
| **Patient** | `ahmed.patient@smartclinic.com` | `Patient@123` | Search/filter doctors by specialty, book/cancel appointments, upload lab reports, view prescriptions |

---

## Quick Local Setup (5 Minutes)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Add your PostgreSQL DATABASE_URL (e.g., from Neon.tech or Supabase) in .env
npm install
npm run seed
npm run dev
```
- API Health Check: `http://localhost:5000/api/health`
- Interactive API Docs (Swagger): `http://localhost:5000/api-docs`

### 2. Run Automated Tests (16 Integration & Unit Tests)
```bash
cd backend
npm test
```

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
- Web App: `http://localhost:5173`

---

## Free Cloud Production Deployment (HTTPS)

1. **Database (Neon.tech):** Create a free PostgreSQL project on [Neon](https://neon.tech) and copy the connection string (`DATABASE_URL`).
2. **Backend (Render.com):** Create a new **Web Service** pointing to `backend/`, Build Command: `npm install`, Start Command: `npm start`, and add environment variables (`DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
3. **Frontend (Vercel.com):** Import the repo on [Vercel](https://vercel.com) with Root Directory `frontend/`, set `VITE_API_URL` to your Render HTTPS URL, and deploy.
