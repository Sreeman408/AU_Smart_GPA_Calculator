from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None

class UserBase(BaseModel):
    username: str
    email: str

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

class CourseBase(BaseModel):
    course_code: str
    course_name: str
    credit_hours: float
    grade_point: float
    credits_earned: float
    letter_grade: str
    result_status: str
    is_supplementary: bool = False

class CourseCreate(CourseBase):
    pass

class CourseResponse(CourseBase):
    id: int
    semester_id: int
    class Config:
        from_attributes = True

class SemesterBase(BaseModel):
    semester_number: int
    exam_month_year: Optional[str] = None
    gpa: float = 0.0
    total_credits: float = 0.0
    total_points: float = 0.0
    ocr_confidence: float = 1.0

class SemesterCreate(SemesterBase):
    courses: List[CourseCreate]

class SemesterResponse(SemesterBase):
    id: int
    student_id: int
    courses: List[CourseResponse]
    class Config:
        from_attributes = True

class StudentBase(BaseModel):
    name: str
    register_number: str
    programme: Optional[str] = None
    faculty: Optional[str] = None
    student_type: str = "Regular"

class StudentCreate(StudentBase):
    pass

class StudentResponse(StudentBase):
    id: int
    user_id: Optional[int] = None
    created_at: datetime
    class Config:
        from_attributes = True

class StudentDetailResponse(StudentResponse):
    semesters: List[SemesterResponse] = []
    class Config:
        from_attributes = True

class OCRExtractedData(BaseModel):
    student_name: Optional[str] = None
    register_number: Optional[str] = None
    programme: Optional[str] = None
    faculty: Optional[str] = None
    semester_number: Optional[int] = None
    exam_month_year: Optional[str] = None
    courses: List[CourseCreate] = []
    ocr_confidence: float = 1.0
    verification_required: bool = False
