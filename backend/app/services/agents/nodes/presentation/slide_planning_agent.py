import json
import re
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

from pydantic import BaseModel, Field, field_validator

from app.services.agents.models import build_llm_payload, get_agent_config, resolve_chat_endpoint
from app.services.presentations.components import (
    get_component_menu,
    get_template_id_by_project,
)
from app.services.presentations.manager import GetJSONCode, is_empty_slide
from app.services.presentations.overrides import strip_slide_overrides

PROMPTS_DIR = Path(__file__).resolve().parent.parent.parent / "prompts"
DATABASE_PLAN_PROMPT_PATH = PROMPTS_DIR / "planning" / "database_plan_generator.txt"
DOCUMENT_PLAN_PROMPT_PATH = PROMPTS_DIR / "planning" / "document_plan_generator.txt"
RESEARCH_PLAN_PROMPT_PATH = PROMPTS_DIR / "planning" / "research_plan_generator.txt"


class SlidePlan(BaseModel):
    content: str = Field(
        default="",
        description="Clear readable slide content derived strictly from retrieved data/context",
    )
    picked_components: List[str] = Field(
        default_factory=list,
        description="Exact component_type names selected from the template_components menu",
    )
    fallback: Optional[str] = Field(
        default=None,
        description="Optional fallback message when required info is missing from source",
    )

    @field_validator("content", mode="before")
    @classmethod
    def coerce_content_to_text(cls, value: Any) -> str:
        if value is None:
            return ""
        if isinstance(value, str):
            return value.strip()
        if isinstance(value, list):
            return "\n".join(f"- {item}" if not isinstance(item, (dict, list)) else json.dumps(item, default=str) for item in value).strip()
        if isinstance(value, dict):
            return json.dumps(value, indent=2, default=str).strip()
        return str(value).strip()

    @field_validator("picked_components", mode="before")
    @classmethod
    def normalize_picked_components(cls, value: Any) -> List[str]:
        if not value:
            return []
        if isinstance(value, str):
            return [x.strip() for x in value.split(",") if x.strip()]
        if isinstance(value, list):
            return [str(x).strip() for x in value if str(x).strip()]
        return []


MAX_PLANNING_ROWS = 30


def _format_rows(retrived_rows: Optional[Union[Dict[str, Any], List[Any], str]]) -> str:
    """Formats retrieved database rows into a clean JSON string capped at MAX_PLANNING_ROWS."""
    if retrived_rows is None:
        return "No database records retrieved."

    if isinstance(retrived_rows, (dict, list)):
        try:
            is_rows_dict = isinstance(retrived_rows, dict) and "rows" in retrived_rows
            all_rows = (retrived_rows.get("rows") or []) if is_rows_dict else (retrived_rows if isinstance(retrived_rows, list) else [])

            if (is_rows_dict or isinstance(retrived_rows, list)) and len(all_rows) > MAX_PLANNING_ROWS:
                truncated_payload: Dict[str, Any] = {}
                if is_rows_dict:
                    truncated_payload["columns"] = retrived_rows.get("columns", [])
                truncated_payload["total_rows_count"] = len(all_rows)
                truncated_payload[f"showing_first_{MAX_PLANNING_ROWS}_rows"] = all_rows[:MAX_PLANNING_ROWS]
                return json.dumps(truncated_payload, indent=2, default=str)

            return json.dumps(retrived_rows, indent=2, default=str)
        except Exception:
            return str(retrived_rows)

    return str(retrived_rows or "{}")


def _extract_json_dict(raw_content: str) -> Dict[str, Any]:
    """Strips optional code fences / think tags and parses JSON object."""
    stripped = (raw_content or "").strip()
    stripped = re.sub(r"<think>[\s\S]*?</think>", "", stripped, flags=re.IGNORECASE).strip()

    if "```" in stripped:
        match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", stripped, re.IGNORECASE)
        if match:
            stripped = match.group(1).strip()

    first_brace = stripped.find("{")
    last_brace = stripped.rfind("}")
    if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
        stripped = stripped[first_brace:last_brace + 1]

    return json.loads(stripped)


