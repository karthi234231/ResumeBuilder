from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional


class Personal(BaseModel):
    name: str
    email: str
    phone: str
    location: Optional[str] = ""
    linkedin: Optional[str] = ""
    github: Optional[str] = ""
    portfolio: Optional[str] = ""


class ExperienceEntry(BaseModel):
    title: str
    company: str
    location: Optional[str] = ""
    startDate: str
    endDate: Optional[str] = ""
    current: bool = False
    bullets: List[str] = []


class EducationEntry(BaseModel):
    degree: str
    institution: str
    location: Optional[str] = ""
    startDate: str
    endDate: Optional[str] = ""
    gpa: Optional[str] = ""
    honors: Optional[str] = ""


class Skills(BaseModel):
    languages: List[str] = []
    frameworks: List[str] = []
    tools: List[str] = []
    databases: List[str] = []
    cloud: List[str] = []


class ProjectEntry(BaseModel):
    name: str
    description: Optional[str] = ""
    tech: List[str] = []
    link: Optional[str] = ""
    bullets: List[str] = []


class CertificationEntry(BaseModel):
    name: str
    issuer: str
    date: Optional[str] = ""
    link: Optional[str] = ""


class ResumeData(BaseModel):
    personal: Personal
    summary: Optional[str] = ""
    experience: List[ExperienceEntry] = []
    education: List[EducationEntry] = []
    skills: Skills = Skills()
    projects: List[ProjectEntry] = []
    certifications: List[CertificationEntry] = []


class GenerateRequest(BaseModel):
    resume: ResumeData
    template: str = Field(default="modern", pattern="^(minimal|modern|classic)$")


class GenerateResponse(BaseModel):
    success: bool
    message: str
