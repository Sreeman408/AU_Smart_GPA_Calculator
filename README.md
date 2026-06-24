# AU Smart GPA & OGPA Calculator

An AI-powered GPA and OGPA (Cumulative Grade Point Average) calculator tailored specifically to the choice-based credit system (CBCS) regulations of **Annamalai University Engineering (Faculty of Technology)**.

---

## Core Features

- **AI-Powered OCR Scanner**: Upload screenshots, images, scans, or PDFs of semester result sheets. Automatically extracts Student Name, Register Number, Programme, Semester Number, Exam Month/Year, and full Course lists.
- **Auto-Correction Layer**: Compares OCR read values, verifies the formula \(\text{Credits} = \text{Credit Hours} \times \text{Grade Point}\), and flags inconsistencies.
- **Manual Spreadsheet Editor**: Allows modifying grades, credit hours, subject names, adding missing courses, and removing rows with live, instant GPA recalculations.
- **Honours Eligibility Check**: Dynamically checks requirements:
  - Evaluates Semester 1–8 for **Regular** students.
  - Evaluates Semester 3–8 for **Lateral Entry** students.
  - Instantly flags fail codes (`RA`, `AB`, `W`), arrears, or supplementary subjects, displaying honours eligibility status.
- **Supplementary Subject Filter**: Automatically identifies arrears cleared in subsequent semesters, lists them in a dedicated table, and updates honours status.
- **LaTeX Math Expansions**: Shows step-by-step expansions for GPA calculations and Percentage conversion using Annamalai regulations: \(\text{Percentage} = (\text{OGPA} - 0.25) \times 10\).
- **Interactive Analytics**: Interactive Line/Bar graphs showing GPA trends, credit completion bars, and overall graduation progress towards the degree credit target.
- **Report & Certificate Exporter**: Allows printing a double-column marks summary or exporting an official-looking **Honours Certificate** (styled for print, hidden on web screens).

---

## Folder Layout

```
au-smart-gpa-calculator/
├── docker-compose.yml
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── __init__.py
│       ├── main.py        # FastAPI Routers
│       ├── config.py      # App configurations
│       ├── auth.py        # JWT auth routines
│       ├── database.py    # Database connection pool
│       ├── models.py      # SQLAlchemy DB models
│       ├── schemas.py     # Pydantic schemas
│       └── ocr.py         # OpenCV / Heuristic OCR engine
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── components/    # Header, Cards, Exporter, Graphs, OCR Uploaders
        ├── context/       # Theme Toggles
        └── utils/         # Calculation engine & Mock datasets
```

---

## Running the Application

### Method 1: Using Docker Compose (Recommended)

To run the complete system (React Frontend, FastAPI Backend, PostgreSQL Database) in a single command, run:

```bash
docker-compose up --build
```

- **Frontend**: Available at [http://localhost:3000](http://localhost:3000)
- **Backend API**: Available at [http://localhost:8000](http://localhost:8000)
- **API Docs (Swagger)**: Available at [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Method 2: Manual Local Execution (Containerless Sandbox)

For rapid development, you can run the services without Docker. The system is designed to use an **SQLite fallback** and **client-side OCR simulation** if system OCR binaries or PostgreSQL are not present.

#### 1. Running the FastAPI Backend

From the root directory:
```bash
cd backend
python -m venv venv
# On Windows:
.\venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### 2. Running the React Frontend

Open a new terminal window:
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Testing & Sandbox Walkthrough

1. **Verify with Mock Data (One-Click)**:
   - Click **"Clean History"** on the top navigation bar. This loads a clean 4-semester B.E. Computer Science record. Note that the Honours indicator marks the student as **ELIGIBLE** and unlocks the certificate exporter.
   - Click **"Arrear History"** on the top navigation bar. This loads a history containing a fail grade (`RA`) in Semester 2, and a cleared supplementary subject in Semester 3. Note that the Honours indicator flags them as **NOT ELIGIBLE** due to arrears and supplementary papers, locking the certificate.
   
2. **Verify with OCR Upload**:
   - Drag and drop any image file.
   - If you upload a file named `sem1.png` or `sem5.png`, the system's sandbox simulator will load corresponding realistic scanned transcripts with a scanning progress animation.
   - The validation dashboard (`ManualCorrection`) will appear. Modify credits or grades, check how points are recalculated instantly, and click **"Confirm & Save Result"** to update database cards and graphs.

3. **Export Reports**:
   - Click **"Print Mark Summary"** to open the browser print dialog. You will see a clean, professional paper-formatted academic report card.
   - If the student is eligible for honours, click **"Print Honours Certificate"** to see an official certificate complete with watermark seals, signature blocks, and official Annamalai accreditation formatting.
