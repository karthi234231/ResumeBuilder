
{
  "system": {
    "name": "ResumeForge",
    "version": "4.1.0",
    "design_philosophy": "The Invisible Interface — 0% learning curve, progressive disclosure, bi-directional sync, memory-aware, haptic-grade feedback",
    "visual_language": "Warm Precision",
    "last_updated": "2026-05-02",
    "spec_coverage": [
      "colors", "passive_zone_treatment", "active_zone_treatment",
      "typography", "spacing", "radii", "shadows", "z_index",
      "animation_tokens", "micro_interactions",
      "layout", "nav_rail", "command_bar", "status_bar",
      "steps", "panels", "preview_pane", "template_picker",
      "flows", "loading_states", "error_states",
      "accessibility", "pages"
    ]
  },

  "colors": {
    "light": {
      "ink": "#0F172A",
      "canvas": "#FAFAF9",
      "signal": "#2563EB",
      "success": "#059669",
      "caution": "#D97706",
      "error": "#DC2626",
      "glass": "rgba(255,255,255,0.85)",
      "surface": "#FFFFFF",
      "text_primary": "#0F172A",
      "text_secondary": "#64748B",
      "input_background": "#FFFFFF",
      "input_border": "#CBD5E1",
      "input_focus_border": "#2563EB",
      "preview_card": "#FFFFFF",
      "nav_rail": "#F8FAFC",
      "nav_circle_inactive": "#CBD5E1",
      "nav_circle_active": "#2563EB",
      "status_bar": "#F1F5F9",
      "panel_background": "#FFFFFF",
      "panel_overlay": "transparent"
    },
    "dark": {
      "ink": "#F8FAFC",
      "canvas": "#0F172A",
      "signal": "#60A5FA",
      "success": "#34D399",
      "caution": "#FBBF24",
      "error": "#F87171",
      "glass": "rgba(15,23,42,0.85)",
      "surface": "#1E293B",
      "text_primary": "#F1F5F9",
      "text_secondary": "#94A3B8",
      "input_background": "#1E293B",
      "input_border": "#334155",
      "input_focus_border": "#60A5FA",
      "preview_card": "#1E293B",
      "nav_rail": "#0F172A",
      "nav_circle_inactive": "#475569",
      "nav_circle_active": "#60A5FA",
      "status_bar": "#0F172A",
      "panel_background": "#1E293B",
      "panel_overlay": "rgba(0,0,0,0.4)"
    }
  },

  "passive_zone_treatment": {
    "light": {
      "method": "desaturation_only",
      "desaturation_percent": 30,
      "shadow_elevation": 1,
      "text_contrast": "full",
      "opacity_change": "none"
    },
    "dark": {
      "method": "desaturation_only",
      "desaturation_percent": 20,
      "shadow_elevation": 1,
      "text_contrast": "full",
      "opacity_change": "none"
    }
  },

  "active_zone_treatment": {
    "shadow_elevation": 3,
    "saturation": "full",
    "text_contrast": "full"
  },

  "typography": {
    "font_family": {
      "sans": "Inter, system-ui, -apple-system, sans-serif",
      "mono": "JetBrains Mono, Menlo, monospace"
    },
    "scale": {
      "xs":   { "size": "11px", "line_height": "16px" },
      "sm":   { "size": "13px", "line_height": "20px" },
      "base": { "size": "14px", "line_height": "22px" },
      "md":   { "size": "16px", "line_height": "24px" },
      "lg":   { "size": "18px", "line_height": "28px" },
      "xl":   { "size": "22px", "line_height": "32px" },
      "2xl":  { "size": "28px", "line_height": "36px" }
    },
    "weights": {
      "regular": 400,
      "medium": 500,
      "semibold": 600,
      "bold": 700
    },
    "usage": {
      "body":        { "size": "base", "weight": "regular" },
      "label":       { "size": "sm",   "weight": "medium" },
      "field_hint":  { "size": "xs",   "weight": "regular", "color": "text_secondary" },
      "section_title": { "size": "md", "weight": "semibold" },
      "page_title":  { "size": "xl",   "weight": "bold" },
      "button":      { "size": "sm",   "weight": "semibold" },
      "mono_editor": { "family": "mono", "size": "13px", "line_height": "20px" }
    }
  },

  "spacing": {
    "0": "0px",
    "1": "4px",
    "2": "8px",
    "3": "12px",
    "4": "16px",
    "5": "20px",
    "6": "24px",
    "8": "32px",
    "10": "40px",
    "12": "48px",
    "16": "64px",
    "20": "80px"
  },

  "radii": {
    "sm":   "4px",
    "md":   "8px",
    "lg":   "12px",
    "xl":   "16px",
    "2xl":  "24px",
    "full": "9999px"
  },

  "shadows": {
    "elevation_1": "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.06)",
    "elevation_2": "0 4px 6px rgba(0,0,0,0.07), 0 2px 4px rgba(0,0,0,0.06)",
    "elevation_3": "0 10px 15px rgba(0,0,0,0.08), 0 4px 6px rgba(0,0,0,0.05)",
    "elevation_4": "0 20px 25px rgba(0,0,0,0.10), 0 10px 10px rgba(0,0,0,0.04)",
    "glow_signal":  "0 0 0 3px rgba(37,99,235,0.25)",
    "glow_success": "0 0 0 3px rgba(5,150,105,0.25)",
    "glow_error":   "0 0 0 3px rgba(220,38,38,0.25)"
  },

  "z_index": {
    "base":     0,
    "raised":   10,
    "overlay":  100,
    "panel":    200,
    "modal":    300,
    "toast":    400,
    "tooltip":  500
  },

  "animation_tokens": {
    "durations": {
      "instant":    "0ms",
      "rapid":      "100ms",
      "quick":      "200ms",
      "smooth":     "300ms",
      "deliberate": "500ms"
    },
    "easings": {
      "spring":   "cubic-bezier(0.34, 1.56, 0.64, 1)",
      "standard": "cubic-bezier(0.4, 0, 0.2, 1)",
      "entry":    "cubic-bezier(0, 0, 0.2, 1)",
      "exit":     "cubic-bezier(0.4, 0, 1, 1)"
    },
    "color_transition_duration": "150ms",
    "crossfade_duration": "300ms"
  },

  "micro_interactions": {
    "bullet_quality_dot": {
      "trigger": "score_change",
      "animation": "pulse_and_color_morph"
    },
    "add_button": {
      "trigger": "click",
      "animation": "ripple_from_click_point"
    },
    "delete_item": {
      "trigger": "click",
      "animation": "collapse_height_and_fade"
    },
    "reorder_drag": {
      "trigger": "pick_up",
      "animation": "scale_1_02_with_shadow_lift"
    },
    "drop_zone": {
      "trigger": "item_over",
      "animation": "blue_border_glow_scale_1_01"
    },
    "save_indicator": {
      "trigger": "auto_save",
      "animation": "checkmark_draw_svg"
    },
    "error_shake": {
      "trigger": "validation_fail",
      "animation": "horizontal_shake_red_border_pulse"
    },
    "success_glow": {
      "trigger": "validation_pass",
      "animation": "green_border_flash_fade"
    },
    "panel_open": {
      "trigger": "click_or_tap",
      "animation": "slide_from_origin_backdrop_fade"
    },
    "template_switch": {
      "trigger": "select",
      "animation": "preview_crossfade_500ms"
    },
    "ai_suggestion": {
      "trigger": "never_automatic",
      "animation": "fade_in_from_below"
    }
  },

  "layout": {
    "desktop_breakpoints": {
      "compact_desktop": {
        "range": "1024-1199px",
        "preview_pane": "340px",
        "nav_rail": "56px",
        "panel_width": "320px",
        "content_zone": "flex_remaining"
      },
      "comfortable_desktop": {
        "range": "1200-1439px",
        "preview_pane": "380px",
        "nav_rail": "60px",
        "panel_width": "360px",
        "content_zone": "flex_remaining"
      },
      "expansive_desktop": {
        "range": "1440-1919px",
        "preview_pane": "420px",
        "nav_rail": "64px",
        "panel_width": "400px",
        "content_zone": "flex_remaining"
      },
      "ultrawide_desktop": {
        "range": "1920px+",
        "preview_pane": "480px",
        "nav_rail": "64px",
        "panel_width": "400px",
        "content_zone": "max-width_900px_centered"
      }
    },
    "zones": {
      "command_bar": {
        "height": "48px",
        "visibility": "always",
        "position": "top"
      },
      "main_stage": {
        "display": "flex_row",
        "height": "fills_remaining_viewport"
      },
      "nav_rail": {
        "width": "64px",
        "visibility": "always",
        "position": "left",
        "behavior": "persistent"
      },
      "content_zone": {
        "flex": 1,
        "visibility": "always",
        "active_state": "full_contrast_full_saturation_elevation_3",
        "passive_state": "desaturated",
        "behavior_when_panel_open": "compresses_panel_slides_in_from_right"
      },
      "preview_pane": {
        "width": "420px",
        "visibility": "always",
        "active_state": "full_contrast_full_saturation",
        "passive_state": "desaturated",
        "scroll": "independent",
        "behavior_on_click": "navigates_editor_to_clicked_section"
      },
      "status_bar": {
        "height": "36px",
        "visibility": "always",
        "position": "bottom"
      }
    },
    "mobile_fallback": {
      "strategy": "stack_based_tabs",
      "view_selector": "bottom_tab_bar",
      "tabs": ["Steps", "Preview", "Tools", "Export"],
      "attention_rule": "one_zone_at_a_time_identical_to_desktop"
    }
  },

  "nav_rail": {
    "width": "64px",
    "elements": {
      "step_indicators": {
        "type": "numbered_circles",
        "labels": "hidden_by_default",
        "tooltip_on_hover": true,
        "states": {
          "complete":  { "fill": "solid",      "color": "muted_slate_400" },
          "current":   { "fill": "thick_ring",  "color": "signal_blue", "glow": "subtle_static" },
          "upcoming":  { "fill": "thin_ring",   "color": "muted" },
          "skipped":   { "fill": "hollow",      "color": "subtle_warning" }
        },
        "click_behavior": "jump_to_step_skipped_steps_marked"
      },
      "tool_icons": {
        "list": ["ATS_Scorecard", "JD_Analysis", "AI_Enhance", "Share", "Export"],
        "states": {
          "default": "muted_icon",
          "hover":   "full_contrast_tooltip",
          "active":  "dot_indicator_below"
        },
        "exclusive_open_rule": "only_one_panel_open_clicking_another_closes_current"
      },
      "settings_icon": {
        "position": "bottom_aligned",
        "dropdown_options": [
          "Autosave_toggle",
          "Photo_upload",
          "Font_size",
          "Reset_resume",
          "Keyboard_shortcuts",
          "About",
          "Feedback"
        ]
      }
    }
  },

  "command_bar": {
    "height": "48px",
    "elements": {
      "logo": {
        "text": "ResumeForge",
        "click_behavior": "return_to_landing_with_confirmation_if_unsaved"
      },
      "breadcrumb": {
        "format": "Section_›_Current_Location",
        "click_behavior": "dropdown_to_jump_sections"
      },
      "theme_toggle": {
        "icons": "sun_moon",
        "persistence": "localStorage",
        "transition_duration": "150ms"
      },
      "close_button": {
        "behavior": "return_to_landing_same_confirmation_as_logo"
      },
      "help_button": {
        "trigger": "keyboard_shortcuts_overlay"
      },
      "settings_button": {
        "trigger": "settings_dropdown"
      }
    }
  },

  "status_bar": {
    "height": "36px",
    "zones": {
      "left": {
        "content": "auto_save_indicator",
        "states": {
          "saved":  "green_dot_auto_saved_X_ago",
          "saving": "yellow_dot_saving",
          "failed": "red_dot_save_failed_click_to_retry"
        }
      },
      "center": {
        "content": "step_progress",
        "format": "Step_X_of_9"
      },
      "right": {
        "content": "contextual_keyboard_hint",
        "examples": {
          "form_steps":  "Enter_=_next_field",
          "experience":  "Ctrl+N_=_new_entry",
          "final_step":  "Ctrl+E_=_export_PDF"
        }
      }
    }
  },

  "steps": {
    "step_1_personal": {
      "name": "Personal Information",
      "number": 1,
      "fields": {
        "first_name": {
          "type": "text",
          "required": true,
          "autofocus": true,
          "validation": "on_blur",
          "error_message": "First name is required"
        },
        "last_name": {
          "type": "text",
          "required": true,
          "validation": "on_blur",
          "error_message": "Last name is required"
        },
        "email": {
          "type": "email",
          "required": true,
          "validation": "on_blur_format_check",
          "error_message": "Enter a valid email address"
        },
        "phone": {
          "type": "tel",
          "required": false,
          "auto_format": "XXX_XXX_XXXX",
          "validation": "never_inline_ambiguous_international"
        },
        "location": {
          "type": "text",
          "required": true,
          "validation": "on_blur"
        },
        "linkedin": {
          "type": "url",
          "required": false,
          "auto_strip": "protocol_and_full_url_to_handle",
          "icon_prefix": "linkedin_logo"
        },
        "github": {
          "type": "url",
          "required": false,
          "optional_label": true,
          "auto_strip": "protocol_and_full_url_to_handle",
          "icon_prefix": "github_logo"
        },
        "portfolio": {
          "type": "url",
          "required": false,
          "optional_label": true,
          "auto_strip": "protocol",
          "icon_prefix": "globe_icon"
        }
      },
      "photo_upload": {
        "location": "settings_dropdown_only",
        "not_on_step_1": true,
        "rationale": "photos_not_ATS_compatible_sends_wrong_signal_by_default"
      },
      "completion_threshold": "first_name_and_last_name_non_empty",
      "layout": "two_column_grid_desktop",
      "navigation": {
        "enter_key": "advance_to_next_step",
        "next_button": "visible_bottom_right"
      }
    },

    "step_2_summary": {
      "name": "Professional Summary",
      "number": 2,
      "editor": {
        "type": "plain_text_textarea",
        "no_formatting_toolbar": true,
        "rationale": "ATS_systems_strip_all_formatting_formatting_tools_are_harmful",
        "character_counter": {
          "show": true,
          "format": "current_/_400"
        },
        "quality_meter": {
          "update_trigger": "1_5s_typing_pause",
          "update_during_typing": false,
          "scale": ["Getting_started", "Taking_shape", "Good", "Strong", "Excellent"],
          "no_negative_labels": true,
          "dot_color": "slate_to_amber_to_green_to_blue",
          "metrics_are_facts_not_judgments": true,
          "example": "3_quantified_achievements_not_Needs_more_metrics",
          "empty_state_prompt": "Write_a_2_3_sentence_professional_summary"
        }
      },
      "ai_enhance": {
        "trigger": "on_demand_button_click_only",
        "button_label": "Enhance_summary_with_AI",
        "button_treatment": "visible_but_secondary_not_primary_CTA",
        "no_ghost_text": true,
        "no_inline_suggestions": true,
        "panel_behavior": "slides_in_400px_from_right_content_zone_compresses",
        "panel_content": [
          "original_text",
          "3_alternatives",
          "apply_button_per_alternative",
          "keep_original_always_shown"
        ],
        "no_auto_replacement": true
      },
      "navigation": {
        "previous_button": "visible",
        "next_button": "visible",
        "enter_key": "advance"
      }
    },

    "step_3_experience": {
      "name": "Work Experience",
      "number": 3,
      "auto_collapse": {
        "rule": "only_one_entry_expanded_at_a_time",
        "default_expanded": "most_recent_or_current_entry",
        "animation_duration": "300ms",
        "collapsed_summary_fields": [
          "job_title",
          "company",
          "date_range",
          "bullet_count_with_quality_dots",
          "expand_button"
        ],
        "expand_exceptions": {
          "new_entry": "new_entry_expanded_previous_collapses",
          "dragging": "no_auto_collapse_during_drag_top_entry_expands_after_drop",
          "mid_edit": "save_current_state_collapse_expand_clicked"
        }
      },
      "fields": {
        "job_title":    { "type": "text",              "required": true,  "validation": "on_blur" },
        "company":      { "type": "text",              "required": true,  "validation": "on_blur" },
        "location":     { "type": "text",              "required": false },
        "start_date":   { "type": "month_year" },
        "end_date":     { "type": "month_year_or_present" },
        "current_role": { "type": "checkbox",          "behavior": "sets_end_date_to_present" }
      },
      "bullets": {
        "quality_system": {
          "scoring": {
            "elements": [
              "action_verb_at_start",
              "quantified_metric",
              "specific_technology_or_tool",
              "outcome_or_impact_stated"
            ],
            "display": "dots_from_0_to_4_filled",
            "label_rule": "report_what_is_present_never_judge_quality",
            "label_format": "X_of_4_elements:_[present_elements_list]",
            "examples": {
              "strong": "4_of_4_elements:_action_verb_metric_tool_outcome",
              "weak": "2_of_4_elements:_action_verb_tool"
            },
            "forbidden_labels": ["Strong", "Fair", "Poor", "Excellent", "Needs_work"],
            "no_red_outlines_for_content_quality": true
          }
        },
        "reorder": {
          "handle": "drag_icon",
          "initiation": "mousedown_100ms_hold_to_distinguish_from_text_selection",
          "drag_visual": "elevated_shadow_z_index_bump",
          "drop_zone": "blue_glow",
          "other_bullets": "slide_apart_300ms_spring",
          "keyboard": "tab_to_handle_space_to_pickup_arrows_to_move_enter_to_drop"
        },
        "enhance_button": {
          "trigger": "per_bullet_click",
          "opens": "AI_panel_context_scoped_to_that_bullet",
          "alternatives": "labeled_by_angle_Impact_focused_Technical_Concise",
          "no_auto_replacement": true
        },
        "add_bullet_button": "visible_below_existing_bullets"
      },
      "add_entry_button": "visible_below_all_entries",
      "keyboard_shortcuts": {
        "tab":               "move_between_fields_in_entry",
        "enter_in_field":    "next_field",
        "enter_in_last_bullet": "add_new_bullet",
        "ctrl_enter":        "toggle_collapse_expand",
        "escape":            "collapse_all",
        "ctrl_shift_n":      "add_new_entry"
      },
      "navigation": {
        "previous_button": "visible",
        "next_button": "visible"
      }
    },

    "step_4_education": {
      "name": "Education",
      "number": 4,
      "fields": {
        "school":          { "type": "text",     "required": true,  "validation": "on_blur" },
        "degree":          { "type": "text",     "required": true,  "validation": "on_blur" },
        "field_of_study":  { "type": "text",     "required": false },
        "graduation_year": { "type": "year" },
        "gpa":             { "type": "text",     "required": false, "optional_label": true },
        "honors":          { "type": "textarea", "required": false, "optional_label": true }
      },
      "no_ai": true,
      "no_quality_scoring": true,
      "delete_entry_button": "visible",
      "add_entry_button": "visible",
      "navigation": {
        "previous_button": "visible",
        "next_button": "visible"
      }
    },

    "step_5_skills": {
      "name": "Skills",
      "number": 5,
      "category_tabs": {
        "tabs": ["Languages", "Frameworks", "Tools", "Databases", "Cloud"],
        "show_count": true,
        "format": "Category_Name_X"
      },
      "autocomplete": {
        "trigger": "2_characters_typed",
        "matching": "anywhere_in_skill_name_not_just_prefix",
        "database": "300_plus_skills_loaded_locally_from_data_skillsList_ts",
        "standardization": "canonical_name_on_selection_example_react_js_becomes_React",
        "no_api_call": true
      },
      "skill_tags": {
        "display": "pill_with_name",
        "remove_button": "x_icon",
        "experience_level": {
          "visibility": "shown_on_hover_only",
          "edit_trigger": "right_click_opens_dropdown",
          "options": ["< 1 year", "1-2 years", "2-3 years", "3-5 years", "5+ years"]
        },
        "drag_between_categories": true,
        "layout": "flow_wrap_no_scroll"
      },
      "jd_match_insights": {
        "trigger": "only_if_user_has_pasted_at_least_one_JD",
        "display": "subdued_info_text_not_warning_or_alert",
        "format": "Youre_missing_X_and_Y_appear_in_Z_recent_JDs",
        "no_fix_now_cta": true
      },
      "navigation": {
        "previous_button": "visible",
        "next_button": "visible"
      }
    },

    "step_6_projects": {
      "name": "Projects",
      "number": 6,
      "fields": {
        "project_name": { "type": "text",                   "required": true },
        "tech_stack":   { "type": "comma_separated_text",   "required": false },
        "description":  { "type": "textarea",               "required": false, "hint": "1_2_lines" }
      },
      "bullets": {
        "same_quality_system_as_experience": true,
        "enhance_button": true,
        "reorder": true
      },
      "add_entry_button": "visible",
      "delete_entry_button": "visible",
      "navigation": {
        "previous_button": "visible",
        "next_button": "visible"
      }
    },

    "step_7_certifications": {
      "name": "Certifications",
      "number": 7,
      "fields": {
        "certification_name":    { "type": "text",      "required": true },
        "issuing_organization":  { "type": "text",      "required": false },
        "issue_date":            { "type": "month_year" },
        "credential_url":        { "type": "url",       "required": false, "optional_label": true }
      },
      "no_ai": true,
      "no_quality_scoring": true,
      "add_entry_button": "visible",
      "delete_entry_button": "visible",
      "navigation": {
        "previous_button": "visible",
        "next_button": "visible"
      }
    },

    "step_8_achievements": {
      "name": "Achievements",
      "number": 8,
      "fields": {
        "achievement_title":    { "type": "text",     "required": true },
        "issuing_organization": { "type": "text",     "required": false },
        "date":                 { "type": "month_year" },
        "description":          { "type": "textarea", "required": false, "optional_label": true, "hint": "1_2_lines" }
      },
      "no_ai": true,
      "no_quality_scoring": true,
      "add_entry_button": "visible",
      "delete_entry_button": "visible",
      "navigation": {
        "previous_button": "visible",
        "next_button": "visible"
      }
    },

    "step_9_custom_sections": {
      "name": "Custom Sections",
      "number": 9,
      "section_management": {
        "add_section": {
          "input": "name_input_then_confirm",
          "default_names": ["Languages", "Volunteer", "Publications", "Interests", "References"],
          "max_sections": 5
        },
        "reorder_sections": {
          "handle": "drag_icon",
          "same_behavior_as_experience_entries": true
        },
        "delete_section": {
          "confirmation_required": true,
          "message": "Delete_section_and_all_its_content?"
        }
      },
      "section_content": {
        "entry_fields": {
          "title":       { "type": "text",     "required": true },
          "subtitle":    { "type": "text",     "required": false },
          "date_range":  { "type": "text",     "required": false, "hint": "e.g._2023_-_Present" },
          "description": { "type": "textarea", "required": false }
        },
        "bullets": {
          "same_quality_system_as_experience": false,
          "no_quality_dots": true,
          "reorder": true,
          "add_bullet_button": "visible"
        }
      },
      "navigation": {
        "previous_button": "visible",
        "finish_button": {
          "label": "Finish_&_Preview",
          "behavior": "navigate_to_preview_and_export_step"
        }
      }
    }
  },

  "panels": {
    "shared_behavior": {
      "open_animation": "slide_in_from_right_300ms_standard_easing",
      "close_animation": "slide_out_to_right_200ms_exit_easing",
      "backdrop": "none_content_zone_compresses",
      "width": "400px",
      "exclusive": "only_one_panel_open_at_a_time",
      "close_triggers": ["x_button", "escape_key", "clicking_same_tool_icon_again"]
    },
    "ats_scorecard": {
      "trigger": "ATS_Scorecard_nav_icon",
      "sections": {
        "overall_score": {
          "display": "large_circular_gauge",
          "range": "0-100",
          "color_stops": { "0-49": "error", "50-74": "caution", "75-100": "success" }
        },
        "category_breakdown": {
          "categories": [
            "Contact_completeness",
            "Summary_quality",
            "Experience_depth",
            "Skills_alignment",
            "Education_presence",
            "Format_friendliness"
          ],
          "display": "horizontal_bar_per_category"
        },
        "top_issues": {
          "max_items": 3,
          "style": "actionable_items_with_jump_to_field_links",
          "tone": "factual_not_alarming"
        }
      }
    },
    "jd_analysis": {
      "trigger": "JD_Analysis_nav_icon",
      "input": {
        "type": "textarea",
        "placeholder": "Paste_job_description_here",
        "min_length": 100
      },
      "output": {
        "matched_skills": "green_pills",
        "missing_skills": "amber_pills_with_add_button",
        "keyword_density": "bar_chart",
        "fit_score": "percentage_with_label"
      },
      "history": {
        "stores_last_3_JDs": true,
        "quick_switch": "dropdown"
      }
    },
    "resume_health": {
      "trigger": "auto_visible_when_score_below_60",
      "manual_trigger": "Health_nav_icon",
      "checks": [
        "no_personal_pronouns",
        "no_passive_voice_overuse",
        "consistent_tense_per_section",
        "all_urls_valid",
        "no_placeholder_text",
        "dates_not_future"
      ],
      "display": "checklist_with_pass_fail_icons"
    },
    "skills_gap": {
      "trigger": "Skills_Gap_nav_icon",
      "depends_on": "jd_analysis_input",
      "empty_state": "Paste_a_job_description_in_JD_Analysis_first",
      "display": {
        "you_have": "green_list",
        "they_want": "amber_list_with_add_to_skills_button",
        "gap_percent": "circular_gauge"
      }
    },
    "ai_enhance": {
      "trigger": "AI_Enhance_nav_icon_or_per_field_button",
      "context_aware": "scoped_to_current_field_or_section",
      "display": {
        "original": "read_only_block_with_label_Original",
        "alternatives": "3_cards_each_with_label_and_apply_button",
        "alternative_labels": ["Impact-focused", "Technical", "Concise"],
        "regenerate_button": "visible",
        "no_auto_apply": true
      }
    },
    "share": {
      "trigger": "Share_nav_icon",
      "modes": {
        "public_link": {
          "generate_button": true,
          "copy_url_button": true,
          "expiry_options": ["Never", "7 days", "30 days"]
        },
        "qr_code": {
          "display": "inline_svg_qr",
          "download_button": true
        },
        "embed": {
          "snippet": "iframe_code",
          "copy_button": true
        }
      }
    },
    "export": {
      "trigger": "Export_nav_icon_or_Ctrl+E",
      "formats": {
        "pdf": {
          "engine": "headless_chromium_via_playwright",
          "options": { "paper_size": ["A4", "Letter"], "margin": ["Normal", "Narrow", "Wide"] }
        },
        "docx": {
          "engine": "docx_templater",
          "note": "formatting_approximated"
        },
        "tex": {
          "condition": "only_if_latex_editor_used",
          "engine": "raw_tex_download"
        }
      },
      "download_behavior": "browser_native_download",
      "loading_state": "spinner_with_generating_PDF_label"
    }
  },

  "preview_pane": {
    "width": "420px",
    "scroll": "independent_from_editor",
    "live_update": {
      "trigger": "any_field_change",
      "debounce_ms": 300,
      "animation": "section_fade_morph_not_full_rerender"
    },
    "click_behavior": {
      "on_section_click": "editor_navigates_to_that_section",
      "highlight_on_hover": "subtle_blue_outline_over_hovered_section"
    },
    "zoom_controls": {
      "default_zoom": "fit_to_pane_width",
      "controls": ["zoom_in", "zoom_out", "reset"],
      "position": "top_right_of_pane"
    },
    "watermark": {
      "show": false,
      "condition": "never_in_preview_only_in_free_tier_pdf_export_if_applicable"
    }
  },

  "template_picker": {
    "trigger": "template_icon_in_preview_pane_header",
    "display": "modal_grid_3_columns",
    "templates": [
      { "id": "classic",      "name": "Classic",       "tags": ["traditional", "conservative"] },
      { "id": "modern",       "name": "Modern",        "tags": ["clean", "minimal"] },
      { "id": "executive",    "name": "Executive",     "tags": ["senior", "two-column"] },
      { "id": "creative",     "name": "Creative",      "tags": ["design", "color"] },
      { "id": "technical",    "name": "Technical",     "tags": ["engineering", "dense"] },
      { "id": "minimal",      "name": "Minimal",       "tags": ["clean", "whitespace"] },
      { "id": "academic",     "name": "Academic",      "tags": ["research", "publications"] },
      { "id": "compact",      "name": "Compact",       "tags": ["one-page", "tight"] },
      { "id": "two_column",   "name": "Two Column",    "tags": ["sidebar", "two-column"] },
      { "id": "infographic",  "name": "Infographic",   "tags": ["visual", "charts"] },
      { "id": "latex_default","name": "LaTeX Default", "tags": ["latex", "typeset"] },
      { "id": "ats_safe",     "name": "ATS Safe",      "tags": ["ats", "plain"] }
    ],
    "switch_behavior": {
      "preview_crossfade": "500ms",
      "data_preserved": true,
      "no_confirmation_needed": true
    },
    "search_filter": true
  },

  "flows": {
    "parse_resume": {
      "entry_point": "landing_page_upload_button",
      "accepted_formats": ["pdf", "docx"],
      "steps": [
        "upload_file",
        "parsing_spinner_2_3s",
        "field_mapping_preview_with_edit_option",
        "confirm_and_populate"
      ],
      "failure_handling": "show_manual_fill_option_with_error_message"
    },
    "export_pdf": {
      "trigger": ["Export_panel_PDF_button", "Ctrl+E"],
      "steps": [
        "validate_required_fields",
        "show_spinner_Generating_PDF",
        "POST_api_export_pdf",
        "browser_download_trigger",
        "success_toast_Your_resume_has_been_downloaded"
      ],
      "error": "toast_Export_failed_Try_again"
    },
    "export_docx": {
      "trigger": "Export_panel_DOCX_button",
      "steps": [
        "POST_api_export_docx",
        "browser_download_trigger",
        "success_toast"
      ],
      "note": "No_validation_step_DOCX_always_exportable"
    },
    "share": {
      "trigger": "Share_panel_generate_link",
      "steps": [
        "POST_api_share_create",
        "display_link_and_qr",
        "copy_to_clipboard_on_click"
      ]
    },
    "auto_save": {
      "trigger": "any_field_change_after_500ms_idle",
      "target": "localStorage_primary_backend_secondary",
      "status_update": "status_bar_left_zone",
      "conflict_resolution": "last_write_wins_timestamp_comparison"
    }
  },

  "loading_states": {
    "global_initial_load": {
      "display": "skeleton_screens_not_spinners",
      "skeleton_targets": ["nav_rail", "content_zone", "preview_pane"]
    },
    "ai_generation": {
      "display": "shimmer_on_alternatives_cards",
      "button_state": "disabled_with_spinner_icon"
    },
    "pdf_export": {
      "display": "full_width_progress_bar_in_export_panel",
      "label": "Generating_PDF…"
    },
    "latex_compile": {
      "display": "status_badge_Compiling_in_editor_header",
      "blocking": false
    },
    "resume_parse": {
      "display": "centered_spinner_with_Parsing_your_resume_label",
      "blocking": true,
      "overlay": "semi_transparent_canvas_overlay"
    }
  },

  "error_states": {
    "field_validation": {
      "display": "red_border_on_field_error_message_below",
      "trigger": "on_blur",
      "animation": "error_shake_micro_interaction"
    },
    "api_failure": {
      "display": "toast_bottom_right",
      "duration_ms": 4000,
      "retry_action": "button_in_toast_where_applicable"
    },
    "latex_compile_error": {
      "display": "inline_monaco_markers_plus_log_panel",
      "log_panel": "slides_up_from_bottom_of_editor"
    },
    "network_offline": {
      "display": "persistent_banner_top_You_are_offline_Changes_saved_locally",
      "dismissible": false
    },
    "session_expired": {
      "display": "modal_Your_session_expired_with_sign_in_button",
      "data_preservation": "localStorage_backup_shown_on_return"
    }
  },

  "accessibility": {
    "keyboard_navigation": {
      "all_interactive_elements": "focusable_via_Tab",
      "focus_ring": "2px_solid_signal_color_offset_2px",
      "skip_to_content_link": "visually_hidden_until_focused"
    },
    "screen_reader": {
      "aria_live_regions": ["status_bar_left", "toast_container", "compile_status"],
      "aria_labels": "all_icon_buttons_have_aria-label",
      "role_landmarks": ["main", "navigation", "complementary_for_panels"]
    },
    "color_contrast": {
      "text_on_background": "WCAG_AA_minimum_4.5_1",
      "large_text": "WCAG_AA_minimum_3_1",
      "interactive_elements": "WCAG_AA_3_1"
    },
    "motion": {
      "prefers_reduced_motion": "all_animations_disabled_transitions_instant",
      "no_autoplay_animations": true
    },
    "touch_targets": {
      "minimum_size": "44x44px",
      "applies_to": ["buttons", "checkboxes", "drag_handles", "close_icons"]
    }
  },

  "pages": {
    "landing": {
      "route": "/",
      "sections": {
        "hero": {
          "headline": "Your resume, upgraded",
          "sub": "AI-powered builder that writes with you, not for you",
          "cta_primary":   { "label": "Build my resume",     "action": "navigate_to_step_1" },
          "cta_secondary": { "label": "Upload existing PDF", "action": "trigger_parse_flow" }
        },
        "feature_cards": {
          "count": 3,
          "layout": "horizontal_row_desktop_stack_mobile"
        },
        "sample_templates": {
          "count": 4,
          "lazy_loaded": true,
          "click": "open_template_picker_modal"
        }
      },
      "nav": "minimal_logo_plus_sign_in_only"
    },
    "builder": {
      "route": "/builder",
      "layout": "command_bar_plus_main_stage_plus_status_bar",
      "described_by": "steps_panels_preview_pane_sections_above"
    },
    "latex_editor": {
      "route": "/latex-editor",
      "layout": "two_pane_editor_left_preview_right",
      "editor": {
        "engine": "Monaco",
        "language": "latex",
        "theme_sync": "follows_app_dark_light",
        "inline_error_markers": true,
        "debounce_compile_ms": 1500
      },
      "toolbar": {
        "items": [
          "template_picker_dropdown",
          "compile_button",
          "compile_status_badge",
          "save_version_button",
          "history_button",
          "download_pdf_button"
        ]
      },
      "compile_status_states": ["idle", "compiling", "success", "error"],
      "version_history_panel": {
        "position": "slides_from_right",
        "shows": ["timestamp", "label", "restore_button", "diff_button"]
      }
    },
    "pdf_to_latex": {
      "route": "/pdf-to-latex",
      "purpose": "Upload_PDF_get_editable_LaTeX_source",
      "steps": [
        "upload_PDF_dropzone",
        "processing_spinner",
        "redirect_to_latex_editor_with_extracted_tex"
      ]
    },
    "cover_letter": {
      "route": "/cover-letter",
      "layout": "single_column_editor_with_ai_panel",
      "editor": {
        "type": "rich_text_minimal_formatting_only_bold_italic_lists",
        "character_counter": true
      },
      "ai_assist": {
        "input": "job_description_textarea",
        "output": "generated_letter_in_3_tones_professional_friendly_direct",
        "apply_behavior": "replaces_editor_content_with_confirmation"
      }
    },
    "quick_ats": {
      "route": "/quick-ats",
      "purpose": "Paste_resume_text_and_JD_get_instant_ATS_score",
      "layout": "two_column_inputs_plus_score_card",
      "no_account_required": true
    },
    "shared_resume": {
      "route": "/r/[shareId]",
      "purpose": "Public_read_only_view_of_shared_resume",
      "layout": "centered_PDF_preview_with_download_button",
      "no_edit": true,
      "expiry_handling": "show_This_link_has_expired_if_past_expiry"
    }
  }
}
