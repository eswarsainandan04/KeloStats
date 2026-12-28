import json
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

from app.core.storage import get_storage
from app.services.agents.models import (
    get_agent_config,
    resolve_responses_endpoint,
)
from app.services.connectors import app_db_engine
from app.services.presentations.components import (
    format_components_as_text,
    get_component_menu,
    get_picked_components,
    get_template_id_by_project,
)
from app.services.presentations.live_streaming import (
    live_stream_broker,
    stream_responses_api,
)
from app.services.presentations.manager import (
    GetJSONCode,
    _extract_json_only,
    is_empty_slide,
)
from app.services.presentations.overrides import (
    reattach_slide_overrides,
    strip_slide_overrides,
)

PROMPTS_DIR = Path(__file__).resolve().parent.parent.parent / "prompts"
PPT_GENERATION_PROMPT_PATH = PROMPTS_DIR / "presentation" / "ppt_generation_prompt.txt"


def resolve_user_id(project_id: Optional[str] = None, user_id: Optional[str] = None) -> Optional[str]:
    """
    Resolves the authenticated user_id.
    Prefers user_id passed directly from JWT auth / graph state.
    Falls back to querying the workspace table via app_db_engine.
    """
    if user_id and str(user_id).strip():
        return str(user_id).strip()

    if project_id:
        try:
            from sqlalchemy import text
            with app_db_engine.connect() as conn:
                row = conn.execute(
                    text("SELECT user_id FROM workspace WHERE project_id = :pid LIMIT 1;"),
                    {"pid": str(project_id).strip()},
                ).fetchone()
                if row and row[0]:
                    return str(row[0]).strip()
        except Exception as db_err:
            print(f"[!] DB user_id lookup notice for project '{project_id}': {db_err}")

    return None


get_user_id_for_project = resolve_user_id


def _clean_json_response(raw_response: str) -> str:
    """
    Extracts and normalizes a strict JSON object string from LLM output.
    Strips <think> tags, markdown fences, and outer commentary.
    """
    text = (raw_response or "").strip()
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE).strip()

    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
    if match:
        text = match.group(1).strip()

    extracted = _extract_json_only(text)
    return extracted or text


def save_slide_to_storage(
    project_id: str,
    slide_number: int,
    slide_code: str,
    user_id: Optional[str] = None,
) -> bool:
    """
    Saves the generated SlideSpec JSON into storage under:
    workspace/{user_id}/{project_id}/slides/{UUID}.json
    and keeps manifest.json synchronized with .json filenames.
    """
    if not project_id or not slide_code:
        return False

    uid = resolve_user_id(project_id=project_id, user_id=user_id)
    if not uid:
        print(f"[!] Warning: Unable to resolve user_id for project '{project_id}'; skipping slide persistence.")
        return False

    storage = get_storage()
    cleaned_json = _clean_json_response(slide_code) or slide_code.strip()

    # Validate JSON before persisting
    try:
        parsed_obj = json.loads(cleaned_json)
        if isinstance(parsed_obj, dict):
            parsed_obj["slide_number"] = int(slide_number)
            if "canvas" not in parsed_obj:
                parsed_obj["canvas"] = {"width": 1920, "height": 1080}
            if "components" not in parsed_obj or not isinstance(parsed_obj["components"], list):
                parsed_obj["components"] = []
            cleaned_json = json.dumps(parsed_obj, indent=2)
    except Exception as parse_err:
        print(f"[-] [save_slide_to_storage] Invalid JSON generated for Slide {slide_number}: {parse_err}")
        return False

    # 1. Resolve or create filename via manifest.json
    manifest_key = f"workspace/{uid}/{project_id}/manifest.json"
    filename = None
    manifest_items: List[Dict[str, Any]] = []
    manifest_updated = False

    try:
        if storage.exists(manifest_key):
            raw_manifest = storage.read_text(manifest_key)
            parsed = json.loads(raw_manifest)
            manifest_items = parsed if isinstance(parsed, list) else parsed.get("slides", [])
            for item in manifest_items:
                if int(item.get("count", 0)) == slide_number:
                    old_fname = item.get("filename")
                    if item.get("is_blank_slide") is not False:
                        item["is_blank_slide"] = False
                        manifest_updated = True
                    if old_fname and not old_fname.endswith(".json"):
                        filename = f"{old_fname.rsplit('.', 1)[0]}.json"
                        item["filename"] = filename
                        manifest_updated = True
                    else:
                        filename = old_fname
                    break
    except Exception as m_err:
        print(f"[!] Notice reading manifest in save_slide_to_storage: {m_err}")

    if not filename:
        filename = f"{uuid.uuid4()}.json"
        manifest_items.append({"filename": filename, "count": slide_number, "is_blank_slide": False})
        manifest_updated = True

    if manifest_updated:
        manifest_items.sort(key=lambda x: int(x.get("count", 0)))
        for idx, item in enumerate(manifest_items, start=1):
            item["count"] = idx

        manifest_bytes = json.dumps(manifest_items, indent=2).encode("utf-8")
        try:
            if storage.exists(manifest_key):
                storage.update(manifest_key, manifest_bytes, content_type="application/json")
            else:
                storage.create(manifest_key, manifest_bytes, content_type="application/json")
        except Exception as m_save_err:
            print(f"[!] Notice saving updated manifest: {m_save_err}")

    primary_key = f"workspace/{uid}/{project_id}/slides/{filename}"
    content_type = "application/json; charset=utf-8"
    slide_bytes = cleaned_json.encode("utf-8")

    try:
        if storage.exists(primary_key):
            storage.update(primary_key, slide_bytes, content_type=content_type)
        else:
            storage.create(primary_key, slide_bytes, content_type=content_type)
        print(f"[+] [save_slide_to_storage] Saved Slide {slide_number} ({filename}) to storage: {primary_key}")
        return True
    except Exception as upload_err:
        print(f"[-] [save_slide_to_storage] Failed to save Slide {slide_number} to {primary_key}: {upload_err}")
        return False


