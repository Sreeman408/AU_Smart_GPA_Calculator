from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from typing import List, Optional
import datetime

from .database import engine, Base, get_db
from .config import settings
from . import models, schemas, auth, ocr

# Initialize tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API for Annamalai University Smart GPA & OGPA Calculator"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----------------- AUTH ENDPOINTS -----------------

@app.post("/api/auth/register", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(
        (models.User.username == user.username) | (models.User.email == user.email)
    ).first()
    if db_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email already registered"
        )
    
    hashed_pw = auth.get_password_hash(user.password)
    new_user = models.User(
        username=user.username,
        email=user.email,
        hashed_password=hashed_pw
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@app.post("/api/auth/token", response_model=schemas.Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = auth.create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/api/auth/me", response_model=schemas.UserResponse)
def read_users_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# ----------------- OCR ENDPOINTS -----------------

@app.post("/api/ocr/upload", response_model=schemas.OCRExtractedData)
async def upload_result_image(file: UploadFile = File(...)):
    """
    Upload a result screenshot/PDF/scan. Uses OCR to extract semester grades.
    If OCR libraries are missing/fail, falls back to a highly realistic mock result.
    """
    try:
        contents = await file.read()
        extracted_data = ocr.extract_academic_details(contents, filename=file.filename)
        return extracted_data
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process image: {str(e)}"
        )


# ----------------- STUDENT & DASHBOARD ENDPOINTS -----------------

@app.get("/api/students", response_model=List[schemas.StudentResponse])
def get_students(db: Session = Depends(get_db)):
    """Fetch all students in database."""
    return db.query(models.Student).all()

@app.get("/api/students/{register_number}", response_model=schemas.StudentDetailResponse)
def get_student_details(register_number: str, db: Session = Depends(get_db)):
    """Fetch student detail profile including all semesters and courses."""
    student = db.query(models.Student).filter(models.Student.register_number == register_number).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with Register Number {register_number} not found"
        )
    return student

@app.post("/api/students", response_model=schemas.StudentResponse)
def create_or_update_student(student_data: schemas.StudentCreate, db: Session = Depends(get_db)):
    """Create a new student or update an existing one."""
    student = db.query(models.Student).filter(models.Student.register_number == student_data.register_number).first()
    if student:
        # Update existing student metadata
        student.name = student_data.name
        student.programme = student_data.programme
        student.faculty = student_data.faculty
        student.student_type = student_data.student_type
    else:
        # Create new student profile
        student = models.Student(
            name=student_data.name,
            register_number=student_data.register_number,
            programme=student_data.programme,
            faculty=student_data.faculty,
            student_type=student_data.student_type
        )
        db.add(student)
    
    db.commit()
    db.refresh(student)
    return student

@app.post("/api/students/{register_number}/semesters", response_model=schemas.SemesterResponse)
def save_semester_data(
    register_number: str, 
    semester_data: schemas.SemesterCreate, 
    db: Session = Depends(get_db)
):
    """
    Save or overwrite a student's semester marksheet.
    Recalculates GPA locally before writing to database.
    """
    student = db.query(models.Student).filter(models.Student.register_number == register_number).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile must be created first before saving semesters"
        )

    # Delete existing semester of same number for this student if it exists (Overwrite support)
    existing_sem = db.query(models.Semester).filter(
        models.Semester.student_id == student.id,
        models.Semester.semester_number == semester_data.semester_number
    ).first()
    if existing_sem:
        db.delete(existing_sem)
        db.commit()

    # Recalculate GPA on the server side to verify request data integrity
    total_credits = 0.0
    total_points = 0.0
    for c in semester_data.courses:
        # Credits verification formula
        c.credits_earned = c.credit_hours * c.grade_point
        total_credits += c.credit_hours
        total_points += c.credits_earned

    gpa = (total_points / total_credits) if total_credits > 0 else 0.0

    # Write new semester data
    db_sem = models.Semester(
        student_id=student.id,
        semester_number=semester_data.semester_number,
        exam_month_year=semester_data.exam_month_year,
        gpa=round(gpa, 2),
        total_credits=total_credits,
        total_points=total_points,
        ocr_confidence=semester_data.ocr_confidence
    )
    db.add(db_sem)
    db.commit()
    db.refresh(db_sem)

    # Write corresponding courses
    for c in semester_data.courses:
        db_course = models.Course(
            semester_id=db_sem.id,
            course_code=c.course_code,
            course_name=c.course_name,
            credit_hours=c.credit_hours,
            grade_point=c.grade_point,
            credits_earned=c.credits_earned,
            letter_grade=c.letter_grade,
            result_status=c.result_status,
            is_supplementary=c.is_supplementary
        )
        db.add(db_course)
    
    db.commit()
    db.refresh(db_sem)
    return db_sem

@app.delete("/api/students/{register_number}")
def delete_student(register_number: str, db: Session = Depends(get_db)):
    """Delete a student and all related semesters/courses."""
    student = db.query(models.Student).filter(models.Student.register_number == register_number).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with Register Number {register_number} not found"
        )
    db.delete(student)
    db.commit()
    return {"message": f"Successfully deleted student profile {register_number}"}

@app.delete("/api/students/{register_number}/semesters/{semester_number}")
def delete_semester(register_number: str, semester_number: int, db: Session = Depends(get_db)):
    """Delete a specific semester for a student."""
    student = db.query(models.Student).filter(models.Student.register_number == register_number).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found"
        )
    
    semester = db.query(models.Semester).filter(
        models.Semester.student_id == student.id,
        models.Semester.semester_number == semester_number
    ).first()
    
    if not semester:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Semester {semester_number} not found for student {register_number}"
        )
    
    db.delete(semester)
    db.commit()
    return {"message": f"Successfully deleted Semester {semester_number} for student {register_number}"}