def SlidePlanningAgent(
    user_query: str,
    source: str = "database",
    svg_code: Optional[str] = None,
    slide_json: Optional[str] = None,
    retrived_rows: Optional[Union[Dict[str, Any], List[Any], str]] = None,
    retrived_context: Optional[str] = None,
    sql_required: bool = True,
    project_id: Optional[str] = None,
    slide_number: int = 1,
    user_id: Optional[str] = None,
    slide_type: Optional[str] = None,
    slide_info: Optional[str] = None,
    template_id: Optional[str] = None,
    **kwargs,
) -> Dict[str, Any]:
    """
    Stage 1 — Slide Planning Agent (Dynamic Content + Component Picker):
    - Resolves template_id from workspace using project_id.
    - Queries available component_type menu from template_components table.
    - Passes user_query, slide_json, context (SQL rows or RAG chunks), and menu to LLM.
    - Returns strict JSON: {"content": "...", "picked_components": [...]}
      (or {"fallback": "..."} when document context is missing).
    """
    cleaned_query = (user_query or "").strip()
    source_clean = (source or "database").lower().strip()

    # 1. Dynamically resolve template_id from project_id
    resolved_template_id = (str(template_id).strip() if template_id else None) or get_template_id_by_project(project_id)
    if not resolved_template_id:
        print(f"[!] [SlidePlanningAgent] No template_id found for project '{project_id}'.")

    # 2. Dynamically fetch component menu from template_components table
    menu_list = get_component_menu(resolved_template_id) if resolved_template_id else []
    menu_str = ", ".join(menu_list) if menu_list else "No components configured for this template."
    print(f"[*] [SlidePlanningAgent] template_id={resolved_template_id} | menu ({len(menu_list)}): {menu_str}")

    # 3. Resolve current/previous slide JSON and slide_type
    resolved_slide_json = slide_json or svg_code
    resolved_slide_type = slide_type

    if not resolved_slide_json and project_id:
        try:
            current_json = GetJSONCode(project_id=project_id, slide_number=slide_number, user_id=user_id)
            if is_empty_slide(current_json, project_id=project_id, slide_number=slide_number, user_id=user_id):
                if slide_number > 1:
                    prev_num = slide_number - 1
                    prev_json = GetJSONCode(project_id=project_id, slide_number=prev_num, user_id=user_id)
                    prev_is_blank = is_empty_slide(prev_json, project_id=project_id, slide_number=prev_num, user_id=user_id)
                    resolved_slide_json = prev_json if (prev_json and not prev_is_blank) else current_json
                    if not resolved_slide_type:
                        resolved_slide_type = "previous"
                else:
                    resolved_slide_json = current_json
                    if not resolved_slide_type:
                        resolved_slide_type = "current"
            else:
                resolved_slide_json = current_json
                if not resolved_slide_type:
                    resolved_slide_type = "current"
        except Exception as exc:
            print(f"[!] [SlidePlanningAgent] Slide JSON resolution notice: {exc}")

    if not resolved_slide_json or not str(resolved_slide_json).strip():
        resolved_slide_json = json.dumps(
            {
                "slide_number": slide_number,
                "variant": "content",
                "canvas": {"width": 1920, "height": 1080},
                "components": [],
            },
            indent=2,
        )

    # Strip user UI overrides before sending slide JSON to the planning LLM
    llm_slide_json, _ = strip_slide_overrides(resolved_slide_json)

    clean_slide_type = (resolved_slide_type or "current").lower().strip()
    if clean_slide_type not in ("previous", "current"):
        clean_slide_type = "current"

    if not slide_info or not str(slide_info).strip():
        if clean_slide_type == "previous":
            clean_slide_info = (
                "you need carry the theme from previous slide and add the new content "
                "in blank slide but do not copy previous slide to blank slide"
            )
        else:
            clean_slide_info = (
                "you need to update this current slide, with possible adjustment or "
                "modification or creation based on user request in user query"
            )
    else:
        clean_slide_info = str(slide_info).strip()

    # 4. Select and populate prompt template dynamically based on source
    is_research_source = source_clean in ("research", "web", "web_research")
    is_doc_source = source_clean in ("documents", "document", "docs")

    if is_research_source:
        prompt_path = RESEARCH_PLAN_PROMPT_PATH if RESEARCH_PLAN_PROMPT_PATH.exists() else DOCUMENT_PLAN_PROMPT_PATH
        if not prompt_path.exists():
            raise FileNotFoundError(f"Research planning prompt template not found at: {RESEARCH_PLAN_PROMPT_PATH}")

        prompt_template = prompt_path.read_text(encoding="utf-8")
        context_str = str(retrived_context or "").strip() or "No research context retrieved."

        populated_prompt = (
            prompt_template
            .replace("{{user_query}}", cleaned_query)
            .replace("{{slide_type}}", clean_slide_type)
            .replace("{{slide_info}}", clean_slide_info)
            .replace("{{slide_json}}", llm_slide_json)
            .replace("{{menu}}", menu_str)
            .replace("{{retrived_context}}", context_str)
        )
    elif is_doc_source:
        prompt_path = DOCUMENT_PLAN_PROMPT_PATH
        if not prompt_path.exists():
            prompt_path = PROMPTS_DIR / "document_plan_generator.txt"
        if not prompt_path.exists():
            raise FileNotFoundError(f"Document planning prompt template not found at: {DOCUMENT_PLAN_PROMPT_PATH}")

        prompt_template = prompt_path.read_text(encoding="utf-8")
        context_str = str(retrived_context or "").strip() or "No document context chunks retrieved."

        populated_prompt = (
            prompt_template
            .replace("{{user_query}}", cleaned_query)
            .replace("{{slide_type}}", clean_slide_type)
            .replace("{{slide_info}}", clean_slide_info)
            .replace("{{slide_json}}", llm_slide_json)
            .replace("{{menu}}", menu_str)
            .replace("{{retrived_context}}", context_str)
        )
    else:
        prompt_path = DATABASE_PLAN_PROMPT_PATH
        if not prompt_path.exists():
            raise FileNotFoundError(f"Database planning prompt template not found at: {DATABASE_PLAN_PROMPT_PATH}")

        prompt_template = prompt_path.read_text(encoding="utf-8")
        rows_str = _format_rows(retrived_rows) if sql_required else "No database records (direct slide edit mode)."

        populated_prompt = (
            prompt_template
            .replace("{{user_query}}", cleaned_query)
            .replace("{{slide_type}}", clean_slide_type)
            .replace("{{slide_info}}", clean_slide_info)
            .replace("{{slide_json}}", llm_slide_json)
            .replace("{{menu}}", menu_str)
            .replace("{{retrived_rows}}", rows_str)
        )

    # 5. Call configured LLM
    llm_cfg = get_agent_config("slide_planning_agent")
    api_key = str(llm_cfg["API_KEY"])
    endpoint_url = resolve_chat_endpoint(llm_cfg["BASE_URL"])

    if not api_key:
        print("[!] Warning: LLM_API_KEY not set for SlidePlanningAgent.")

    request_data = build_llm_payload(
        llm_cfg,
        extra={
            "messages": [{"role": "user", "content": populated_prompt}],
            "response_format": {"type": "json_object"},
        },
    )

    req = urllib.request.Request(
        endpoint_url,
        data=json.dumps(request_data).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "Kelostats-Agent/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            resp_json = json.loads(resp.read().decode("utf-8"))
            raw_content = resp_json["choices"][0]["message"]["content"]
            usage = resp_json.get("usage", {})

            try:
                from app.logs.llm_logger import log_agent_call
                log_agent_call(
                    node_name=f"Node: Slide Planning ({source_clean})",
                    agent_name="Slide Planning Agent",
                    llm_input=populated_prompt,
                    llm_output=raw_content,
                    usage=usage,
                )
            except Exception as log_err:
                print(f"[!] Warning logging slide planning call: {log_err}")

            parsed_data = _extract_json_dict(raw_content)

            # Fallback check (e.g. missing info in documents)
            if isinstance(parsed_data, dict) and parsed_data.get("fallback"):
                fallback_msg = str(parsed_data["fallback"])
                print(f"[*] [SlidePlanningAgent] Fallback detected: {fallback_msg}")
                return {"fallback": fallback_msg}

            plan = SlidePlan.model_validate(parsed_data)

            # Strictly filter picked_components against dynamic DB menu (if menu loaded)
            if menu_list:
                allowed = set(menu_list)
                filtered = [c for c in plan.picked_components if c in allowed]
                # Deduplicate while preserving order
                plan.picked_components = list(dict.fromkeys(filtered))

            print(
                f"[+] [SlidePlanningAgent] Generated content ({len(plan.content)} chars) "
                f"& picked {len(plan.picked_components)} components: {plan.picked_components}"
            )

            return {
                "content": plan.content,
                "picked_components": plan.picked_components,
            }

    except Exception as err:
        print(f"[!] Error in SlidePlanningAgent: {err}. Returning empty plan.")
        return {"content": "", "picked_components": []}
