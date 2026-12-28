import json
import re
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.services.agents.models import build_llm_payload, get_agent_config, resolve_chat_endpoint
from app.services.connectors.schema import schema_input

PROMPTS_SQL_DIR = Path(__file__).resolve().parent.parent.parent / "prompts" / "sql"
PROMPT_TEMPLATE_PATH = PROMPTS_SQL_DIR / "schema_filter_prompt.txt"


FilteredTableItem = schema_input.FilteredTableColumns


def _resolve_prompt_path() -> Path:
    if PROMPT_TEMPLATE_PATH.exists():
        return PROMPT_TEMPLATE_PATH
    raise FileNotFoundError(
        f"Schema filter prompt template not found at: {PROMPT_TEMPLATE_PATH}"
    )


def _extract_json_array(raw_content: str) -> List[Dict[str, Any]]:
    """Strips optional <think> tags or markdown fences and parses the JSON array."""
    text = (raw_content or "").strip()
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE).strip()

    if "```" in text:
        match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
        if match:
            text = match.group(1).strip()

    first_bracket = text.find("[")
    last_bracket = text.rfind("]")
    first_brace = text.find("{")
    last_brace = text.rfind("}")

    # Prefer array slice if a JSON array is present
    if first_bracket != -1 and last_bracket != -1 and last_bracket > first_bracket:
        if first_brace == -1 or first_bracket < first_brace:
            parsed = json.loads(text[first_bracket:last_bracket + 1])
            if isinstance(parsed, list):
                return parsed

    parsed_any = json.loads(text)
    if isinstance(parsed_any, list):
        return parsed_any
    if isinstance(parsed_any, dict):
        for key in ("tables", "selected_tables", "result", "schema"):
            val = parsed_any.get(key)
            if isinstance(val, list):
                return val
        if "table_name" in parsed_any:
            return [parsed_any]
    return []


