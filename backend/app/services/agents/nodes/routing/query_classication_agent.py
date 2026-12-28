import os
import json
import re
import urllib.request
import urllib.error
from pathlib import Path
from typing import Any, Dict, Optional
from enum import Enum
from pydantic import BaseModel, Field, field_validator

from app.services.agents.models import build_llm_payload, get_agent_config, resolve_chat_endpoint

PROMPT_TEMPLATE_PATH = Path(__file__).resolve().parent.parent.parent / "prompts" / "routing" / "query_classification_prompt.txt"


class ClassificationIntent(str, Enum):
    GREET = "greet"
    OUT_OF_SCOPE = "out_of_scope"
    IN_SCOPE = "in_scope"


class QueryClassificationResponse(BaseModel):
    intent: ClassificationIntent = Field(default=ClassificationIntent.IN_SCOPE, description="Query classification intent")
    reason: str = Field(default="Query classified successfully.", description="Reason for classification")

    @field_validator("intent", mode="before")
    @classmethod
    def normalize_intent(cls, value: Any) -> ClassificationIntent:
        if isinstance(value, str):
            clean_val = value.strip().lower()
            for item in ClassificationIntent:
                if item.value == clean_val:
                    return item
        return ClassificationIntent.IN_SCOPE


def _clean_text_response(raw_response: str) -> str:
    """
    Strips reasoning tags and extra surrounding fences or quotes if present.
    """
    text = raw_response.strip()
    text = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE).strip()

    # If the entire response is wrapped in markdown code blocks, unwrap it
    match = re.match(r"^```(?:markdown|text)?\s*([\s\S]*?)\s*```$", text, re.IGNORECASE)
    if match:
        text = match.group(1).strip()

    # Strip surrounding quotes if model enclosed response in quotes
    if len(text) >= 2 and ((text.startswith('"') and text.endswith('"')) or (text.startswith("'") and text.endswith("'"))):
        text = text[1:-1].strip()

    return text


def _execute_llm_call(prompt: str, node_name: str, agent_name: str) -> str:
    """
    Helper to execute chat completion requests for text responses and log them to workflow logger.
    """
    llm_cfg = get_agent_config(agent_name)
    api_key = str(llm_cfg["API_KEY"])

    if not api_key:
        raise ValueError("LLM_API_KEY is not set in environment or .env file.")

    endpoint_url = resolve_chat_endpoint(llm_cfg["BASE_URL"])

    request_data = build_llm_payload(
        llm_cfg,
        extra={
            "messages": [
                {
                    "role": "user",
                    "content": prompt
                }
            ],
        },
    )

    req = urllib.request.Request(
        endpoint_url,
        data=json.dumps(request_data).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "Kelostats-Agent/1.0"
        },
        method="POST"
    )

    with urllib.request.urlopen(req, timeout=30) as resp:
        resp_bytes = resp.read()
        resp_json = json.loads(resp_bytes.decode("utf-8"))
        raw_content = resp_json["choices"][0]["message"]["content"]
        usage = resp_json.get("usage", {})

        # Log interaction to workflow logger
        try:
            from app.logs.llm_logger import log_agent_call
            log_agent_call(
                node_name=node_name,
                agent_name=agent_name,
                llm_input=prompt,
                llm_output=raw_content,
                usage=usage
            )
        except Exception as log_err:
            print(f"[!] Warning logging {agent_name} interaction: {log_err}")

        return _clean_text_response(raw_content)


