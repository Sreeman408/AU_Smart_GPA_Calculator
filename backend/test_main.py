# Test suite for backend OCR parser
from app.ocr import parse_course_row, extract_metadata_heuristics

def test_parse_course_row():
    # Test valid regular course row
    row = "18CSPC501 Computer Networks 4.0 9.0 36.0 A PASS"
    data = parse_course_row(row)
    assert data is not None
    assert data["course_code"] == "18CSPC501"
    assert data["credit_hours"] == 4.0
    assert data["grade_point"] == 9.0
    assert data["credits_earned"] == 36.0
    assert data["letter_grade"] == "A"
    assert data["result_status"] == "PASS"

    # Test automatic correction for credits discrepancy (OCR read error)
    row_discrepancy = "18CSPC501 Computer Networks 4.0 9.0 12.0 A PASS"
    data_disc = parse_course_row(row_discrepancy)
    assert data_disc is not None
    assert data_disc["credits_earned"] == 36.0  # Recalculated!

    # Test arrear grade
    row_fail = "18BSPC203 Basic Electrical Engineering 3.0 0.0 0.0 RA FAIL"
    data_fail = parse_course_row(row_fail)
    assert data_fail is not None
    assert data_fail["grade_point"] == 0.0
    assert data_fail["letter_grade"] == "RA"
    assert data_fail["result_status"] == "FAIL"

def test_extract_metadata():
    lines = [
        "ANNAMALAI UNIVERSITY",
        "FACULTY OF ENGINEERING & TECHNOLOGY",
        "Name: RAMANATHAN S",
        "Register No: 180401023",
        "Programme: B.E. Computer Science and Engineering",
        "Semester: 5",
        "Date of Exam: NOV 2025"
    ]
    meta = extract_metadata_heuristics(lines)
    assert meta["student_name"] == "RAMANATHAN S"
    assert meta["register_number"] == "180401023"
    assert meta["semester_number"] == 5
    assert meta["exam_month_year"] == "NOV 2025"