def _validate_and_enrich_selection(
    raw_items: List[Dict[str, Any]],
    schema_data: Optional[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Validates picked table and column names against schema_data (case-normalized)
    and automatically preserves PK and FK columns of every selected table so JOINs never break.
    """
    if not schema_data:
        cleaned: List[Dict[str, Any]] = []
        for item in raw_items:
            validated = FilteredTableItem.model_validate(item)
            t_name = validated.table_name.strip()
            cols = list(dict.fromkeys(str(c).strip() for c in validated.columns if str(c).strip()))
            if t_name:
                cleaned.append({"table_name": t_name, "columns": cols})
        return cleaned

    tables = schema_data.get("tables") or []
    table_lookup: Dict[str, Dict[str, Any]] = {}
    for tbl in tables:
        t_name = str(tbl.get("table_name") or "").strip()
        if t_name:
            table_lookup[t_name.lower()] = tbl

    merged: Dict[str, List[str]] = {}
    for item in raw_items:
        validated = FilteredTableItem.model_validate(item)
        tbl_meta = table_lookup.get(validated.table_name.strip().lower())
        if not tbl_meta:
            continue

        exact_tname = str(tbl_meta.get("table_name")).strip()
        col_summary = tbl_meta.get("column_wise_summary") or []
        col_lookup = {
            str(c.get("column_name")).strip().lower(): str(c.get("column_name")).strip()
            for c in col_summary
            if c.get("column_name")
        }
        picked_cols: List[str] = []
        for c in validated.columns:
            exact_c = col_lookup.get(str(c).strip().lower())
            if exact_c:
                picked_cols.append(exact_c)

        # Pass only the exact columns selected by the agent
        combined = list(dict.fromkeys([*merged.get(exact_tname, []), *picked_cols]))
        merged[exact_tname] = combined

    return [{"table_name": t_name, "columns": cols} for t_name, cols in merged.items()]


def SchemaFilterAgent(
    user_query: str,
    database_id: Optional[str] = None,
    schema_filter_text: Optional[str] = None,
    schema_data: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    """
    Schema Filter Agent (Schema Linking):
    - Takes user_query and compact schema skeleton from schema_filter_input_text().
    - Returns ONLY relevant tables and exact column names (preserving PK/FK join keys):
      [{"table_name": "...", "columns": ["...", ...]}]
    """
    cleaned_query = str(user_query or "").strip()
    if not cleaned_query:
        return []

    resolved_schema = schema_data
    if resolved_schema is None and database_id:
        resolved_schema = schema_input._fetch_schema_from_db(database_id)

    resolved_filter_text = (schema_filter_text or "").strip()
    if not resolved_filter_text:
        resolved_filter_text = schema_input.schema_filter_input_text(
            database_id=database_id,
            schema_data=resolved_schema,
        )

    prompt_path = _resolve_prompt_path()
    prompt_template = prompt_path.read_text(encoding="utf-8")

    populated_prompt = (
        prompt_template
        .replace("{{user_query}}", cleaned_query)
        .replace("{{schema_filter_input_text}}", resolved_filter_text)
    )

    llm_cfg = get_agent_config("schema_filter_agent")
    api_key = str(llm_cfg["API_KEY"])

    if not api_key:
        raise ValueError("LLM_API_KEY is not set in environment or .env file.")

    endpoint_url = resolve_chat_endpoint(llm_cfg["BASE_URL"])

    request_data = build_llm_payload(
        llm_cfg,
        extra={"messages": [{"role": "user", "content": populated_prompt}]},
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
        with urllib.request.urlopen(req, timeout=45) as resp:
            resp_json = json.loads(resp.read().decode("utf-8"))
            raw_content = resp_json["choices"][0]["message"]["content"]
            usage = resp_json.get("usage", {})

            try:
                from app.logs.llm_logger import log_agent_call
                log_agent_call(
                    node_name="Node: Schema Filter",
                    agent_name="Schema Filter Agent",
                    llm_input=populated_prompt,
                    llm_output=raw_content,
                    usage=usage,
                )
            except Exception as log_err:
                print(f"[!] Warning logging schema filter interaction: {log_err}")

            raw_items = _extract_json_array(raw_content)
            filtered = _validate_and_enrich_selection(raw_items, resolved_schema)

            # Compulsory Pydantic validation via schema_input.FilteredSchemaSelection
            if not filtered and resolved_schema:
                fallback_items = [
                    {
                        "table_name": str(tbl.get("table_name")).strip(),
                        "columns": [
                            str(c.get("column_name")).strip()
                            for c in (tbl.get("column_wise_summary") or [])
                            if c.get("column_name")
                        ],
                    }
                    for tbl in (resolved_schema.get("tables") or [])
                    if tbl.get("table_name")
                ]
                validated_fallback = schema_input.FilteredSchemaSelection.model_validate({"tables": fallback_items})
                return [item.model_dump() for item in validated_fallback.tables]

            validated_result = schema_input.FilteredSchemaSelection.model_validate({"tables": filtered})
            return [item.model_dump() for item in validated_result.tables]

    except urllib.error.HTTPError as http_err:
        err_msg = http_err.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"LLM API Error ({http_err.code}): {err_msg}") from http_err
    except Exception as err:
        print(f"[!] Warning in SchemaFilterAgent: {err}. Falling back to full schema.")
        if resolved_schema:
            fallback_items = [
                {
                    "table_name": str(tbl.get("table_name")).strip(),
                    "columns": [
                        str(c.get("column_name")).strip()
                        for c in (tbl.get("column_wise_summary") or [])
                        if c.get("column_name")
                    ],
                }
                for tbl in (resolved_schema.get("tables") or [])
                if tbl.get("table_name")
            ]
            validated_fallback = schema_input.FilteredSchemaSelection.model_validate({"tables": fallback_items})
            return [item.model_dump() for item in validated_fallback.tables]
        return []


__all__ = ["SchemaFilterAgent", "FilteredTableItem"]
