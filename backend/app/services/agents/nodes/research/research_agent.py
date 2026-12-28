import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

import httpx

from app.services.agents.models import build_llm_payload, get_agent_config, resolve_chat_endpoint

PROMPTS_DIR = Path(__file__).resolve().parent.parent.parent / "prompts"
RESEARCH_PROMPT_PATH = PROMPTS_DIR / "research" / "research_agent_prompt.txt"


def _clean_research_response(raw_response: str) -> str:
    """Strips reasoning tags and outer markdown fences if the entire reply is wrapped."""
    text = (raw_response or "").strip()
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE).strip()

    match = re.match(r"^```(?:markdown|md|text)?\s*([\s\S]*?)\s*```$", text, re.IGNORECASE)
    if match:
        text = match.group(1).strip()

    return text


def _extract_from_responses_api(resp_json: Dict[str, Any]) -> Tuple[str, List[Dict[str, str]]]:
    """
    Parses OpenRouter Responses API (/api/v1/responses) output blocks:
      output -> [{type: "message", content: [{type: "output_text", text, annotations}]}]
    Returns (text, citations_list).
    """
    text_parts: List[str] = []
    citations: List[Dict[str, str]] = []
    seen_urls = set()

    for item in resp_json.get("output") or []:
        if not isinstance(item, dict):
            continue
        if item.get("type") != "message":
            continue
        for part in item.get("content") or []:
            if not isinstance(part, dict):
                continue
            if part.get("type") == "output_text" and part.get("text"):
                text_parts.append(str(part["text"]))
            for ann in part.get("annotations") or []:
                if not isinstance(ann, dict):
                    continue
                if ann.get("type") == "url_citation" and ann.get("url"):
                    url = str(ann["url"]).strip()
                    if url and url not in seen_urls and not ann.get("uncited"):
                        seen_urls.add(url)
                        citations.append({
                            "url": url,
                            "title": str(ann.get("title") or "").strip(),
                        })

    combined_text = "\n".join(text_parts).strip()
    if not combined_text and isinstance(resp_json.get("output_text"), str):
        combined_text = resp_json["output_text"].strip()

    return combined_text, citations


def _extract_from_chat_completions(resp_json: Dict[str, Any]) -> Tuple[str, List[Dict[str, str]]]:
    """Parses OpenAI/OpenRouter Chat Completions API output & citations."""
    choices = resp_json.get("choices") or []
    msg = (choices[0].get("message") or {}) if choices else {}
    raw_content = str(msg.get("content") or "")

    citations: List[Dict[str, str]] = []
    seen_urls = set()

    for item in resp_json.get("citations") or []:
        if isinstance(item, str) and item.strip():
            url = item.strip()
            if url not in seen_urls:
                seen_urls.add(url)
                citations.append({"url": url, "title": ""})

    for ann in msg.get("annotations") or []:
        if not isinstance(ann, dict):
            continue
        url_cit = ann.get("url_citation")
        if isinstance(url_cit, dict) and url_cit.get("url"):
            url = str(url_cit["url"]).strip()
            title = str(url_cit.get("title") or "").strip()
        elif ann.get("url"):
            url = str(ann["url"]).strip()
            title = str(ann.get("title") or "").strip()
        else:
            continue
        if url and url not in seen_urls:
            seen_urls.add(url)
            citations.append({"url": url, "title": title})

    return raw_content, citations


def _normalize_usage(raw_usage: Dict[str, Any]) -> Dict[str, Any]:
    """Normalizes Responses API usage (input_tokens/output_tokens) for LLMLogger."""
    if not isinstance(raw_usage, dict):
        return {}
    usage = dict(raw_usage)
    if "prompt_tokens" not in usage and "input_tokens" in usage:
        usage["prompt_tokens"] = usage["input_tokens"]
    if "completion_tokens" not in usage and "output_tokens" in usage:
        usage["completion_tokens"] = usage["output_tokens"]
    return usage


