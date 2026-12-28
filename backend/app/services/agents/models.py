import os
from pathlib import Path
from typing import Any, Dict, Optional
from dotenv import load_dotenv

# Ensure .env is loaded
env_path = Path(__file__).resolve().parent.parent.parent.parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

# ==============================================================================
# Default LLM Credentials from .env
# ==============================================================================
DEFAULT_API_KEY = os.getenv("LLM_API_KEY", "")
DEFAULT_BASE_URL = os.getenv("LLM_BASE_URL", "https://api.groq.com/openai/v1")
DEFAULT_MODEL_NAME = os.getenv("LLM_MODEL", "openai/gpt-oss-120b")

# Specialized Overrides (if specified in .env)
PPT_BASE_URL = os.getenv("PPT_GENERATION_LLM_BASE_URL", "")
PPT_MODEL = os.getenv("PPT_GENERATION_LLM_MODEL", "")
PPT_API_KEY = os.getenv("PPT_GENERATION_LLM_API_KEY", "")

PLANNING_BASE_URL = os.getenv("PLANNING_LLM_BASE_URL", "https://openrouter.ai/api/v1/chat/completions")
PLANNING_MODEL = os.getenv("PLANNING_LLM_MODEL", "z-ai/glm-5.3-flash")
PLANNING_API_KEY = os.getenv("PLANNING_LLM_API_KEY", DEFAULT_API_KEY)

RESEARCH_BASE_URL = os.getenv("RESEARCH_LLM_BASE_URL", "https://openrouter.ai/api/v1/chat/completions")
RESEARCH_MODEL = os.getenv("RESEARCH_LLM_MODEL", "perplexity/sonar")
RESEARCH_API_KEY = os.getenv("RESEARCH_LLM_API_KEY", DEFAULT_API_KEY)

DEFAULT_TEMPERATURE = 0.2
DEFAULT_MAX_TOKENS = 2048
DEFAULT_REASONING: Dict[str, Any] = {"effort": "low"}


# ==============================================================================
# Agent Model Mapping Dictionary (Single Source of Truth for All LLM Params)
# ==============================================================================
AGENT_MODELS: Dict[str, Dict[str, Any]] = {
    # 0. Init Reformulation Check
    "init_reformulation_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.0,
        "MAX_TOKENS": 512,
        "REASONING": {"effort": "low"},
    },

    # 1. Classification & Intent Guard
    "query_classification_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.0,
        "MAX_TOKENS": 512,
        "REASONING": {"effort": "low"},
    },
    "greeting_handler_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.5,
        "MAX_TOKENS": 512,
        "REASONING": {"effort": "low"},
    },
    "out_of_scope_handler_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.3,
        "MAX_TOKENS": 512,
        "REASONING": {"effort": "low"},
    },

    # 2. Decision & Architecture Routing
    "query_decision_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.0,
        "MAX_TOKENS": 512,
        "REASONING": {"effort": "low"},
    },

    # 3. Query Reformulation & Ambiguity Resolution
    "query_reformulate_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.2,
        "MAX_TOKENS": 512,
        "REASONING": {"effort": "low"},
    },

    # 4. Schema Filtering & Column Selection
    "schema_filter_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.0,
        "MAX_TOKENS": 1024,
        "REASONING": {"effort": "low"},
    },

    # 5. Schema Verification & Column Matching
    "query_verification_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.0,
        "MAX_TOKENS": 1024,
        "REASONING": {"effort": "low"},
    },

    # 6. Entity Value Retrieval (ILike/Fuzzy Value Finder)
    "retrieval_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.0,
        "MAX_TOKENS": 1024,
        "REASONING": {"effort": "low"},
    },

    # 7. SQL Query Generation
    "sql_writer_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.1,
        "MAX_TOKENS": 2048,
        "REASONING": {"effort": "low"},
    },

    # 8. SQL Error Correction & Self-Healing
    "sql_repair_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.1,
        "MAX_TOKENS": 2048,
        "REASONING": {"effort": "low"},
    },

    # 9. General Q&A / Conversational Answer Generator
    "answer_generator_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.3,
        "MAX_TOKENS": 2048,
        "REASONING": {"effort": "low"},
    },

    # 10. Document RAG & Knowledge Synthesizer
    "knowledge_answer_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.3,
        "MAX_TOKENS": 2048,
        "REASONING": {"effort": "low"},
    },

    # 11. Presentation Slide Layout & Canvas Planner
    "slide_planning_agent": {
        "BASE_URL": PLANNING_BASE_URL,
        "MODEL_NAME": PLANNING_MODEL,
        "API_KEY": PLANNING_API_KEY,
        "TEMPERATURE": 0.2,
        "MAX_TOKENS": 8096,
        "REASONING": {"effort": "low"},
    },

    # 12. Document RAG Slide Canvas Planner
    "rag_planner_agent": {
        "BASE_URL": PLANNING_BASE_URL,
        "MODEL_NAME": PLANNING_MODEL,
        "API_KEY": PLANNING_API_KEY,
        "TEMPERATURE": 0.2,
        "MAX_TOKENS": 8096,
        "REASONING": {"effort": "low"},
    },

    # 13. Full Slide Deck JSON Generator
    "ppt_generation_agent": {
        "BASE_URL": PPT_BASE_URL,
        "MODEL_NAME": PPT_MODEL,
        "API_KEY": PPT_API_KEY,
        "TEMPERATURE": 0.2,
        "MAX_TOKENS": 8096,
        "REASONING": {"effort": "low"},
    },

    # 14. Slide Validation & Syntax Guard
    "validate_slide_code_agent": {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": 0.1,
        "MAX_TOKENS": 1024,
        "REASONING": {"effort": "low"},
    },

    # 15. Web Research Agent (OpenRouter)
    "research_agent": {
        "BASE_URL": RESEARCH_BASE_URL,
        "MODEL_NAME": RESEARCH_MODEL,
        "API_KEY": RESEARCH_API_KEY,
        "TEMPERATURE": 0.2,
        "MAX_TOKENS": 580,
        "REASONING": {"effort": "low"},
    },
}


