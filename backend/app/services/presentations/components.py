import json
from typing import Any, Dict, List, Optional

from sqlalchemy import text

from app.services.connectors import app_db_engine as engine


def get_template_id_by_project(project_id: Optional[str]) -> Optional[str]:
    """Fetches template_id for a given project_id from the workspace table."""
    clean_pid = str(project_id or "").strip()
    if not clean_pid:
        return None

    try:
        with engine.connect() as conn:
            row = conn.execute(
                text("SELECT template_id FROM workspace WHERE project_id = :project_id LIMIT 1;"),
                {"project_id": clean_pid},
            ).fetchone()
            if row and row[0]:
                return str(row[0]).strip()
    except Exception as exc:
        print(f"[TemplateComponents] [-] Error fetching template_id for project '{clean_pid}': {exc}")

    return None


def get_component_menu(template_id: Optional[str]) -> List[str]:
    """Returns ordered list of available component_type names for a template_id."""
    clean_tid = str(template_id or "").strip()
    if not clean_tid:
        return []

    try:
        with engine.connect() as conn:
            rows = conn.execute(
                text(
                    """
                    SELECT component_type
                    FROM template_components
                    WHERE template_id = :template_id
                    ORDER BY id ASC;
                    """
                ),
                {"template_id": clean_tid},
            ).fetchall()
            return [str(r[0]).strip() for r in rows if r and r[0]]
    except Exception as exc:
        print(f"[TemplateComponents] [-] Error fetching component menu for template '{clean_tid}': {exc}")
        return []


def get_picked_components(
    template_id: Optional[str],
    picked_components: List[str],
) -> List[Dict[str, Any]]:
    """
    Fetches component_type and props_schema from template_components
    strictly matching picked_components for the given template_id.
    """
    clean_tid = str(template_id or "").strip()
    clean_picked = [str(c).strip() for c in (picked_components or []) if str(c).strip()]

    if not clean_tid or not clean_picked:
        return []

    # Deduplicate while preserving order
    unique_picked = list(dict.fromkeys(clean_picked))

    try:
        with engine.connect() as conn:
            rows = conn.execute(
                text(
                    """
                    SELECT component_type, props_schema
                    FROM template_components
                    WHERE template_id = :template_id
                      AND component_type = ANY(:picked_components)
                    ORDER BY id ASC;
                    """
                ),
                {
                    "template_id": clean_tid,
                    "picked_components": unique_picked,
                },
            ).fetchall()

            results: List[Dict[str, Any]] = []
            for row in rows:
                c_type = str(row[0]).strip()
                raw_schema = row[1]
                if isinstance(raw_schema, str):
                    try:
                        parsed_schema = json.loads(raw_schema)
                    except Exception:
                        parsed_schema = raw_schema
                else:
                    parsed_schema = raw_schema
                results.append(
                    {
                        "component_type": c_type,
                        "props_schema": parsed_schema,
                    }
                )
            return results
    except Exception as exc:
        print(f"[TemplateComponents] [-] Error fetching picked components for template '{clean_tid}': {exc}")
        return []


def _format_value_hint(key: str, val: Any) -> str:
    """Formats a single props_schema field into compact readable plain text."""
    if isinstance(val, dict):
        inner = ", ".join(_format_value_hint(k, v) for k, v in val.items())
        return f"{key}: {{{inner}}}"

    if isinstance(val, list):
        if len(val) == 1 and isinstance(val[0], dict):
            inner = ", ".join(_format_value_hint(k, v) for k, v in val[0].items())
            return f"{key}: [{{{inner}}}]"
        if len(val) == 1:
            return f"{key}: [{val[0]}]"
        return f"{key}: [{', '.join(str(x) for x in val)}]"

    desc = str(val or "").strip()
    lower = desc.lower()
    is_optional = "optional" in lower
    opt_mark = "?" if is_optional else ""

    # Include enum options cleanly if present (e.g. "left | center | right (optional)")
    if "|" in desc:
        enum_part = desc.split("(")[0].strip()
        return f"{key}{opt_mark} ({enum_part})"

    return f"{key}{opt_mark}"


def format_components_as_text(components: List[Dict[str, Any]]) -> str:
    """
    Formats retrieved template_components rows into clean plain text (NOT JSON):

    component_type: header
    component_properties: {title, eyebrow?, subtitle?, ...}
    """
    if not components:
        return "No components retrieved."

    blocks: List[str] = []
    for item in components:
        c_type = str(item.get("component_type") or "").strip()
        schema = item.get("props_schema")

        if isinstance(schema, dict):
            props_text = ", ".join(_format_value_hint(k, v) for k, v in schema.items())
            formatted_props = f"{{{props_text}}}"
        else:
            formatted_props = str(schema or "{}").strip()

        blocks.append(
            f"component_type: {c_type}\ncomponent_properties: {formatted_props}"
        )

    return "\n\n".join(blocks)