def ResearchAgent(
    user_query: str,
    response_mode: str = "normal_qa",
    **kwargs: Any,
) -> str:
    """
    OpenRouter Web Research Agent:
    - Uses RESEARCH_LLM_BASE_URL, RESEARCH_LLM_MODEL, RESEARCH_LLM_API_KEY from .env.
    - Supports OpenRouter Responses API (/api/v1/responses with openrouter:web_search tool)
      as well as Chat Completions (/api/v1/chat/completions).
    """
    cleaned_query = str(user_query or "").strip()
    cleaned_mode = str(response_mode or "normal_qa").strip().lower()

    if not cleaned_query:
        return "Please provide a topic or question to research."

    if cleaned_mode == "agent":
        mode_instructions = (
            "- Target: 1 presentation slide (keep total length under 150 words).\n"
            "- Include 1 short `##` heading, at most 1 compact table (max 6 rows, 2-3 columns), "
            "and 3-4 short bullet highlights (max 12 words each) with **bold** key numbers.\n"
            "- Do NOT include long paragraphs, Mermaid diagrams, filler text, or Sources/URLs."
        )
    else:
        mode_instructions = (
            "- Give a clear, concise answer directly addressing the user query.\n"
            "- Use short bullets or brief paragraphs (and a compact table if comparing metrics).\n"
            "- Keep it focused and easy to scan."
        )

    if RESEARCH_PROMPT_PATH.exists():
        prompt_template = RESEARCH_PROMPT_PATH.read_text(encoding="utf-8")
        populated_prompt = (
            prompt_template
            .replace("{{user_query}}", cleaned_query)
            .replace("{{response_mode}}", cleaned_mode)
            .replace("{{mode_instructions}}", mode_instructions)
        )
    else:
        populated_prompt = f"{cleaned_query}\n\n{mode_instructions}"

    llm_cfg = get_agent_config("research_agent")
    base_url = str(llm_cfg["BASE_URL"]).rstrip("/")
    api_key = str(llm_cfg["API_KEY"])
    model = str(llm_cfg["MODEL_NAME"])

    if not api_key:
        raise ValueError("RESEARCH_LLM_API_KEY / LLM_API_KEY is not set in environment or .env file.")

    is_responses_api = base_url.endswith("/responses")
    if is_responses_api:
        endpoint_url = base_url
        payload = build_llm_payload(
            llm_cfg,
            extra={
                "input": populated_prompt,
                "tools": [{"type": "openrouter:web_search"}],
            },
            is_responses_api=True,
        )
    else:
        endpoint_url = resolve_chat_endpoint(base_url)
        payload = build_llm_payload(
            llm_cfg,
            extra={
                "messages": [{"role": "user", "content": populated_prompt}],
                "plugins": [{"id": "web"}],
            },
        )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "User-Agent": "Kelostats-Agent/1.0",
    }
    referer = os.getenv("OPENROUTER_HTTP_REFERER") or os.getenv("APP_URL")
    app_title = os.getenv("OPENROUTER_APP_TITLE") or "Kelostats"
    if referer:
        headers["HTTP-Referer"] = referer
    if app_title:
        headers["X-OpenRouter-Title"] = app_title
        headers["X-Title"] = app_title

    print(
        f"[*] [ResearchAgent] Querying OpenRouter '{endpoint_url}' "
        f"(model={model}, response_mode={cleaned_mode})..."
    )

    try:
        timeout = httpx.Timeout(connect=15.0, read=90.0, write=30.0, pool=15.0)
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(endpoint_url, headers=headers, json=payload)

        if resp.status_code != 200:
            err_msg = resp.text
            try:
                err_json = resp.json()
                err_obj = err_json.get("error")
                if isinstance(err_obj, dict):
                    err_msg = err_obj.get("message") or resp.text
            except Exception:
                pass
            raise RuntimeError(f"OpenRouter Research API Error [{resp.status_code}]: {err_msg}")

        resp_json = resp.json()
        if is_responses_api:
            raw_content, citations = _extract_from_responses_api(resp_json)
        else:
            raw_content, citations = _extract_from_chat_completions(resp_json)

        usage = _normalize_usage(resp_json.get("usage") or {})

        cleaned_answer = _clean_research_response(raw_content)
        if cleaned_mode != "agent":
            missing_citations = [c for c in citations if c["url"] not in cleaned_answer]
            if missing_citations:
                sources_md = "\n".join(
                    f"- [{c['title']}]({c['url']})" if c.get("title") else f"- {c['url']}"
                    for c in missing_citations[:3]
                )
                cleaned_answer = f"{cleaned_answer}\n\n### Sources\n{sources_md}".strip()

        try:
            from app.logs.llm_logger import log_agent_call
            log_agent_call(
                node_name=f"Node: Research Agent ({cleaned_mode})",
                agent_name="Research Agent",
                llm_input=populated_prompt,
                llm_output=cleaned_answer,
                usage=usage,
            )
        except Exception as log_err:
            print(f"[!] Warning logging research agent call: {log_err}", file=sys.stderr)

        return cleaned_answer or "No research findings were returned for this query."

    except Exception as err:
        print(f"[!] Error in ResearchAgent: {err}", file=sys.stderr)
        raise


__all__ = ["ResearchAgent"]
