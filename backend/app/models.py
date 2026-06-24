import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    students = relationship("Student", back_populates="user")

class Student(Base):
    __tablename__ = "students"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    name = Column(String, nullable=False)
    register_number = Column(String, unique=True, index=True, nullable=False)
    programme = Column(String, nullable=True)
    faculty = Column(String, nullable=True)
    student_type = Column(String, default="Regular")  # Regular or Lateral Entry
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    user = relationship("User", back_populates="students")
    semesters = relationship("Semester", back_populates="student", cascade="all, delete-orphan")

class Semester(Base):
    __tablename__ = "semesters"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    semester_number = Column(Integer, nullable=False)
    exam_month_year = Column(String, nullable=True)
    gpa = Column(Float, default=0.0)
    total_credits = Column(Float, default=0.0)
    total_points = Column(Float, default=0.0)
    ocr_confidence = Column(Float, default=1.0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    student = relationship("Student", back_populates="semesters")
    courses = relationship("Course", back_populates="semester", cascade="all, delete-orphan")

class Course(Base):
    __tablename__ = "courses"
    
    id = Column(Integer, primary_key=True, index=True)
    semester_id = Column(Integer, ForeignKey("semesters.id"), nullable=False)
    course_code = Column(String, nullable=False)
    course_name = Column(String, nullable=False)
    credit_hours = Column(Float, nullable=False)
    grade_point = Column(Float, nullable=False)
    credits_earned = Column(Float, nullable=False)  # credit_hours * grade_point
    letter_grade = Column(String, nullable=False)   # S, A, B, C, D, E, RA, AB, W
    result_status = Column(String, nullable=False)  # PASS or FAIL
    is_supplementary = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    semester = relationship("Semester", back_populates="courses")
