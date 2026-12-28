import copy
import json
import uuid
from typing import Any, Dict, List, Optional, Tuple, Union

OVERRIDES_KEY = "overrides"


def _prune_empty(value: Any) -> Any:
    """Recursively removes None and empty dicts while preserving numbers, booleans, and strings."""
    if isinstance(value, dict):
        cleaned: Dict[str, Any] = {}
        for k, v in value.items():
            if v is None:
                continue
            pruned = _prune_empty(v)
            if isinstance(pruned, dict) and not pruned:
                continue
            cleaned[k] = pruned
        return cleaned
    return value


def _deep_merge(target: Dict[str, Any], patch: Dict[str, Any]) -> Dict[str, Any]:
    """Immutably deep-merges patch into target; None values delete keys."""
    result = copy.deepcopy(target)
    for key, val in patch.items():
        if val is None:
            result.pop(key, None)
        elif isinstance(val, dict) and isinstance(result.get(key), dict):
            merged = _deep_merge(result[key], val)
            if merged:
                result[key] = merged
            else:
                result.pop(key, None)
        else:
            result[key] = copy.deepcopy(val)
    return result


def normalize_slide_overrides(slide_dict: Dict[str, Any]) -> Dict[str, Any]:
    """Removes empty override entries and deletes the top-level overrides key when empty."""
    result = copy.deepcopy(slide_dict)
    raw_overrides = result.get(OVERRIDES_KEY)
    if not isinstance(raw_overrides, dict):
        result.pop(OVERRIDES_KEY, None)
        return result

    cleaned = _prune_empty(raw_overrides)
    if isinstance(cleaned, dict) and cleaned:
        result[OVERRIDES_KEY] = cleaned
    else:
        result.pop(OVERRIDES_KEY, None)
    return result


def strip_slide_overrides(
    slide_json: Optional[Union[str, Dict[str, Any]]]
) -> Tuple[str, Dict[str, Any]]:
    """
    Removes the top-level `overrides` object before sending slide JSON to any LLM.
    Returns `(clean_json_str, extracted_overrides_dict)`.
    """
    if slide_json is None:
        return "", {}

    if isinstance(slide_json, dict):
        parsed = copy.deepcopy(slide_json)
    else:
        raw = str(slide_json).strip()
        if not raw:
            return "", {}
        try:
            parsed = json.loads(raw)
        except Exception:
            return raw, {}

    if not isinstance(parsed, dict):
        return json.dumps(parsed, indent=2), {}

    extracted = parsed.pop(OVERRIDES_KEY, None)
    overrides = extracted if isinstance(extracted, dict) else {}
    cleaned_overrides = _prune_empty(overrides) if overrides else {}
    return json.dumps(parsed, indent=2), (cleaned_overrides if isinstance(cleaned_overrides, dict) else {})


def reattach_slide_overrides(
    slide_json: Union[str, Dict[str, Any]],
    overrides: Optional[Dict[str, Any]],
) -> Tuple[Dict[str, Any], str]:
    """
    Re-attaches preserved `overrides` entries ONLY for component IDs that still exist
    in the LLM's generated slide JSON (plus optional `__slide__` key).
    Omits `overrides` entirely if empty.
    """
    if isinstance(slide_json, dict):
        parsed = copy.deepcopy(slide_json)
    else:
        parsed = json.loads(str(slide_json))

    if not isinstance(parsed, dict):
        raise ValueError("Slide JSON must be an object.")

    if isinstance(overrides, dict) and overrides:
        component_ids = {
            str(comp.get("id")).strip()
            for comp in (parsed.get("components") or [])
            if isinstance(comp, dict) and comp.get("id")
        }
        kept: Dict[str, Any] = {}
        for key, val in overrides.items():
            if key == "__slide__" or str(key).strip() in component_ids:
                pruned = _prune_empty(val)
                if isinstance(pruned, dict) and pruned:
                    kept[key] = pruned
        if kept:
            existing = parsed.get(OVERRIDES_KEY)
            if isinstance(existing, dict):
                parsed[OVERRIDES_KEY] = _deep_merge(kept, existing)
            else:
                parsed[OVERRIDES_KEY] = kept

    parsed = normalize_slide_overrides(parsed)
    return parsed, json.dumps(parsed, indent=2)


def _find_component_index(components: List[Dict[str, Any]], component_id: str) -> int:
    for idx, comp in enumerate(components):
        if isinstance(comp, dict) and str(comp.get("id")) == str(component_id):
            return idx
    return -1