save_slide_to_s3 = save_slide_to_storage


def PPTGenerationAgent(
    user_query: str,
    slide_plan: Optional[Union[Dict[str, Any], str]] = None,
    slide_number: int = 1,
    project_id: Optional[str] = None,
    user_id: Optional[str] = None,
    svg_code: Optional[str] = None,
    slide_json: Optional[str] = None,
    sql_required: bool = True,
    slide_type: Optional[str] = None,
    slide_info: Optional[str] = None,
    template_id: Optional[str] = None,
    **kwargs,
) -> str:
    """
    Stage 2 — PPT Generation Agent (Dynamic JSON Slide Builder):
    - Receives planning output {"content": "...", "picked_components": [...]}.
    - Resolves template_id from workspace using project_id.
    - Queries ONLY picked_components from template_components table.
    - Formats retrieved components as plain text (NOT JSON):
        component_type: header
        component_properties: {title, eyebrow?, subtitle?}
    - Generates strict SlideSpec JSON for React + Tailwind DOM rendering.
    - Saves generated JSON to workspace/{user_id}/{project_id}/slides/{UUID}.json.
    """
    cleaned_query = (user_query or "").strip()

    # 1. Normalize planning output and extract picked_components
    plan_dict: Dict[str, Any] = {}
    if isinstance(slide_plan, dict):
        plan_dict = slide_plan
    elif isinstance(slide_plan, str) and slide_plan.strip():
        try:
            loaded = json.loads(slide_plan)
            if isinstance(loaded, dict):
                plan_dict = loaded
        except Exception:
            plan_dict = {"content": slide_plan.strip(), "picked_components": []}

    picked_components = plan_dict.get("picked_components") or []
    if not isinstance(picked_components, list):
        picked_components = []

    # Pass ONLY raw Markdown content to PPTGenerationAgent LLM (picked_components is used solely for DB lookup)
    content_markdown = str(plan_dict.get("content", "") or "").strip()

    # 2. Resolve current/previous slide JSON and slide_type BEFORE DB schema lookup
    # so direct edit mode (when planning is skipped) can load schemas for existing slide components.
    resolved_slide_json = slide_json or svg_code
    resolved_slide_type = slide_type

    if not resolved_slide_json and project_id:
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

    # 3. Dynamically resolve template_id and fetch picked components (or existing slide components on direct edit)
    resolved_template_id = (str(template_id).strip() if template_id else None) or get_template_id_by_project(project_id)
    effective_picked = list(picked_components)
    if not effective_picked and resolved_template_id:
        try:
            slide_obj = json.loads(str(resolved_slide_json))
            if isinstance(slide_obj, dict):
                effective_picked = [
                    str(comp.get("type")).strip()
                    for comp in (slide_obj.get("components") or [])
                    if isinstance(comp, dict) and comp.get("type")
                ]
        except Exception:
            effective_picked = []
        if not effective_picked:
            effective_picked = get_component_menu(resolved_template_id)

    fetched_components = (
        get_picked_components(resolved_template_id, effective_picked)
        if resolved_template_id and effective_picked
        else []
    )
    components_text = format_components_as_text(fetched_components)
    print(
        f"[*] [PPTGenerationAgent] template_id={resolved_template_id} | "
        f"loaded {len(fetched_components)}/{len(effective_picked)} picked component schema(s) from DB"
    )

    if not content_markdown and not sql_required:
        content_markdown = (
            "(Direct slide edit mode — planning skipped. "
            "Preserve existing slide facts/numbers and apply only the visual, layout, or copy updates requested in User Query.)"
        )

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

    # 4. Strip user UI overrides so LLM never sees or burns tokens on `overrides`
    llm_slide_json, extracted_overrides = strip_slide_overrides(resolved_slide_json)
    preserved_overrides = extracted_overrides if clean_slide_type == "current" else {}

    # Read and populate prompt template
    if not PPT_GENERATION_PROMPT_PATH.exists():
        raise FileNotFoundError(f"PPT generation prompt template not found at: {PPT_GENERATION_PROMPT_PATH}")

    prompt_template = PPT_GENERATION_PROMPT_PATH.read_text(encoding="utf-8")

    populated_prompt = (
        prompt_template
        .replace("{{slide_type}}", clean_slide_type)
        .replace("{{slide_info}}", clean_slide_info)
        .replace("{{slide_json}}", llm_slide_json)
        .replace("{{content}}", content_markdown)
        .replace("{{components}}", components_text)
        .replace("{{user_query}}", cleaned_query)
    )

    # 5. Call configured Responses API endpoint over SSE streaming (all config strictly from .env)
    llm_cfg = get_agent_config("ppt_generation_agent")
    api_key = str(llm_cfg["API_KEY"]).strip()
    model = str(llm_cfg["MODEL_NAME"]).strip()
    base_url = str(llm_cfg["BASE_URL"]).strip()
    if not base_url:
        raise ValueError("PPT_GENERATION_LLM_BASE_URL is not set in environment or .env file.")
    if not model:
        raise ValueError("PPT_GENERATION_LLM_MODEL is not set in environment or .env file.")
    if not api_key:
        raise ValueError("PPT_GENERATION_LLM_API_KEY is not set in environment or .env file.")

    endpoint_url = resolve_responses_endpoint(base_url)
    reasoning_cfg = llm_cfg.get("REASONING") if isinstance(llm_cfg.get("REASONING"), dict) else None

    stream_uid = resolve_user_id(project_id=project_id, user_id=user_id)
    stream_enabled = bool(project_id and stream_uid)
    chunk_count = 0

    if stream_enabled:
        live_stream_broker.publish_start(
            user_id=stream_uid,
            project_id=project_id,
            slide_number=slide_number,
            template_id=resolved_template_id,
            model=model,
        )

    def _on_stream_chunk(delta: str) -> None:
        nonlocal chunk_count
        chunk_count += 1
        if stream_enabled:
            live_stream_broker.publish_delta(
                user_id=stream_uid,
                project_id=project_id,
                slide_number=slide_number,
                delta=delta,
            )

    print(
        f"[*] [PPTGenerationAgent] Live streaming Slide {slide_number} "
        f"(model={model}, endpoint={endpoint_url}, stream_enabled={stream_enabled})"
    )

    try:
        raw_content, usage = stream_responses_api(
            endpoint_url=endpoint_url,
            api_key=api_key,
            model=model,
            input_text=populated_prompt,
            temperature=llm_cfg["TEMPERATURE"],
            max_output_tokens=llm_cfg["MAX_TOKENS"],
            reasoning=reasoning_cfg,
            on_chunk=_on_stream_chunk,
            timeout_seconds=120.0,
        )
    except Exception as stream_err:
        if stream_enabled:
            live_stream_broker.publish_error(
                user_id=stream_uid,
                project_id=project_id,
                slide_number=slide_number,
                error=str(stream_err),
            )
        raise

    print(
        f"[+] [PPTGenerationAgent] Live stream completed for Slide {slide_number} "
        f"({len(raw_content)} chars, {chunk_count} chunk(s))"
    )

    try:
        from app.logs.llm_logger import log_agent_call
        log_agent_call(
            node_name="Node: PPT Generation",
            agent_name="PPT Generation Agent",
            llm_input=populated_prompt,
            llm_output=raw_content,
            usage=usage,
        )
    except Exception as log_err:
        print(f"[!] Warning logging PPT generation interaction: {log_err}")

    generated_json = _clean_json_response(raw_content)

    # Normalize & validate JSON structure before emitting complete & saving
    parsed_slide: Optional[Dict[str, Any]] = None
    try:
        candidate = json.loads(generated_json)
        if isinstance(candidate, dict):
            candidate["slide_number"] = int(slide_number)
            if "canvas" not in candidate:
                candidate["canvas"] = {"width": 1920, "height": 1080}
            if "components" not in candidate or not isinstance(candidate["components"], list):
                candidate["components"] = []
            # Re-attach preserved user overrides for matching component IDs on current slide
            candidate, generated_json = reattach_slide_overrides(candidate, preserved_overrides)
            parsed_slide = candidate
    except Exception as parse_err:
        print(f"[!] Warning: PPTGenerationAgent output failed JSON validation: {parse_err}")

    # Emit final validated SlideSpec immediately before storage write for crisp zero-delay reveal
    if stream_enabled:
        if parsed_slide is not None:
            live_stream_broker.publish_complete(
                user_id=stream_uid,
                project_id=project_id,
                slide_number=slide_number,
                slide_json=parsed_slide,
                total_chars=len(raw_content),
                usage=usage,
            )
        else:
            live_stream_broker.publish_error(
                user_id=stream_uid,
                project_id=project_id,
                slide_number=slide_number,
                error="Generated slide JSON failed validation.",
            )

    # 6. Persist generated SlideSpec JSON to storage
    if project_id:
        save_slide_to_storage(
            project_id=project_id,
            slide_number=slide_number,
            slide_code=generated_json,
            user_id=user_id,
        )

    return generated_json
