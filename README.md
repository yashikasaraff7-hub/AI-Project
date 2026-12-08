# FormInsight AI — Intelligent Google Form Response Analysis & Reporting System

FormInsight AI is a full-stack AI-powered analytics and automation platform that collects, validates, categorises, analyses, and summarises student registration and feedback submissions from Google Forms using Google Sheets, Google Apps Script, Node.js/Express, React/Tailwind/Recharts, and the Google Gemini API.

---

## Folder Structure

```text
ai project/
├── apps-script/
│   ├── Code.gs                  # Google Apps Script onFormSubmit trigger, validation, retry & Sheets sync
│   └── appsscript.json          # Apps Script manifest & OAuth scopes
├── backend/
│   ├── .env.example             # Environment template (Gemini API Key, Google Sheets Service Account, Webhook Secret)
│   ├── package.json
│   └── src/
│       ├── config/env.js
│       ├── controllers/         # REST API controllers (responses, ai, integrations, analytics, automation, testing)
│       ├── data/                # Default prompt templates & clearly labelled sample dataset
│       ├── middleware/          # Error handler & Apps Script webhook secret verification
│       ├── routes/apiRoutes.js
│       ├── services/            # Gemini AI, Google Sheets API v4, Validation, Automation, Analytics, Testing
│       └── server.js
└── frontend/
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── api/client.js
        ├── components/          # Sidebar, TopBar, Badges, Modal
        ├── pages/               # All 10 functional application modules
        └── App.jsx
```

---

## 1. Starting the Backend

```bash
cd backend
cp .env.example .env
# Edit .env to add your GEMINI_API_KEY and Google Sheets Service Account credentials
npm install
npm run dev
```

Backend runs on `http://localhost:5001` (health check: `http://localhost:5001/api/health`).

---

## 2. Starting the Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:5001`.

---

## 3. Google Forms & Google Sheets API Setup

1. **Create a Google Form** with these 9 exact question titles:
   1. `Student Name`
   2. `Email Address`
   3. `Student ID`
   4. `Department`
   5. `Year of Study`
   6. `Registration Type`
   7. `Experience Rating` (Linear scale 1–5)
   8. `Student Feedback`
   9. `Suggestions for Improvement`
2. **Link to Google Sheets**: In Google Forms, go to **Responses → Link to Sheets** and copy the **Spreadsheet ID** from the sheet URL (`https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`).
3. **Create a Google Cloud Service Account**:
   - Enable the **Google Sheets API** in Google Cloud Console.
   - Create a Service Account and download its JSON key.
   - Share your Google Sheet with the Service Account email address as **Editor**.
   - Add `GOOGLE_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, and `GOOGLE_PRIVATE_KEY` (or `GOOGLE_CREDENTIALS_PATH`) in `backend/.env` or inside the **Google Form Integration** page in the UI.

---

## 4. Google Apps Script Automation Setup

1. Open the linked Google Sheet → **Extensions → Apps Script**.
2. Copy the contents of `apps-script/Code.gs` into `Code.gs`.
3. Open **Project Settings → Script Properties** and add:
   - `FORMINSIGHT_API_URL`: `https://<your-public-backend-url>/api/webhook/form-submit`
   - `WEBHOOK_SECRET`: must match `APPS_SCRIPT_WEBHOOK_SECRET` in `backend/.env`
4. Select `installFormSubmitTrigger` from the function dropdown and click **Run** once to attach the `onFormSubmit` trigger.

---

## 5. Google Gemini API Setup

1. Obtain an API key from Google AI Studio.
2. Add `GEMINI_API_KEY=your_key_here` to `backend/.env` (or configure it via the backend Integration Settings UI).
3. The Gemini API key is **never** exposed to frontend browser code—all AI calls execute securely through the Node.js backend.