# ==============================================================================
# Helper Resolver Functions
# ==============================================================================
def get_agent_config(agent_name: str) -> Dict[str, Any]:
    """
    Retrieves the complete LLM configuration (BASE_URL, MODEL_NAME, API_KEY,
    TEMPERATURE, MAX_TOKENS, REASONING) for a given agent name.
    """
    default_cfg = {
        "BASE_URL": DEFAULT_BASE_URL,
        "MODEL_NAME": DEFAULT_MODEL_NAME,
        "API_KEY": DEFAULT_API_KEY,
        "TEMPERATURE": DEFAULT_TEMPERATURE,
        "MAX_TOKENS": DEFAULT_MAX_TOKENS,
        "REASONING": dict(DEFAULT_REASONING),
    }

    if not agent_name:
        return default_cfg

    if agent_name in AGENT_MODELS:
        return AGENT_MODELS[agent_name]

    normalized = agent_name.lower().strip().replace(" ", "_").replace("-", "_")
    if normalized in AGENT_MODELS:
        return AGENT_MODELS[normalized]

    with_suffix = f"{normalized}_agent" if not normalized.endswith("_agent") else normalized
    if with_suffix in AGENT_MODELS:
        return AGENT_MODELS[with_suffix]

    return default_cfg


def resolve_chat_endpoint(base_url: str) -> str:
    clean = str(base_url).rstrip("/")
    return clean if clean.endswith("/chat/completions") else f"{clean}/chat/completions"


def resolve_responses_endpoint(base_url: str) -> str:
    clean = str(base_url).rstrip("/")
    if clean.endswith("/responses"):
        return clean
    if clean.endswith("/chat/completions"):
        return f"{clean[:-len('/chat/completions')]}/responses"
    return f"{clean}/responses"


def apply_reasoning_param(payload: Dict[str, Any], llm_cfg: Dict[str, Any]) -> Dict[str, Any]:
    """Applies provider-compatible reasoning parameters from models.py."""
    reasoning = llm_cfg.get("REASONING")
    if reasoning is None:
        return payload

    base_url = str(llm_cfg["BASE_URL"]).lower()
    model_name = str(llm_cfg["MODEL_NAME"]).lower()

    if "openrouter.ai" in base_url:
        payload["reasoning"] = reasoning
    elif "groq.com" in base_url and isinstance(reasoning, dict) and "effort" in reasoning and "gpt-oss" in model_name:
        payload["reasoning_effort"] = reasoning["effort"]

    return payload


def build_llm_payload(
    llm_cfg: Dict[str, Any],
    extra: Optional[Dict[str, Any]] = None,
    is_responses_api: bool = False,
) -> Dict[str, Any]:
    """
    Builds an LLM API request payload strictly from llm_cfg (models.py).
    """
    payload: Dict[str, Any] = {
        "model": str(llm_cfg["MODEL_NAME"]),
        "temperature": float(llm_cfg["TEMPERATURE"]),
    }

    max_tokens = llm_cfg.get("MAX_TOKENS")
    if max_tokens is not None:
        if is_responses_api:
            payload["max_output_tokens"] = int(max_tokens)
        else:
            payload["max_tokens"] = int(max_tokens)

    apply_reasoning_param(payload, llm_cfg)

    if extra:
        payload.update(extra)

    return payload


__all__ = [
    "AGENT_MODELS",
    "get_agent_config",
    "resolve_chat_endpoint",
    "resolve_responses_endpoint",
    "apply_reasoning_param",
    "build_llm_payload",
    "DEFAULT_API_KEY",
    "DEFAULT_BASE_URL",
    "DEFAULT_MODEL_NAME",
]
