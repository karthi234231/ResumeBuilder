```json
{
  "system": {
    "name": "ResumeForge",
    "version": "4.0.0",
    "design_philosophy": "The Invisible Interface — 0% learning curve, progressive disclosure, bi-directional sync, memory-aware, haptic-grade feedback",
    "visual_language": "Warm Precision",
    "last_updated": "2026-05-02"
  },
  "colors": {
    "light": {
      "ink": "#0F172A",
      "canvas": "#FAFAF9",
      "signal": "#2563EB",
      "success": "#059669",
      "caution": "#D97706",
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
      },
      "active_zone_treatment": {
        "shadow_elevation": 3,
        "saturation": "full",
        "text_contrast": "full"
      }
    }
  },
  "animation_tokens": {
    "durations": {
      "instant": "0ms",
      "rapid": "100ms",
      "quick": "200ms",
      "smooth": "300ms",
      "deliberate": "500ms"
    },
    "easings": {
      "spring": "cubic-bezier(0.34, 1.56, 0.64, 1)",
      "standard": "cubic-bezier(0.4, 0, 0.2, 1)",
      "entry": "cubic-bezier(0, 0, 0.2, 1)",
      "exit": "cubic-bezier(0.4, 0, 1, 1)"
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
          "complete": {
            "fill": "solid",
            "color": "muted_slate_400"
          },
          "current": {
            "fill": "thick_ring",
            "color": "signal_blue",
            "glow": "subtle_static"
          },
          "upcoming": {
            "fill": "thin_ring",
            "color": "muted"
          },
          "skipped": {
            "fill": "hollow",
            "color": "subtle_warning"
          }
        },
        "click_behavior": "jump_to_step_skipped_steps_marked"
      },
      "tool_icons": {
        "list": ["ATS_Scorecard", "JD_Analysis", "AI_Enhance", "Share", "Export"],
        "states": {
          "default": "muted_icon",
          "hover": "full_contrast_tooltip",
          "active": "dot_indicator_below"
        },
        "exclusive_open_rule": "only_one_panel_open_clicking_another_closes_current"
      },
      "settings_icon": {
        "position": "bottom_aligned",
        "dropdown_options": ["Autosave_toggle", "Photo_upload", "Font_size", "Reset_resume", "Keyboard_shortcuts", "About", "Feedback"]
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
        "format": "Section › Current_Location",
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
          "saved": "green_dot_auto_saved_X_ago",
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
          "form_steps": "Enter_=_next_field",
          "experience": "Ctrl+N_=_new_entry",
          "final_step": "Ctrl+E_=_export_PDF"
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
        "panel_content": ["original_text", "3_alternatives", "apply_button_per_alternative", "keep_original_always_shown"],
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
        "collapsed_summary_fields": ["job_title", "company", "date_range", "bullet_count_with_quality_dots", "expand_button"],
        "expand_exceptions": {
          "new_entry": "new_entry_expanded_previous_collapses",
          "dragging": "no_auto_collapse_during_drag_top_entry_expands_after_drop",
          "mid_edit": "save_current_state_collapse_expand_clicked"
        }
      },
      "fields": {
        "job_title": {
          "type": "text",
          "required": true,
          "validation": "on_blur"
        },
        "company": {
          "type": "text",
          "required": true,
          "validation": "on_blur"
        },
        "location": {
          "type": "text",
          "required": false
        },
        "start_date": {
          "type": "month_year"
        },
        "end_date": {
          "type": "month_year_or_present"
        },
        "current_role": {
          "type": "checkbox",
          "behavior": "sets_end_date_to_present"
        }
      },
      "bullets": {
        "quality_system": {
          "scoring": {
            "elements": ["action_verb_at_start", "quantified_metric", "specific_technology_or_tool", "outcome_or_impact_stated"],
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
        "tab": "move_between_fields_in_entry",
        "enter_in_field": "next_field",
        "enter_in_last_bullet": "add_new_bullet",
        "ctrl_enter": "toggle_collapse_expand",
        "escape": "collapse_all",
        "ctrl_shift_n": "add_new_entry"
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
        "school": {
          "type": "text",
          "required": true,
          "validation": "on_blur"
        },
        "degree": {
          "type": "text",
          "required": true,
          "validation": "on_blur"
        },
        "field_of_study": {
          "type": "text",
          "required": false
        },
        "graduation_year": {
          "type": "year"
        },
        "gpa": {
          "type": "text",
          "required": false,
          "optional_label": true
        },
        "honors": {
          "type": "textarea",
          "required": false,
          "optional_label": true
        }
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
        "experience_level": "shown_on_hover_only_right_click_to_edit_dropdown_options_less_than_1_year_1_2_years_2_3_years_3_5_years_5_plus",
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
        "project_name": {
          "type": "text",
          "required": true
        },
        "tech_stack": {
          "type": "comma_separated_text",
          "required": false
        },
        "description": {
          "type": "textarea",
          "required": false,
          "hint": "1_2_lines"
        }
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
        "certification_name": {
          "type": "text",
          "required": true
        },
        "issuing_organization": {
          "type": "text",
          "required": false
        },
        "issue_date": {
          "type": "month_year"
        },
        "credential_url": {
          "type": "url",
          "required": false,
          "optional_label": true
        }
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
        "achievement_title": {
          "type": "text",
          "required": true
        },
        "issuing_organization": {
          "type": "text",
          "required": false
        },
        "date": {
          "type": "month_year"
        },
        "description": {
          "type": "textarea",
          "required": false,
          "optional_label": true,
          "hint": "1_2_lines"
        }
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
        "add_section": "name_inpu
