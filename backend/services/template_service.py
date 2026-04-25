import jinja2
import os
from models.resume import ResumeData
from services.latex_service import escape_dict, escape_list, escape_latex, html_to_safe_latex

TEMPLATES_DIR = os.path.join(os.path.dirname(__file__), "..", "templates")

# Custom Jinja2 environment with LaTeX-safe delimiters
latex_env = jinja2.Environment(
    block_start_string=r"\BLOCK{",
    block_end_string="}",
    variable_start_string=r"\VAR{",
    variable_end_string="}",
    comment_start_string=r"\#{",
    comment_end_string="}",
    line_statement_prefix="%%",
    line_comment_prefix="%#",
    trim_blocks=True,
    lstrip_blocks=True,
    autoescape=False,
    loader=jinja2.FileSystemLoader(TEMPLATES_DIR),
    keep_trailing_newline=True,
)

# Register escape filter
latex_env.filters["e"] = escape_latex


def _prepare_context(resume: ResumeData) -> dict:
    """Convert ResumeData to a dict and escape all LaTeX special chars."""
    raw = resume.model_dump()

    # Photo flag — actual image bytes are passed separately as extra_files
    raw["has_photo"] = bool(resume.personal.photo)

    # Escape personal fields
    raw["personal"] = escape_dict(raw["personal"])

    # Escape summary (may contain bold/italic HTML from canvas editor)
    raw["summary"] = html_to_safe_latex(raw.get("summary", ""))

    # Escape experience
    for exp in raw.get("experience", []):
        exp["title"]    = escape_latex(exp.get("title", ""))
        exp["company"]  = escape_latex(exp.get("company", ""))
        exp["location"] = escape_latex(exp.get("location", ""))
        exp["startDate"]= escape_latex(exp.get("startDate", ""))
        exp["endDate"]  = escape_latex(exp.get("endDate", ""))
        exp["bullets"]  = [html_to_safe_latex(b) for b in exp.get("bullets", [])]

    # Escape education
    for edu in raw.get("education", []):
        edu["degree"]      = escape_latex(edu.get("degree", ""))
        edu["institution"] = escape_latex(edu.get("institution", ""))
        edu["location"]    = escape_latex(edu.get("location", ""))
        edu["startDate"]   = escape_latex(edu.get("startDate", ""))
        edu["endDate"]     = escape_latex(edu.get("endDate", ""))
        edu["gpa"]         = escape_latex(edu.get("gpa", ""))
        edu["honors"]      = escape_latex(edu.get("honors", ""))

    # Escape skills
    skills = raw.get("skills", {})
    for key in skills:
        skills[key] = [escape_latex(s) for s in skills.get(key, [])]

    # Escape projects
    for proj in raw.get("projects", []):
        proj["name"]        = escape_latex(proj.get("name", ""))
        proj["description"] = escape_latex(proj.get("description", ""))
        proj["tech"]        = [escape_latex(t) for t in proj.get("tech", [])]
        proj["link"]        = escape_latex(proj.get("link", ""))
        proj["bullets"]     = [html_to_safe_latex(b) for b in proj.get("bullets", [])]

    # Escape certifications
    for cert in raw.get("certifications", []):
        cert["name"]   = escape_latex(cert.get("name", ""))
        cert["issuer"] = escape_latex(cert.get("issuer", ""))
        cert["date"]   = escape_latex(cert.get("date", ""))
        cert["link"]   = escape_latex(cert.get("link", ""))

    # Escape achievements
    for ach in raw.get("achievements", []):
        ach["title"]       = escape_latex(ach.get("title", ""))
        ach["issuer"]      = escape_latex(ach.get("issuer", ""))
        ach["date"]        = escape_latex(ach.get("date", ""))
        ach["description"] = escape_latex(ach.get("description", ""))

    return raw


def render_template(resume: ResumeData, template_name: str) -> str:
    """Render a .tex.jinja2 template with escaped resume data."""
    context = _prepare_context(resume)
    template_file = f"{template_name}.tex.jinja2"
    try:
        template = latex_env.get_template(template_file)
    except jinja2.TemplateNotFound:
        raise ValueError(f"Template '{template_name}' not found.")
    return template.render(**context)
