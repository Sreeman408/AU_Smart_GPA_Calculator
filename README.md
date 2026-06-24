# Annamalai University B.E. GPA & OGPA Portal

A premium, standalone client-side website designed specifically for engineering students under the Faculty of Engineering and Technology (FET), Annamalai University.

---

## 🌟 Key Features

1. **Standalone & Zero Dependencies**: Built in pure vanilla HTML/CSS/JS, meaning you can double-click `index.html` to run it instantly in any web browser without installing Node.js, Docker, or packages.
2. **Interactive Student Profile**: Customize your Name, Register Number, Department, and Admission Type (Regular vs. Lateral Entry) live from the UI.
3. **AI OCR marksheets Scanning (Simulation)**: Drag and drop marksheet scans. The client-side simulator mimics binarization steps and parses grades.
4. **Formula Engine Validation**:
   - Automatically computes Semester GPA using: 
     $$\text{GPA} = \frac{\Sigma(\text{Credits} \times \text{GP})}{\Sigma\text{Credits}}$$
   - Automatically computes Cumulative OGPA using:
     $$\text{OGPA} = \frac{\Sigma(\text{Credits} \times \text{GP of all semesters})}{\Sigma(\text{Credits of all semesters})}$$
   - Converts OGPA to percentage: 
     $$\text{Percentage} = (\text{OGPA} - 0.25) \times 10$$
5. **Annamalai University Regulation Checks**:
   - Supports grade points: S (10), A (9), B (8), C (7), D (6), E (5), RA (0), AB (0), W (0).
   - Validates **Honours Degree Eligibility**: Verifies that the student has completed their degree with zero fail grades (RA, AB, W) and zero supplementary/arrear attempts. Regular students are checked for Semesters 1–8; Lateral Entry students are checked for Semesters 3–8.
6. **Dynamic Analytics Charts**: Line charts tracking GPA progression and bar charts tracking credit accumulation.
7. **Print Exporters**: Includes beautiful print formats for a formal B.E. Honours Certificate and Cumulative Transcript summary.

---

## 🚀 How to Run Locally

### Option A: Double-Click (Easiest)
Simply double-click [index.html](index.html) on your system to open the GPA calculator directly in your web browser.

### Option B: Local Server with Public Link
If you want to serve it locally and create a shareable secure URL, use the Python Cloudflare script:
```bash
python host_publicly.py
```
This will:
- Spin up a local Python web server on port `8000`.
- Spin up a secure Cloudflare Tunnel mapping to it.
- Output a live public `https://*.trycloudflare.com` URL in the console.

---

## 🌐 Deploying to GitHub Pages

Since the portal is fully client-side and requires no server-side database:
1. Push this repository to GitHub.
2. Open the repository's **Settings** tab.
3. Select **Pages** on the left menu.
4. Set the build source to **Deploy from a branch** and select `main` (root `/`), then click **Save**.
5. Your standalone GPA Calculator will be hosted live on GitHub's secure servers!
