{
  "id": "ResumeForge_Enterprise_MasterSpec_v2_10_10",
  "generated_on": "2026-05-01",
  "meta": {
    "output_format": "json",
    "explanations": 0,
    "binary_flags": 1,
    "depth": "max",
    "priority_enforced": 1,
    "enterprise_definition": {
      "users_supported": 100000,
      "p95_latency_ms": 2000,
      "uptime": 0.999,
      "fault_tolerant": 1,
      "multi_region": 1,
      "stateless_services": 1
    }
  },

  "priorities": {
    "phase_1": ["home_ats", "cover_letter"],
    "phase_2": ["latex_editor"],
    "phase_3": ["pdf_to_latex"]
  },

  "architecture": {
    "pattern": "microservices",
    "api_gateway": 1,
    "orchestration": "kubernetes",
    "regions": ["ap-south-1", "us-east-1"],
    "services": {
      "ats_service": { "enabled": 1, "stateless": 1 },
      "parsing_service": { "enabled": 1, "stateless": 1 },
      "latex_service": { "enabled": 1, "stateless": 1 },
      "ai_service": { "enabled": 1, "stateless": 1 },
      "export_service": { "enabled": 1, "stateless": 1 },
      "analytics_service": { "enabled": 1, "stateless": 1 }
    },
    "communication": {
      "sync": "rest",
      "async": "redis_streams"
    },
    "queue": {
      "system": "redis",
      "topics": ["latex_compile", "parse_resume", "ai_tasks"],
      "retry": 1,
      "dead_letter_queue": 1
    },
    "storage": {
      "primary_db": "postgres",
      "cache": "redis",
      "object_store": "s3",
      "cdn": 1
    },
    "scaling": {
      "horizontal": 1,
      "autoscaling": 1,
      "hpa_metrics": ["cpu", "memory", "queue_depth"]
    }
  },

  "home_ats": {
    "enabled": 1,
    "public": 1,
    "auth_required": 0,
    "latency_target_ms": 1500,
    "throughput_rps": 200,
    "pipeline": {
      "upload": {
        "formats": ["pdf", "docx"],
        "max_size_mb": 5,
        "validation": 1,
        "mime_check": 1
      },
      "extract": {
        "tool": "pymupdf",
        "fast_mode": 1
      },
      "segmentation": {
        "basic_layout": 1
      },
      "entity_extraction": {
        "skills": 1,
        "experience": 1,
        "education": 1
      },
      "scoring": {
        "rule_based": 1,
        "tfidf": 1,
        "embeddings": 1,
        "llm": 0
      },
      "output": {
        "score": 1,
        "issues_top3": 1,
        "missing_keywords": 1,
        "cta_redirect_builder": 1
      }
    },
    "api": {
      "endpoint": "/api/quick-ats",
      "method": "POST",
      "rate_limit_per_min": 60
    }
  },

  "latex_editor": {
    "enabled": 1,
    "editor": {
      "engine": "monaco",
      "syntax_highlight": 1,
      "autocomplete": 1,
      "linting": 1,
      "inline_errors": 1
    },
    "layout": {
      "split_view": 1,
      "columns": [50, 50]
    },
    "compile": {
      "mode": "async",
      "debounce_ms": 1500,
      "queue": "redis",
      "worker": {
        "containerized": 1,
        "timeout_sec": 10,
        "retry": 1,
        "isolation": 1
      },
      "engine_priority": ["tectonic", "pdflatex"],
      "fallback": {
        "html_to_pdf": 1,
        "tool": "puppeteer"
      }
    },
    "versioning": {
      "enabled": 1,
      "autosave": 1,
      "history_depth": 20,
      "diff_view": 1
    },
    "api": {
      "compile": "/api/latex/compile",
      "save": "/api/latex/save"
    }
  },

  "pdf_to_latex": {
    "enabled": 1,
    "exact_clone": 0,
    "semantic_clone": 1,
    "ai_assist": 1,
    "pipeline": {
      "extract": {
        "tool": "pymupdf",
        "outputs": ["text_blocks", "font_info", "coordinates"]
      },
      "reading_order": {
        "algorithm": "topological_sort"
      },
      "section_detection": {
        "model": "classifier",
        "features": ["font_size", "position", "keywords"]
      },
      "structure": {
        "representation": "tree"
      },
      "template_mapping": {
        "strategy": "similarity_match"
      },
      "generation": {
        "model": "llm"
      },
      "validation": {
        "compile_test": 1,
        "auto_fix": 1
      }
    },
    "api": {
      "endpoint": "/api/convert/pdf-to-latex",
      "async": 1
    }
  },

  "cover_letter": {
    "enabled": 1,
    "inputs": {
      "resume_json": 1,
      "job_description": 1,
      "company_name": 1
    },
    "modes": ["formal", "startup", "technical"],
    "pipeline": {
      "extract_highlights": "embeddings",
      "match_jd": "similarity",
      "generate": "llm",
      "personalization": 1
    },
    "output": {
      "variants": 3,
      "editable": 1
    },
    "export": {
      "pdf": 1,
      "docx": 1,
      "latex": 1
    },
    "api": {
      "endpoint": "/api/cover-letter/generate",
      "method": "POST"
    }
  },

  "database": {
    "engine": "postgres",
    "tables": {
      "users": {
        "id": "uuid",
        "email": "string",
        "created_at": "timestamp"
      },
      "resumes": {
        "id": "uuid",
        "user_id": "uuid",
        "data": "jsonb",
        "updated_at": "timestamp"
      },
      "cover_letters": {
        "id": "uuid",
        "resume_id": "uuid",
        "content": "text"
      },
      "share_links": {
        "id": "uuid",
        "resume_id": "uuid",
        "ttl": "timestamp"
      }
    },
    "indexes": {
      "resumes_user_id": 1,
      "share_links_ttl": 1
    }
  },

  "ui": {
    "design_system": {
      "token_based": 1,
      "spacing_scale_px": 8,
      "radius": "2xl",
      "shadow": "soft"
    },
    "layout": {
      "builder_split": 1,
      "editor_split": 1
    },
    "animation": {
      "framer_motion": 1
    },
    "responsiveness": {
      "vw_units": 1,
      "mobile_first": 1
    },
    "theming": {
      "dark_mode": 1
    }
  },

  "css_tokens": {
    "bg_primary": "#0f172a",
    "bg_secondary": "#111827",
    "accent": "#6366f1",
    "accent_hover": "#4f46e5",
    "text_primary": "#e5e7eb",
    "text_secondary": "#9ca3af",
    "radius": "1.5rem",
    "spacing": "1vw",
    "shadow": "0 10px 30px rgba(0,0,0,0.2)"
  },

  "performance": {
    "ats_latency_ms": 1500,
    "latex_compile_sec": 5,
    "parse_sec": 3,
    "p95_latency_ms": 2000
  },

  "security": {
    "file_validation": 1,
    "mime_check": 1,
    "virus_scan": 1,
    "input_sanitization": 1,
    "rate_limiting": 1
  },

  "observability": {
    "logging": 1,
    "metrics": 1,
    "tracing": 1,
    "tracked_metrics": ["latency", "errors", "conversion_rate"]
  },

  "openapi": {
    "endpoints": [
      { "path": "/api/quick-ats", "method": "POST" },
      { "path": "/api/latex/compile", "method": "POST" },
      { "path": "/api/convert/pdf-to-latex", "method": "POST" },
      { "path": "/api/cover-letter/generate", "method": "POST" }
    ]
  },

  "kubernetes": {
    "deployments": ["ats_service", "parsing_service", "latex_service", "ai_service"],
    "autoscaling": 1,
    "ingress": 1
  },

  "llm_prompts": {
    "resume_to_latex": "Convert structured resume data into LaTeX format maintaining hierarchy.",
    "cover_letter": "Generate a tailored cover letter using resume data, JD, and tone."
  },

  "evaluation_metrics": {
    "ats_accuracy": 0.9,
    "parse_accuracy": 0.85,
    "jd_match_precision": 0.88,
    "user_conversion_rate": 0.3
  },

  "feedback_loop": {
    "collect_user_feedback": 1,
    "track_failures": 1,
    "auto_improve_models": 1
  },

  "edge": {
    "ai_latex_editor": 1,
    "pdf_template_reconstruction": 1,
    "hybrid_ats": 1,
    "local_first": 1
  }
}