_SOURCE_CAPABILITIES: Dict[str, Dict[str, str]] = {
    "database": {
        "capabilities": (
            "1. Querying and analyzing their connected database (PostgreSQL, MySQL, Oracle SQL) for business metrics and data insights.\n"
            "2. Generating boardroom-ready executive presentation slide decks."
        ),
        "invite": "ask a data question or request a presentation",
        "fallback_greet": (
            "Hello! I am your KeloStats AI Copilot. I can help you analyze your connected database, "
            "answer analytical questions, or generate executive boardroom presentation decks. "
            "What would you like to explore today?"
        ),
        "fallback_oos": (
            "I specialize in analyzing your connected database, delivering business insights, and creating "
            "boardroom-ready PowerPoint presentations. Your request appears to be outside this domain. "
            "Please ask a question related to your database or request a presentation slide deck."
        ),
    },
    "documents": {
        "capabilities": (
            "1. Searching and analyzing their uploaded documents (PDFs and document collections) for accurate answers and key insights.\n"
            "2. Generating boardroom-ready executive presentation slide decks from their documents."
        ),
        "invite": "ask a question about their uploaded documents or request a presentation",
        "fallback_greet": (
            "Hello! I am your KeloStats AI Copilot. I can help you search and analyze your uploaded documents, "
            "extract key insights, or generate executive presentation decks. "
            "What would you like to explore in your documents today?"
        ),
        "fallback_oos": (
            "I specialize in analyzing your uploaded documents, extracting insights, and creating "
            "boardroom-ready presentations. Your request appears to be outside this domain. "
            "Please ask a question about your documents or request a presentation slide deck."
        ),
    },
    "research": {
        "capabilities": (
            "1. Running live web research to gather up-to-date facts, market trends, and insights.\n"
            "2. Generating boardroom-ready executive presentation slide decks from web research."
        ),
        "invite": "ask a topic to research or request a presentation",
        "fallback_greet": (
            "Hello! I am your KeloStats AI Copilot. I can help you run live web research for up-to-date insights "
            "and turn your findings into executive presentation decks. "
            "What topic would you like to research or build a slide on today?"
        ),
        "fallback_oos": (
            "I specialize in running live web research, uncovering up-to-date insights, and creating "
            "boardroom-ready presentations. Your request appears to be outside this domain. "
            "Please share a topic you want researched or a presentation you'd like to build."
        ),
    },
}


def resolve_source_key(source: Optional[str]) -> str:
    clean = (source or "database").strip().lower()
    if clean in ("research", "web", "web_research"):
        return "research"
    if clean in ("documents", "document", "docs"):
        return "documents"
    return "database"


def handle_greet(user_query: str, source: Optional[str] = None) -> str:
    """
    Handles user greetings dynamically using an LLM prompt tailored to the active source
    ('database', 'documents', or 'research').
    """
    cleaned_query = (user_query or "").strip() or "Hello"
    source_key = resolve_source_key(source)
    cfg = _SOURCE_CAPABILITIES[source_key]

    prompt = f"""You are KeloStats AI Copilot.

        Active Source Mode: {source_key}
        The user sent this greeting:
        "{cleaned_query}"

        Task:
        Generate a warm, concise greeting response directly addressing the user.
        Briefly mention ONLY how you can help them in this active source mode:
        {cfg["capabilities"]}
        Invite them to {cfg["invite"]}.

        Guidelines:
        - Strictly stick to the Active Source Mode ({source_key}); do NOT mention unrelated data sources.
        - Keep the response concise and friendly (2 to 3 sentences max).
        - Do NOT wrap your response in markdown code blocks or quotation marks.
        - Respond directly with the greeting message.
    """

    try:
        return _execute_llm_call(
            prompt=prompt,
            node_name=f"Node: Handle Greet ({source_key})",
            agent_name="Greeting Handler Agent",
        )
    except Exception as err:
        print(f"[!] Warning in handle_greet: {err}. Falling back to default greeting.")
        return cfg["fallback_greet"]


def handle_out_of_scope(user_query: str, source: Optional[str] = None) -> str:
    """
    Handles out-of-scope queries dynamically using an LLM prompt tailored to the active source
    ('database', 'documents', or 'research').
    """
    cleaned_query = (user_query or "").strip() or "General inquiry"
    source_key = resolve_source_key(source)
    cfg = _SOURCE_CAPABILITIES[source_key]

    prompt = f"""You are KeloStats AI Copilot.

        Active Source Mode: {source_key}
        The user asked:
        "{cleaned_query}"

        Context:
        This query is OUT OF SCOPE or unreadable. In {source_key} mode, KeloStats Copilot helps with:
        {cfg["capabilities"]}

        Task:
        Politely inform the user that their request falls outside what can be processed,
        remind them what you can help with in {source_key} mode, and invite them to {cfg["invite"]}.

        Guidelines:
        - Strictly stick to the Active Source Mode ({source_key}); do NOT mention unrelated sources.
        - Do NOT answer the out-of-scope question itself.
        - Keep the response concise (2 to 3 sentences max).
        - Do NOT wrap your response in markdown code blocks or quotation marks.
        - Respond directly with the message text.
    """

    try:
        return _execute_llm_call(
            prompt=prompt,
            node_name=f"Node: Handle Out Of Scope ({source_key})",
            agent_name="Out of Scope Handler Agent",
        )
    except Exception as err:
        print(f"[!] Warning in handle_out_of_scope: {err}. Falling back to default out-of-scope response.")
        return cfg["fallback_oos"]


