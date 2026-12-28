<div align="center">

<img src="screenshots/logo.png" alt="KeloStats" width="320" />

<h1>KeloStats: An Intelligent AI Copilot for Data-Driven Presentation Creation</h1>

Transforming natural language queries into verified SQL, real-time data visualizations, conversational analytics, and dynamic boardroom-grade 16:9 slide decks.

<br /><br />

<img src="screenshots/demo.gif" alt="KeloStats Demo" width="880" />

<br /><br />

<a href="https://kelo-stats.vercel.app/"><img src="https://img.shields.io/badge/Live%20Demo-FF5148?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" /></a>
&nbsp;&nbsp;&nbsp;&nbsp;
<a href="https://drive.google.com/file/d/11CPhRe6IRulLsai1I568_CGTITEKQYOI/view?usp=sharing"><img src="https://img.shields.io/badge/Demo%20Video-1E293B?style=for-the-badge&logo=googledrive&logoColor=white" alt="Demo Video" /></a>

<br /><br />

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-16-black.svg?style=flat&logo=next.js&logoColor=white)](https://nextjs.org/)
[![LangGraph](https://img.shields.io/badge/Orchestration-LangGraph-blueviolet.svg?style=flat)](https://github.com/langchain-ai/langgraph)
[![AWS EC2](https://img.shields.io/badge/AWS-EC2%20%7C%20RDS%20%7C%20EBS-FF9900.svg?style=flat&logo=amazonaws&logoColor=white)](https://aws.amazon.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-336791.svg?style=flat&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose%20%2B%20Caddy-2496ED.svg?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-Proprietary-red.svg?style=flat)]()

</div>

---

## 1. Project Agenda & Problem Solving

### The Problem
In modern enterprises, data is trapped in relational databases (PostgreSQL, MySQL, Oracle) and unstructured documents. Extracting insights requires technical SQL expertise, while communicating those findings to executives demands hours of manual slide building in PowerPoint. 

Common bottlenecks include:
- **SQL Complexity & Hallucination:** Standard LLMs frequently hallucinate column names, misunderstand dialect nuances, or fail on specific categorical filters.
- **Data-to-Presentation Disconnect:** Manually copying data tables, crafting charts, and formatting corporate presentations is tedious and error-prone.
- **Lack of Verification & Safety:** Direct Text-to-SQL without strict read-only guardrails poses database corruption risks.

### The Agenda & Solution
**KeloStats** is an autonomous, multi-agent AI system orchestrated with **LangGraph** that bridges the gap between raw enterprise data and executive storytelling:

1. **Self-Healing Text-to-SQL:** Extracts a compact schema skeleton, filters to relevant tables and columns (`SchemaFilterAgent`), resolves ambiguous entities via targeted retrieval, writes dialect-compliant queries, and auto-repairs failed SQL up to 3 iterative cycles.
2. **Strict `sqlglot` AST Guardrails:** Parses every generated retrieval, master, and repaired query into an AST to enforce strictly read-only execution (`SELECT`, `UNION`, `INTERSECT`, `EXCEPT`) and block all mutating/DDL/session commands.
3. **Decoupled Planner-Compiler Presentation Engine:** Uses `SlidePlanningAgent` to derive content and select exact `template_components` from PostgreSQL, then live-streams structured **SlideSpec JSON** via `PPTGenerationAgent` (Responses API SSE) into AWS EBS persistent storage (with optional S3-compatible mode).
4. **Context-Aware Slide Adaptation:** Checks `is_empty_slide` to inherit visual alignment from the previous slide on blank canvases (`slide_type="previous"`, Case 1) or modify active components on populated slides (`slide_type="current"`, Case 2).
5. **Multi-Source Intelligence (Database, Documents & Web Research):** Supports structured SQL analytics, hybrid **PostgreSQL `tsvector` + `pgvector`** document RAG (`gemini-embedding-2` embeddings), and live OpenRouter web research (`ResearchAgent`) in one unified LangGraph workflow.

---

## 📸 2. Screenshots Showcase

<table width="100%">
  <tr>
    <td width="50%" align="center" valign="top">
      <h4>1. Database Integration & Management</h4>
      <img src="screenshots/database.png" alt="Database Management" width="460" />
      <p><i>Connect PostgreSQL, MySQL, and Oracle instances with real-time schema extraction and telemetry.</i></p>
    </td>
    <td width="50%" align="center" valign="top">
      <h4>2. Multi-Source Database Selector</h4>
      <img src="screenshots/select_databases.png" alt="Select Database" width="460" />
      <p><i>Easily switch between connected databases to contextualize queries and presentations.</i></p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <h4>3. Boardroom Presentation Templates</h4>
      <img src="screenshots/templates.png" alt="Presentation Templates" width="460" />
      <p><i>Curated 16:9 executive templates ready to be populated with live analytical data.</i></p>
    </td>
    <td width="50%" align="center" valign="top">
      <h4>4. Conversational AI Copilot</h4>
      <img src="screenshots/copilot.png" alt="AI Copilot" width="460" />
      <p><i>Interact in natural language to query metrics, request slide redesigns, and get instant answers.</i></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center" valign="top">
      <h4>5. Live SQL Generation & 16:9 Slide Canvas</h4>
      <img src="screenshots/sql_canvas.png" alt="Live SQL Generation and 16:9 Slide Canvas" width="780" />
      <p><i>Real-time editable 16:9 slide generated directly from live read-only SQL — showing the Copilot workflow steps, executed query, KPI cards, bar chart, and data table.</i></p>
    </td>
  </tr>
</table>

---

## 🏛️ 3. Architecture

KeloStats runs on a stateful, **18-node LangGraph** orchestration pipeline (`backend/app/services/agents/orchestrator.py`) exposed via both `POST /api/workflow/query` (`run_orchestrator`) and `POST /api/workflow/query/stream` (`stream_orchestrator` with live SSE progress steps, `should_stop` client cancellation, and sanitized `SELECT`/`WITH` SQL display).

### End-to-End Multi-Agent Workflow Diagram

```mermaid
flowchart TD
    %% Styling Classes
    classDef startNode fill:#1E293B,stroke:#38BDF8,stroke-width:2px,color:#F8FAFC;
    classDef agentNode fill:#0F172A,stroke:#6366F1,stroke-width:2px,color:#F8FAFC;
    classDef decisionNode fill:#312E81,stroke:#A855F7,stroke-width:2px,color:#F8FAFC;
    classDef toolNode fill:#14532D,stroke:#22C55E,stroke-width:2px,color:#F8FAFC;
    classDef guardNode fill:#701A75,stroke:#EC4899,stroke-width:2px,color:#F8FAFC;
    classDef repairNode fill:#B45309,stroke:#F59E0B,stroke-width:2px,color:#F8FAFC;
    classDef errorNode fill:#7F1D1D,stroke:#EF4444,stroke-width:2px,color:#F8FAFC;
    classDef storageNode fill:#1E3A8A,stroke:#3B82F6,stroke-width:2px,color:#F8FAFC;
    classDef endNode fill:#064E3B,stroke:#10B981,stroke-width:2px,color:#F8FAFC;

    %% Entry & Ingestion
    API["POST /api/workflow/query or /query/stream (SSE)<br/>Query + database_id / collection_id + project_id + user_id + slide_number + source"]:::startNode --> LOGGER_INIT["start_workflow_logger()<br/>WorkflowLoggerSession bound across stream resumes"]:::storageNode
    LOGGER_INIT --> SAVE_USER_MSG["save_user_message<br/>Persists query to chat_messages (role: User)"]:::storageNode
    SAVE_USER_MSG --> NODE_REFORM

    %% Layer 0: Conversational Memory
    subgraph S0_PRE["Layer 0: Conversational Memory & Reformulation"]
        NODE_REFORM["query_reformulate (QueryReformulateAgent)<br/>Resolves pronouns ('it', 'that', 'this') from chat_messages history"]:::agentNode
    end

    NODE_REFORM --> NODE_0A

    %% Layer 0A: Intent Classification
    subgraph S0A["Layer 0A: Intent Classification"]
        NODE_0A["query_classification (QueryClassificationAgent)<br/>Classifies intent: greet | out_of_scope | in_scope"]:::agentNode
        DECIDE_INTENT{"Intent?"}:::decisionNode
        NODE_0A --> DECIDE_INTENT
    end

    DECIDE_INTENT -->|greet| GREET_HANDLER["handle_greet<br/>Source-aware dynamic LLM greeting"]:::agentNode
    DECIDE_INTENT -->|out_of_scope| OOS_HANDLER["handle_out_of_scope<br/>Source-aware scope boundary message"]:::errorNode
    DECIDE_INTENT -->|in_scope| NODE_0B

    GREET_HANDLER --> SAVE_AI_MSG
    OOS_HANDLER --> SAVE_AI_MSG

    %% Layer 0B: Task & Source Decision Routing
    subgraph S0B["Layer 0B: Task & Source Decision Routing"]
        NODE_0B["query_decision (QueryDecisionAgent)<br/>decision: normal_qa | agent<br/>source: database | documents | research<br/>flags: sql_required | rag_required | research_required"]:::agentNode
        DECIDE_ROUTER{"decide_decision_route"}:::decisionNode
        NODE_0B --> DECIDE_ROUTER
    end

    %% Branches from query_decision
    DECIDE_ROUTER -->|"source = database & sql_required = True"| NODE1A
    DECIDE_ROUTER -->|"source = documents & normal_qa & rag_required = True"| NODE_KNOW_QA
    DECIDE_ROUTER -->|"source = documents & agent & rag_required = True"| NODE_PLAN
    DECIDE_ROUTER -->|"source = research (unless agent & research_required = False)"| NODE_RESEARCH
    DECIDE_ROUTER -->|"agent & required flag = False (Direct Slide Edit Bypass)"| NODE_GEN

    %% Research Branch
    subgraph S_RES["Web Research Pipeline (OpenRouter)"]
        NODE_RESEARCH["research_agent (ResearchAgent)<br/>Queries OpenRouter web research model (response_mode = decision)"]:::agentNode
        DECIDE_RES{"decide_research_route"}:::decisionNode
        NODE_RESEARCH --> DECIDE_RES
    end

    DECIDE_RES -->|"status = RESEARCH_FAILED or normal_qa"| SAVE_AI_MSG
    DECIDE_RES -->|"decision = agent"| NODE_PLAN

    %% Document RAG Q&A Branch
    subgraph S_RAG["Document RAG Q&A Pipeline (tsvector + pgvector)"]
        NODE_KNOW_QA["knowledge_answer (KnowledgeAnswerAgent)<br/>1. generate_query_embeddings() (gemini-embedding-2)<br>2. hybrid_search() (Postgres tsvector + pgvector)<br>3. context_parser() + KnowledgeAnswerAgent"]:::agentNode
    end

    NODE_KNOW_QA --> SAVE_AI_MSG

    %% Layers 1 & 2: Schema Skeleton, Filtering & Verification
    subgraph S1_2["Layers 1 & 2: Schema Filtering & Verification"]
        NODE1A["schema_input (Node 1A)<br/>Builds compact skeleton: table(col dtype PK/FK)[rows]"]:::storageNode
        NODE1B["schema_filter (Node 1B: SchemaFilterAgent)<br/>Selects relevant tables & columns<br>get_filtered_tables_columns()"]:::agentNode
        NODE2["verification_agent (Node 2: QueryVerifyAgent)<br/>Validates query against filtered schema"]:::agentNode
        DECIDE_VERIFY{"decide_verification_route"}:::decisionNode
        NODE1A --> NODE1B --> NODE2 --> DECIDE_VERIFY
    end

    DECIDE_VERIFY -->|SCHEMA_MATCH| NODE3A
    DECIDE_VERIFY -->|RETRIEVAL_REQUIRED| NODE3B

    %% Layer 3B: Entity Value Retrieval
    subgraph S3B["Layer 3B: Entity Value Retrieval & AST Guardrail"]
        NODE3B["retrieval_agent (Node 3B: RetrievalAgent)<br/>Generates search SQL (ILIKE / LIKE) + sqlglot AST guardrail"]:::guardNode
        DECIDE_RET{"decide_retrieval_route"}:::decisionNode
        NODE3B --> DECIDE_RET
    end

    DECIDE_RET -->|"RETRIEVAL_REPAIR_REQUIRED"| NODE4
    DECIDE_RET -->|"NOT_FOUND (0 rows)"| SAVE_AI_MSG
    DECIDE_RET -->|"RETRIEVAL_SUCCESS (markdown table)"| NODE3A

    %% Layer 3A: Master SQL Generation & Execution
    subgraph S3A["Layer 3A: Master SQL Writer & AST Guardrail"]
        NODE3A["sql_writer (Node 3A: SQLWriterAgent)<br/>Dialect-aware SELECT/WITH SQL + sqlglot AST guardrail (up to 3 tries)<br>Executes on PostgreSQL / MySQL / Oracle & saves rows"]:::guardNode
        DECIDE_SQL{"decide_sql_writer_route"}:::decisionNode
        NODE3A --> DECIDE_SQL
    end

    DECIDE_SQL -->|"REPAIR_REQUIRED"| NODE4
    DECIDE_SQL -->|"decision = agent"| NODE_PLAN
    DECIDE_SQL -->|"normal_qa & rows > 0"| NODE5
    DECIDE_SQL -->|"normal_qa & rows = 0"| SAVE_AI_MSG

    %% Layer 4: Centralized Self-Healing SQL Repair
    subgraph S4_REPAIR["Layer 4: Centralized Self-Healing SQL Repair"]
        NODE4["sql_repair (Node 4: SQLRepairAgent)<br/>Up to 3 repair cycles + sqlglot AST guardrail<br>Re-executes retrieval search SQL or master analytical SQL"]:::repairNode
        DECIDE_REP{"decide_sql_repair_route"}:::decisionNode
        NODE4 --> DECIDE_REP
    end

    DECIDE_REP -->|"RETRIEVAL_SUCCESS"| NODE3A
    DECIDE_REP -->|"SUCCESS_SQL_REPAIRED & agent"| NODE_PLAN
    DECIDE_REP -->|"SUCCESS_SQL_REPAIRED & normal_qa & rows > 0"| NODE5
    DECIDE_REP -->|"NOT_FOUND or SQL_EXECUTION_FAILED"| SAVE_AI_MSG

    %% Layer 5: Conversational QA
    subgraph S5_QA["Layer 5: Conversational QA Synthesis"]
        NODE5["answer_generator (Node 5: AnswerGeneratorAgent)<br/>Synthesizes concise answer grounded strictly in SQL rows"]:::agentNode
    end

    NODE5 --> SAVE_AI_MSG

    %% Layer 6: Unified Slide Planner & Live-Streamed SlideSpec Generator
    subgraph S6_PPT["Layer 6: Unified Presentation Engine (SlideSpec JSON)"]
        NODE_PLAN["slide_planning (SlidePlanningAgent)<br/>1. Loads current/previous slide via GetJSONCode + is_empty_slide<br>2. Case 1 blank -> slide_type = previous | Case 2 content -> current<br>3. Source: database rows (max 30) | document hybrid RAG | research_context<br>4. Picks exact template_components menu items -> slide_plan"]:::agentNode
        NODE_GEN["ppt_generation (Node 6: PPTGenerationAgent)<br/>Skips render if fallback detected (FALLBACK_DOCUMENTS_NOT_PROVIDED)<br>Loads picked component schemas from DB<br>Live-streams SlideSpec JSON via stream_responses_api (SSE)<br>Saves workspace/{user_id}/{project_id}/slides/{uuid}.json & syncs manifest.json"]:::toolNode
        NODE_PLAN --> NODE_GEN
    end

    NODE_GEN --> SAVE_AI_MSG

    %% Layer 7: Persistence & Observability
    subgraph S_FINAL["Layer 7: Persistence & Observability"]
        SAVE_AI_MSG["save_ai_response<br/>Persists AI answer or confirmation to chat_messages (role: AI)"]:::storageNode
        WORKFLOW_END(["END"]):::endNode
        FINALIZE_LOG[("logs/llm_logs/workflow Log {timestamp}.txt<br/>Prompts, completions & telemetry")]:::storageNode
        SAVE_AI_MSG --> WORKFLOW_END --> FINALIZE_LOG
    end
```

### Architectural Highlights
- **Real-Time Streaming & Cancellation (`stream_orchestrator`):** Streams LangGraph `stream_mode="updates"` over SSE (`POST /api/workflow/query/stream`), translating finished nodes into plain-language UI progress steps (`_node_update_to_step`), honoring `should_stop` client disconnects, sanitizing exposed SQL to read-only `SELECT`/`WITH`, and keeping a single `WorkflowLoggerSession` bound across FastAPI threadpool resumes.
- **Layer 0, 0A & 0B (Memory, Intent & 3-Source Triaging):** `QueryReformulateAgent` resolves referential pronouns from `chat_messages`, `QueryClassificationAgent` gates `greet` / `out_of_scope` / `in_scope`, and `QueryDecisionAgent` routes across `database`, `documents`, and `research` (`normal_qa` vs. `agent`) — jumping straight to `ppt_generation` on direct styling/edit requests when the source data flag (`sql_required`, `rag_required`, or `research_required`) is `False`.
- **Layers 1 & 2 (Two-Stage Schema Filtering & Verification):** `schema_input` produces a compact `table(col dtype PK/FK)[rows]` skeleton; `SchemaFilterAgent` trims it to only the relevant tables and columns before `QueryVerifyAgent` decides `SCHEMA_MATCH` vs. `RETRIEVAL_REQUIRED`.
- **Layers 3 & 4 (`sqlglot` AST Guardrails & Centralized Self-Healing Repair):** `RetrievalAgent`, `SQLWriterAgent`, and `SQLRepairAgent` all validate generated queries through `validate_sql.py` (`sqlglot` AST read-only check, up to 3 retries). Any search SQL or master SQL execution error routes into the shared `sql_repair` node before continuing or terminating gracefully (`NOT_FOUND` / `SQL_EXECUTION_FAILED`).
- **Hybrid Document RAG & Web Research:** `documents` queries run PostgreSQL `tsvector`/`ts_rank` exact keyword search followed by `pgvector` cosine similarity (`gemini-embedding-2`) for both Q&A (`KnowledgeAnswerAgent`) and slide planning; `research` queries invoke the OpenRouter `ResearchAgent` (`RESEARCH_LLM_MODEL`, default `perplexity/sonar`), returning directly to chat (`normal_qa`) or feeding `slide_planning` (`agent`).
- **Layer 6 (Unified SlideSpec Planner-Compiler):** `SlidePlanningAgent` resolves blank vs. populated slides with `GetJSONCode` and `is_empty_slide` (Case 1 `previous` vs. Case 2 `current`), selects exact `template_components` from PostgreSQL, and passes `{content, picked_components, fallback?}` to `PPTGenerationAgent`. On fallback (`FALLBACK_DOCUMENTS_NOT_PROVIDED`), slide rendering is skipped cleanly; otherwise `PPTGenerationAgent` live-streams **SlideSpec JSON** via the provider-agnostic Responses API (`stream_responses_api`) and persists slides on **AWS EBS** (`backend/storage/workspace/{user_id}/{project_id}/slides/{uuid}.json`) with `manifest.json` kept in sync.
- **Per-Agent Model Configuration (`models.py`):** Centralizes endpoint, model, API key, temperature, token budget, and reasoning settings per agent in `AGENT_MODELS`, allowing Groq (`openai/gpt-oss-120b`), OpenRouter planning/research models, and dedicated Responses API SSE streaming overrides to be configured independently via `.env`.

---

## 🛠️ 4. Tech Stack

| Category | Technology | Purpose |
|---|---|---|
| **Frontend** | **Next.js 16 (App Router)** | Modern full-stack React framework deployed on **Vercel** |
| | **TypeScript** | Type-safe enterprise frontend code |
| | **Tailwind CSS** | Modern styling, theme gradients, and responsive layout |
| | **FontAwesome (`react-icons`)** | Clean, accessible UI icons |
| **Backend & API** | **FastAPI** | High-performance asynchronous Python REST API & SSE streaming |
| | **Uvicorn** | ASGI web server implementation |
| | **Pydantic v2** | Data validation and settings management |
| **Multi-Agent Engine** | **LangGraph** | Stateful cyclical graph orchestration with branching decision logic |
| **AI & Inference** | **Groq Cloud / OpenRouter** | Low-latency inference & Responses API SSE streaming (`openai/gpt-oss-120b`, etc.) |
| | **Google Gemini API** | Cloud dense vector embeddings (`gemini-embedding-2`) for hybrid RAG |
| **Cloud & Infrastructure** | **AWS EC2** | Hosts containerized FastAPI backend with Caddy reverse proxy |
| | **AWS RDS (PostgreSQL + `pgvector`)** | Private VPC managed database for users, metadata, chat history, & vector embeddings |
| | **AWS EBS** | Persistent block storage for templates, slide JSONs, uploaded PDFs, & workflow logs |
| | **Vercel** | Frontend hosting for [kelo-stats.vercel.app](https://kelo-stats.vercel.app/) |
| | **Docker Compose + Caddy** | Containerized deployment with automatic Let's Encrypt HTTPS & unbuffered SSE |
| **Security & Guardrails** | **`sqlglot` AST Validator** | Enforces strictly read-only SQL execution across PostgreSQL, MySQL, and Oracle |
| **Databases** | **PostgreSQL + pgvector** | App metadata, chat history, full-text `tsvector` keyword search, and semantic vector search |
| | **MySQL & Oracle DB** | Supported connected enterprise customer databases |
| | **SQLAlchemy** | Unified connection pooling and multi-dialect query execution |
| **Authentication** | **Custom JWT Auth** | `bcrypt` password hashing + `PyJWT` access & refresh tokens |
| **Visuals & Export** | **16:9 SlideSpec JSON + `pptxgenjs` / `jsPDF`** | Live-streamed editable React canvas with client-side `.pptx` and PDF export |

---

## 💡 5. Conclusion

**KeloStats** redefines how organizations interact with enterprise databases and unstructured knowledge repositories. By eliminating the manual pipeline of data extraction, SQL debugging, chart crafting, and slide formatting, KeloStats turns hours of tedious work into a seamless conversational interaction.

With its **two-stage schema filtering**, **`sqlglot` read-only AST guardrails**, **self-healing SQL repair**, **multi-source routing** (`database`, `documents`, `research`), and **live-streamed SlideSpec JSON presentation engine**, KeloStats delivers reliable, boardroom-ready intelligence directly from raw enterprise data—fast, accurate, and secure.
