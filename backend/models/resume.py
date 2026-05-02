from pydantic import BaseModel, Field
from typing import List, Optional


class Personal(BaseModel):
    name: str
    email: str
    phone: str
    location: Optional[str] = ""
    linkedin: Optional[str] = ""
    github: Optional[str] = ""
    portfolio: Optional[str] = ""
    photo: Optional[str] = None   # base64 data-URL, stripped before LaTeX compilation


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


class AchievementEntry(BaseModel):
    title: str
    issuer: Optional[str] = ""
    date: Optional[str] = ""
    description: Optional[str] = ""


class ResumeData(BaseModel):
    personal: Personal
    summary: Optional[str] = ""
    experience: List[ExperienceEntry] = []
    education: List[EducationEntry] = []
    skills: Skills = Skills()
    projects: List[ProjectEntry] = []
    certifications: List[CertificationEntry] = []
    achievements: List[AchievementEntry] = []


class GenerateRequest(BaseModel):
    resume: ResumeData
    template: str = Field(
        default="modern",
        pattern="^(minimal|modern|classic|bold|academic|compact|elegant|executive|sharp|stellar|swiss|tech)$",
    )


class GenerateResponse(BaseModel):
    success: bool
    message: str
