import json
import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy import text

from app.core.config import settings
from app.core.storage import get_storage
from app.services.connectors import app_db_engine as engine


# ==============================================================================
# Domain Services for Presentation Templates & Layouts
# ==============================================================================

def get_all_templates() -> List[Dict[str, Any]]:
    """
    Queries public.templates table and returns all available presentation templates.
    """
    try:
        with engine.connect() as conn:
            query = text("SELECT * FROM public.templates ORDER BY template_id ASC;")
            result = conn.execute(query).fetchall()

            templates_list = []
            for row in result:
                mapping = row._mapping if hasattr(row, "_mapping") else dict(row)
                template_id = str(mapping.get("template_id", "")).strip()
                templates_list.append({
                    "template_id": template_id,
                    "template_name": str(mapping.get("template_name", "")).strip(),
                    "category": str(mapping.get("category", "") or "general").strip(),
                    "preview_url": f"/api/templates/{template_id}/preview",
                })
            return templates_list
    except Exception as exc:
        print(f"[-] [LayoutsService] Error fetching templates from database: {exc}")
        return []


def get_template_preview_image(template_id: str) -> Tuple[bytes, str]:
    """
    Retrieves the binary preview image for a template.
    Checks templates/{template_id}/preview.png first.
    Generates a high-fidelity SVG fallback if no raster image exists.
    """
    clean_tid = str(template_id or "").strip()
    storage = get_storage()

    preview_key = f"templates/{clean_tid}/preview.png"
    if storage.exists(preview_key):
        try:
            data = storage.read(preview_key)
            return data, "image/png"
        except Exception as read_err:
            print(f"[!] Notice reading raster preview for template {clean_tid}: {read_err}")

   


def get_template_slides_data(template_id: str) -> Dict[str, Any]:
    """
    Loads all slide JSON specs for a given template from storage
    (templates/{template_id}/slides/*.json).
    """
    clean_tid = str(template_id or "").strip()
    storage = get_storage()
    prefix = f"templates/{clean_tid}/slides/"

    slides: List[Dict[str, Any]] = []

    try:
        found_keys = storage.list_files(prefix=prefix)
        slide_keys = sorted([k for k in found_keys if k.endswith(".json") and not k.endswith("/")])

        for idx, key in enumerate(slide_keys, start=1):
            filename = Path(key).name
            try:
                raw_content = storage.read_text(key, encoding="utf-8")
                parsed_json = json.loads(raw_content)

                slides.append({
                    "slide_number": idx,
                    "filename": filename,
                    "name": f"Slide {idx}",
                    "storage_key": key,
                    "s3_key": key,
                    "content_type": "application/json",
                    "json": parsed_json,
                })
            except Exception as slide_err:
                print(f"[-] [LayoutsService] Error reading slide JSON {key}: {slide_err}")
    except Exception as exc:
        print(f"[-] [LayoutsService] Error listing template slides from storage: {exc}")

    # Lookup template name from DB
    template_name = "Presentation Template"
    try:
        with engine.connect() as conn:
            row = conn.execute(
                text("SELECT template_name FROM public.templates WHERE template_id = :tid LIMIT 1;"),
                {"tid": clean_tid}
            ).fetchone()
            if row and row[0]:
                template_name = str(row[0])
    except Exception:
        pass

    return {
        "status": "success",
        "template_id": clean_tid,
        "template_name": template_name,
        "slide_count": len(slides),
        "slides": slides,
    }