def QueryClassificationAgent(user_query: str) -> Dict[str, str]:
    """
    Query Classification Agent:
    - Classifies incoming user query into one of three intents:
      1. 'greet': Simple greeting or polite icebreaker
      2. 'out_of_scope': Irrelevant topic, trivia, entertainment, outside business/data
      3. 'in_scope': Business queries, metrics, reports, presentations, slide decks
    
    :param user_query: Raw user query string
    :return: Dict with 'intent' ("greet" | "out_of_scope" | "in_scope") and 'reason'
    """
    cleaned_query = (user_query or "").strip()
    if not cleaned_query:
        return {
            "intent": "greet",
            "reason": "Empty input defaulted to greeting."
        }

    # Fast heuristic check for simple 1-2 word greetings
    lower_query = cleaned_query.lower()
    simple_greetings = {"hi", "hello", "hey", "hola", "good morning", "good afternoon", "good evening", "how are you"}
    if lower_query in simple_greetings or lower_query.rstrip("!?.") in simple_greetings:
        return {
            "intent": "greet",
            "reason": "Recognized direct greeting phrase."
        }

    if not PROMPT_TEMPLATE_PATH.exists():
        raise FileNotFoundError(f"Classification prompt template not found at: {PROMPT_TEMPLATE_PATH}")

    with open(PROMPT_TEMPLATE_PATH, "r", encoding="utf-8") as f:
        prompt_template = f.read()

    populated_prompt = prompt_template.replace("{{user_query}}", cleaned_query)

    llm_cfg = get_agent_config("query_classification_agent")
    api_key = str(llm_cfg["API_KEY"])

    if not api_key:
        raise ValueError("LLM_API_KEY is not set in environment or .env file.")

    endpoint_url = resolve_chat_endpoint(llm_cfg["BASE_URL"])

    request_data = build_llm_payload(
        llm_cfg,
        extra={
            "messages": [
                {
                    "role": "user",
                    "content": populated_prompt
                }
            ],
            "response_format": {"type": "json_object"},
        },
    )

    req = urllib.request.Request(
        endpoint_url,
        data=json.dumps(request_data).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "Kelostats-Agent/1.0"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            resp_bytes = resp.read()
            resp_json = json.loads(resp_bytes.decode("utf-8"))
            raw_content = resp_json["choices"][0]["message"]["content"]
            usage = resp_json.get("usage", {})

            # Log interaction to workflow logger
            try:
                from app.logs.llm_logger import log_agent_call
                log_agent_call(
                    node_name="Node: Query Classification",
                    agent_name="Query Classification Agent",
                    llm_input=populated_prompt,
                    llm_output=raw_content,
                    usage=usage
                )
            except Exception as log_err:
                print(f"[!] Warning logging classification agent interaction: {log_err}")

            # Validate structured JSON using Pydantic
            try:
                parsed = QueryClassificationResponse.model_validate_json(raw_content)
                return {
                    "intent": parsed.intent.value,
                    "reason": parsed.reason
                }
            except Exception:
                # Handle possible markdown fence or partial wrapping
                stripped = raw_content.strip()
                if "```" in stripped:
                    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", stripped, re.IGNORECASE)
                    if match:
                        stripped = match.group(1).strip()
                first_brace = stripped.find("{")
                last_brace = stripped.rfind("}")
                if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
                    stripped = stripped[first_brace:last_brace + 1]

                parsed = QueryClassificationResponse.model_validate_json(stripped)
                return {
                    "intent": parsed.intent.value,
                    "reason": parsed.reason
                }

    except Exception as err:
        print(f"[!] Warning in QueryClassificationAgent: {err}. Defaulting to in_scope.")
        return {
            "intent": "in_scope",
            "reason": f"Fallback classification due to exception: {str(err)}"
        }