def apply_editor_action(
    slide_dict: Dict[str, Any],
    action: str,
    component_id: Optional[str] = None,
    override_patch: Optional[Dict[str, Any]] = None,
    position: Optional[Dict[str, Any]] = None,
    content_patch: Optional[Dict[str, Any]] = None,
    component: Optional[Dict[str, Any]] = None,
    slide_props: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Dynamically applies a granular editor action to a SlideSpec dictionary,
    managing the lazy `overrides` layer cleanly.
    """
    slide = copy.deepcopy(slide_dict)
    components = slide.get("components")
    if not isinstance(components, list):
        components = []
        slide["components"] = components

    act = (action or "update_slide").strip().lower()

    if act == "update_override":
        if not component_id:
            raise ValueError("component_id is required for update_override.")
        if not isinstance(override_patch, dict):
            raise ValueError("override_patch object is required for update_override.")
        existing_overrides = slide.get(OVERRIDES_KEY) if isinstance(slide.get(OVERRIDES_KEY), dict) else {}
        current_entry = existing_overrides.get(component_id) if isinstance(existing_overrides.get(component_id), dict) else {}
        merged_entry = _deep_merge(current_entry, override_patch)
        if merged_entry:
            existing_overrides[component_id] = merged_entry
        else:
            existing_overrides.pop(component_id, None)
        slide[OVERRIDES_KEY] = existing_overrides

    elif act == "clear_override":
        existing_overrides = slide.get(OVERRIDES_KEY)
        if isinstance(existing_overrides, dict):
            if component_id:
                existing_overrides.pop(component_id, None)
            else:
                existing_overrides.clear()
            slide[OVERRIDES_KEY] = existing_overrides

    elif act == "update_position":
        if not component_id or not isinstance(position, dict):
            raise ValueError("component_id and position are required for update_position.")
        idx = _find_component_index(components, component_id)
        if idx == -1:
            raise KeyError(f"Component '{component_id}' not found on slide.")
        current_pos = components[idx].get("position") if isinstance(components[idx].get("position"), dict) else {}
        components[idx]["position"] = {**current_pos, **position}

    elif act == "update_content":
        if not component_id or not isinstance(content_patch, dict):
            raise ValueError("component_id and content_patch are required for update_content.")
        idx = _find_component_index(components, component_id)
        if idx == -1:
            raise KeyError(f"Component '{component_id}' not found on slide.")
        current_content = components[idx].get("content") if isinstance(components[idx].get("content"), dict) else {}
        components[idx]["content"] = _deep_merge(current_content, content_patch)

    elif act == "delete_component":
        if not component_id:
            raise ValueError("component_id is required for delete_component.")
        idx = _find_component_index(components, component_id)
        if idx == -1:
            raise KeyError(f"Component '{component_id}' not found on slide.")
        components.pop(idx)
        existing_overrides = slide.get(OVERRIDES_KEY)
        if isinstance(existing_overrides, dict):
            existing_overrides.pop(component_id, None)

    elif act == "duplicate_component":
        if not component_id:
            raise ValueError("component_id is required for duplicate_component.")
        idx = _find_component_index(components, component_id)
        if idx == -1:
            raise KeyError(f"Component '{component_id}' not found on slide.")
        cloned = copy.deepcopy(components[idx])
        new_id = f"{cloned.get('type', 'comp')}_{uuid.uuid4().hex[:6]}"
        cloned["id"] = new_id
        pos = cloned.get("position") if isinstance(cloned.get("position"), dict) else {}
        pos["x"] = int(pos.get("x", 100)) + 32
        pos["y"] = int(pos.get("y", 100)) + 32
        pos["zIndex"] = int(pos.get("zIndex", 1)) + 1
        cloned["position"] = pos
        components.append(cloned)

        existing_overrides = slide.get(OVERRIDES_KEY)
        if isinstance(existing_overrides, dict) and component_id in existing_overrides:
            existing_overrides[new_id] = copy.deepcopy(existing_overrides[component_id])

    elif act == "add_component":
        if not isinstance(component, dict):
            raise ValueError("component object is required for add_component.")
        new_comp = copy.deepcopy(component)
        if not new_comp.get("id"):
            new_comp["id"] = f"{new_comp.get('type', 'comp')}_{uuid.uuid4().hex[:6]}"
        components.append(new_comp)

    elif act == "update_slide_props":
        if not isinstance(slide_props, dict):
            raise ValueError("slide_props object is required for update_slide_props.")
        for k, v in slide_props.items():
            if k == OVERRIDES_KEY or k == "components":
                continue
            if v is None:
                slide.pop(k, None)
            else:
                slide[k] = v

    elif act != "update_slide":
        raise ValueError(f"Unsupported editor action '{action}'.")

    return normalize_slide_overrides(slide)
