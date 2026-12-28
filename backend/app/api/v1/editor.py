import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.core.auth import get_current_user_id
from app.services.presentations import GetJSONCode, get_workspace, upload_slide_content
from app.services.presentations.overrides import (
    OVERRIDES_KEY,
    apply_editor_action,
    normalize_slide_overrides,
)

router = APIRouter(tags=["Workspace Editor"])


# ==============================================================================
# Pydantic Request Models
# ==============================================================================

class SlideToolsUpdateRequest(BaseModel):
    user_id: Optional[str] = None
    project_id: str
    slide_number: int
    svg_code: Optional[str] = None
    slide_code: Optional[str] = None
    slide_json: Optional[Dict[str, Any]] = None
    action: Optional[str] = "update_slide"
    component_id: Optional[str] = None
    override_patch: Optional[Dict[str, Any]] = None
    position: Optional[Dict[str, Any]] = None
    content_patch: Optional[Dict[str, Any]] = None
    component: Optional[Dict[str, Any]] = None
    slide_props: Optional[Dict[str, Any]] = None


# ==============================================================================
# Editor Endpoints
# ==============================================================================

@router.post("/workspace/editor/tools", summary="Update slide JSON or component overrides from editor")
def update_slide_tools_endpoint(
    payload: SlideToolsUpdateRequest,
    authenticated_user_id: str = Depends(get_current_user_id),
) -> Dict[str, Any]:
    """
    Unified endpoint for PowerPoint-style slide editing:
    - Supports full `update_slide` saves (`slide_code`, `svg_code`, or `slide_json`)
    - Supports granular actions (`update_override`, `clear_override`, `update_position`,
      `update_content`, `delete_component`, `duplicate_component`, `add_component`,
      `update_slide_props`) with lazy `overrides` creation/pruning.
    - Persists updated slide JSON to storage and keeps manifest.json synchronized.
    """
    effective_user_id = authenticated_user_id or payload.user_id
    if not effective_user_id or not payload.project_id or not payload.slide_number:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="user_id, project_id, and slide_number are required.",
        )

    uid = str(effective_user_id).strip()
    pid = payload.project_id.strip()
    action = (payload.action or "update_slide").strip().lower()

    # Validate workspace ownership before writing
    try:
        ws = get_workspace(project_id=pid, user_id=uid)
    except Exception:
        ws = None
    if ws is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Workspace not found or access denied.",
        )

    raw_slide_str = (payload.slide_code or payload.svg_code or "").strip()

    try:
        if action == "update_slide":
            if payload.slide_json is not None:
                slide_dict = payload.slide_json
            elif raw_slide_str:
                try:
                    slide_dict = json.loads(raw_slide_str)
                except json.JSONDecodeError as parse_err:
                    # Preserve non-JSON legacy payloads untouched
                    upload_slide_content(
                        user_id=uid,
                        project_id=pid,
                        slide_number=payload.slide_number,
                        slide_content=raw_slide_str,
                    )
                    return {
                        "status": "success",
                        "message": f"Updated slide {payload.slide_number} in project {pid}",
                        "slide_number": payload.slide_number,
                        "svg_code": raw_slide_str,
                        "slide_code": raw_slide_str,
                    }
            else:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="slide_code or slide_json is required for update_slide.",
                )

            if not isinstance(slide_dict, dict):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Slide JSON must be an object.",
                )

            slide_dict["slide_number"] = int(payload.slide_number)
            updated_dict = normalize_slide_overrides(slide_dict)
        else:
            # Granular editor action: load base slide from payload or storage
            if payload.slide_json is not None:
                base_dict = payload.slide_json
            elif raw_slide_str:
                base_dict = json.loads(raw_slide_str)
            else:
                stored_raw = GetJSONCode(project_id=pid, slide_number=payload.slide_number, user_id=uid)
                if not stored_raw or not str(stored_raw).strip():
                    base_dict = {
                        "slide_number": int(payload.slide_number),
                        "variant": "content",
                        "canvas": {"width": 1920, "height": 1080},
                        "components": [],
                    }
                else:
                    base_dict = json.loads(stored_raw)

            updated_dict = apply_editor_action(
                slide_dict=base_dict,
                action=action,
                component_id=payload.component_id,
                override_patch=payload.override_patch,
                position=payload.position,
                content_patch=payload.content_patch,
                component=payload.component,
                slide_props=payload.slide_props,
            )
            updated_dict["slide_number"] = int(payload.slide_number)

        updated_str = json.dumps(updated_dict, indent=2)
        upload_slide_content(
            user_id=uid,
            project_id=pid,
            slide_number=payload.slide_number,
            slide_content=updated_str,
        )
        print(f"[+] [/api/workspace/editor/tools] Slide {payload.slide_number} ({action}) updated for project {pid}")

        return {
            "status": "success",
            "message": f"Successfully updated slide {payload.slide_number} design in project {pid}",
            "slide_number": payload.slide_number,
            "action": action,
            "svg_code": updated_str,
            "slide_code": updated_str,
            "slide_json": updated_dict,
            "overrides": updated_dict.get(OVERRIDES_KEY),
        }
    except HTTPException:
        raise
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        ) from val_err
    except KeyError as key_err:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(key_err),
        ) from key_err
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to persist slide design changes: {str(exc)}",
        ) from exc
