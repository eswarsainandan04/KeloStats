import json
import os
from datetime import date, datetime, time
from decimal import Decimal
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

from sqlalchemy import text
from pydantic import BaseModel, Field, field_validator

# Dialect pretty printer
DIALECT_MAP = {
    "postgres": "PostgreSQL",
    "postgresql": "PostgreSQL",
    "mysql": "MySQL",
    "oracle": "Oracle SQL",
    "oracle_sql": "Oracle SQL",
    "sqlite": "SQLite",
    "mariadb": "MariaDB",
    "mssql": "SQL Server",
    "sqlserver": "SQL Server",
}


def _format_number(val: Any) -> str:
    """Formats int, float, or Decimal cleanly without unnecessary trailing zeros."""
    if val is None:
        return ""
    if isinstance(val, bool):
        return str(val)
    if isinstance(val, int):
        return str(val)
    if isinstance(val, (float, Decimal)):
        f_val = float(val)
        if f_val.is_integer():
            return str(int(f_val))
        # Strip trailing zeros for clean presentation (e.g. 5.2, 0.45, 39.75)
        return f"{f_val:.4f}".rstrip("0").rstrip(".")
    return str(val)


def _format_sample_value(sample: Any) -> str:
    """Formats a single sample value for LLM text prompt representation."""
    if sample is None:
        return "null"
    if isinstance(sample, str):
        # Escape internal quotes if needed and wrap in double quotes
        escaped = sample.replace('"', '\\"')
        return f'"{escaped}"'
    if isinstance(sample, (datetime, date, time)):
        return f'"{sample.isoformat()}"'
    if isinstance(sample, (int, float, Decimal)):
        return _format_number(sample)
    if isinstance(sample, bool):
        return str(sample)
    return f'"{str(sample)}"'


def json_to_llm_text(schema_data: Dict[str, Any]) -> str:
    """
    Dynamically converts a database schema dictionary (JSON) into a structured LLM text prompt format.
    """
    database_name = schema_data.get("database_name") or schema_data.get("service_name") or "Unknown"
    raw_dialect = schema_data.get("database_type") or ""
    dialect = DIALECT_MAP.get(raw_dialect.lower().strip(), raw_dialect.capitalize() if raw_dialect else "SQL")
    schema_name = schema_data.get("schema_name")

    lines: List[str] = []

    # 1. Header Section
    lines.append("DATABASE SCHEMA")
    lines.append("")
    lines.append(f"Database: {database_name}")
    lines.append(f"Dialect: {dialect}")
    if schema_name:
        lines.append(f"Schema: {schema_name}")
    elif schema_data.get("service_name"):
        lines.append(f"Service: {schema_data.get('service_name')}")

    tables = schema_data.get("tables", [])

    # Pre-calculate primary keys per table to accurately resolve foreign key relationships
    table_pk_map: Dict[str, List[str]] = {}
    for tbl in tables:
        t_name = tbl.get("table_name", "")
        pks = [
            col.get("column_name")
            for col in tbl.get("column_wise_summary", [])
            if col.get("is_primary_key")
        ]
        table_pk_map[t_name] = pks

    relationships: List[str] = []

    # 2. Table Sections
    for tbl in tables:
        t_name = tbl.get("table_name", "")
        row_count = tbl.get("number_of_rows", 0)
        cols = tbl.get("column_wise_summary", [])

        lines.append("")
        lines.append(f"TABLE: {t_name}")
        lines.append(f"Rows: {row_count}")
        lines.append("")
        lines.append("Columns:")

        for col in cols:
            col_name = col.get("column_name", "")
            raw_type = col.get("data_type", "")
            # Normalize type string (e.g. "NUMERIC(12, 2)" -> "NUMERIC(12,2)")
            clean_type = raw_type.replace(", ", ",")

            is_pk = col.get("is_primary_key", False)
            is_fk = col.get("is_foreign_key", False)
            ref_tables = col.get("reference_tables", [])
            is_cat = col.get("is_categorical", False)

            null_pct = col.get("null_percentage", 0.0)
            unique_pct = col.get("unique_percentage", 0.0)
            distinct_cnt = col.get("distinct_count")

            min_val = col.get("min_value")
            max_val = col.get("max_value")
            min_date = col.get("min_date")
            max_date = col.get("max_date")
            min_time = col.get("min_time")
            max_time = col.get("max_time")
            min_ts = col.get("min_timestamp") or col.get("min_datetime")
            max_ts = col.get("max_timestamp") or col.get("max_datetime")
            sample_vals = col.get("sample_values", [])
            cat_vals = col.get("categories", [])

            parts: List[str] = [f"- {col_name}", clean_type]

            # Primary Key
            if is_pk:
                parts.append("PK")

            # Foreign Key
            if is_fk and ref_tables:
                for ref_t in ref_tables:
                    # Find target column in referenced table (PK or matching column name)
                    target_col = col_name
                    ref_pks = table_pk_map.get(ref_t, [])
                    if ref_pks:
                        target_col = ref_pks[0]
                    parts.append(f"FK -> {ref_t}.{target_col}")
                    relationships.append(f"- {t_name}.{col_name} -> {ref_t}.{target_col}")

            # Categorical Flag
            if is_cat:
                parts.append("categorical")

            # Uniqueness & Nullability logic:
            # - If unique == 100% (or PK): show 'not_null' instead of unique%
            # - If unique < 100%: show 'unique: X%' instead of 'not_null'
            is_100_unique = is_pk or (unique_pct is not None and unique_pct >= 100.0)

            if is_100_unique:
                parts.append("not_null")
            elif unique_pct is not None:
                parts.append(f"unique: {_format_number(unique_pct)}%")


            # Distinct Count (for categorical columns)
            if is_cat and distinct_cnt is not None:
                parts.append(f"distinct: {distinct_cnt}")

            # Value Range (for numeric / timeseries range-enabled columns)
            if min_val is not None and max_val is not None:
                parts.append(f"range: {_format_number(min_val)}-{_format_number(max_val)}")
            elif min_date is not None and max_date is not None:
                parts.append(f"range: {_format_sample_value(min_date)}-{_format_sample_value(max_date)}")
            elif min_time is not None and max_time is not None:
                parts.append(f"range: {_format_sample_value(min_time)}-{_format_sample_value(max_time)}")
            elif min_ts is not None and max_ts is not None:
                parts.append(f"range: {_format_sample_value(min_ts)}-{_format_sample_value(max_ts)}")

            # Categories or Sample Values
            if is_cat and cat_vals:
                formatted_cats = [_format_sample_value(c) for c in cat_vals]
                cats_str = ", ".join(formatted_cats)
                if distinct_cnt is not None and distinct_cnt > len(cat_vals):
                    remaining = distinct_cnt - len(cat_vals)
                    cats_str += f",..+{remaining}"
                parts.append(f"categories: {cats_str}")
            elif sample_vals:
                formatted_samples = [_format_sample_value(s) for s in sample_vals]
                parts.append(f"samples: {', '.join(formatted_samples)}")

            lines.append(" | ".join(parts))

    # 3. Relationships Section
    if relationships:
        lines.append("")
        lines.append("")
        lines.append("RELATIONSHIPS:")
        for rel in relationships:
            lines.append(rel)

    return "\n".join(lines).strip() + "\n"


def _fetch_schema_from_db(database_id: str) -> Dict[str, Any]:
    """
    Retrieves the schema JSON from the metadata database (user_databases).
    Falls back to local json file in output/ directory if DB record is not accessible.
    """
    clean_id = str(database_id).strip()
    db_id = clean_id if clean_id.startswith("db_") else f"db_{clean_id}"

    schema_data = None

    # Query schema from user_databases table
    query_sql = text("SELECT schema FROM user_databases WHERE database_id = :database_id LIMIT 1;")

    try:
        from app.services.connectors.database import app_db_engine

        with app_db_engine.connect() as conn:
            res = conn.execute(query_sql, {"database_id": db_id}).scalar()
            if res:
                if isinstance(res, str):
                    schema_data = json.loads(res)
                elif isinstance(res, dict):
                    schema_data = res
    except Exception as db_err:
        print(f"[!] Metadata DB query warning: {db_err}")

    # Fallback to schema_extraction/output/{db_id}.json if not found in DB
    if not schema_data:
        json_file = Path(__file__).resolve().parent / "output" / f"{db_id}.json"
        if json_file.exists():
            try:
                with open(json_file, "r", encoding="utf-8") as f:
                    schema_data = json.load(f)
                if schema_data:
                    print(f"[*] Loaded schema from fallback local file: {json_file}")
            except Exception as file_err:
                print(f"[!] Error reading file {json_file}: {file_err}")

    if not schema_data:
        raise ValueError(
            f"Schema JSON could not be found in metadata database or output directory for database_id '{database_id}'."
        )

    return schema_data


def _schema_to_llm(database_id: str) -> str:
    """
    Main function to retrieve schema JSON for database_id, convert it to formatted
    LLM prompt text, and save the result in schema_extraction/output/db_{uuid}.txt.

    :param database_id: Database ID (e.g. 'db_0be7d5cb-9437-432e-a829-b7eb67233687' or UUID)
    :return: Formatted LLM prompt string
    """
    # 1. Retrieve schema JSON
    schema_json = _fetch_schema_from_db(database_id)

    # 2. Convert JSON schema to LLM prompt text
    llm_prompt_text = json_to_llm_text(schema_json)

    # 3. Determine output file name (e.g. db_{uuid}.txt)
    clean_id = str(database_id).strip()
    normalized_db_id = clean_id if clean_id.startswith("db_") else f"db_{clean_id}"

    output_dir = Path(__file__).resolve().parent / "output"
    output_dir.mkdir(parents=True, exist_ok=True)

    txt_file_path = output_dir / f"{normalized_db_id}.txt"
    with open(txt_file_path, "w", encoding="utf-8") as f:
        f.write(llm_prompt_text)

    print(f"[+] LLM Schema text generated and saved to: {txt_file_path}")
    return llm_prompt_text


def _format_row_count(count: Any) -> str:
    """
    Formats table row counts compactly for schema filtering:
    - 0-999 -> exact number (e.g. 42, 999)
    - 1,000-999,999 -> k (e.g. 1k, 51.3k)
    - 1,000,000-999,999,999 -> M (e.g. 2.5M)
    - 1,000,000,000+ -> B (e.g. 1.2B)
    """
    try:
        n = int(count or 0)
    except (TypeError, ValueError):
        return "0"

    if n < 0:
        return "0"
    if n < 1_000:
        return str(n)
    if n < 1_000_000:
        val = f"{n / 1_000:.1f}".rstrip("0").rstrip(".")
        return f"{val}k"
    if n < 1_000_000_000:
        val = f"{n / 1_000_000:.1f}".rstrip("0").rstrip(".")
        return f"{val}M"
    val = f"{n / 1_000_000_000:.1f}".rstrip("0").rstrip(".")
    return f"{val}B"


def schema_filter_input_text(
    database_id: Optional[str] = None,
    schema_data: Optional[Dict[str, Any]] = None,
) -> str:
    """
    Builds a compact schema skeleton string for SchemaFilterAgent:
      table_name(col1 dtype PK, col2 dtype FK->ref_table.ref_col, ...)[rows]

    Accepts either `schema_data` directly or `database_id` to load from metadata DB/file.
    """
    resolved_schema = schema_data
    if resolved_schema is None:
        if not database_id:
            raise ValueError("Either database_id or schema_data is required for schema_filter_input_text().")
        resolved_schema = _fetch_schema_from_db(database_id)

    tables = resolved_schema.get("tables", []) or []

    # Pre-compute PKs per table so FK targets resolve cleanly
    table_pk_map: Dict[str, List[str]] = {}
    for tbl in tables:
        t_name = str(tbl.get("table_name") or "").strip()
        pks = [
            str(col.get("column_name")).strip()
            for col in (tbl.get("column_wise_summary") or [])
            if col.get("is_primary_key") and col.get("column_name")
        ]
        if t_name:
            table_pk_map[t_name] = pks

    lines: List[str] = []
    for tbl in tables:
        t_name = str(tbl.get("table_name") or "").strip()
        if not t_name:
            continue

        row_str = _format_row_count(tbl.get("number_of_rows", 0))
        col_entries: List[str] = []

        for col in (tbl.get("column_wise_summary") or []):
            col_name = str(col.get("column_name") or "").strip()
            if not col_name:
                continue

            raw_type = str(col.get("data_type") or "").strip().replace(", ", ",")
            is_pk = bool(col.get("is_primary_key", False))
            is_fk = bool(col.get("is_foreign_key", False))
            ref_tables = col.get("reference_tables") or []

            tokens = [col_name]
            if raw_type:
                tokens.append(raw_type)
            if is_pk:
                tokens.append("PK")
            if is_fk and ref_tables:
                fk_targets = []
                for ref_t in ref_tables:
                    ref_pks = table_pk_map.get(ref_t, [])
                    target_col = ref_pks[0] if ref_pks else col_name
                    fk_targets.append(f"FK->{ref_t}.{target_col}")
                tokens.append("/".join(fk_targets))

            col_entries.append(" ".join(tokens))

        lines.append(f"{t_name}({', '.join(col_entries)})[{row_str} rows]")

    return "\n".join(lines)


class FilteredTableColumns(BaseModel):
    """Pydantic schema for a single filtered table and its selected column names."""

    table_name: str = Field(..., min_length=1, description="Exact table name from schema")
    columns: List[str] = Field(default_factory=list, description="Exact column names selected for this table")

    @field_validator("table_name")
    @classmethod
    def validate_table_name(cls, value: str) -> str:
        clean = str(value).strip()
        if not clean:
            raise ValueError("table_name must be a non-empty string.")
        return clean

    @field_validator("columns", mode="before")
    @classmethod
    def validate_columns(cls, value: Any) -> List[str]:
        if not isinstance(value, list):
            raise ValueError("columns must be a list of column name strings.")
        cleaned: List[str] = []
        for col in value:
            if not isinstance(col, str):
                raise ValueError("Each column entry must be a string.")
            c = col.strip()
            if c and c not in cleaned:
                cleaned.append(c)
        return cleaned


class FilteredSchemaSelection(BaseModel):
    """Compulsory Pydantic container validating SchemaFilterAgent output."""

    tables: List[FilteredTableColumns] = Field(..., min_length=1)


def get_filtered_tables_columns(
    filtered_tables: Union[str, List[Any], Dict[str, Any]],
    database_id: Optional[str] = None,
    schema_data: Optional[Dict[str, Any]] = None,
) -> str:
    """
    Validates SchemaFilterAgent output strictly via Pydantic and generates the
    exact json_to_llm_text() representation restricted to ONLY the filtered tables
    and columns (automatically keeping PK/FK join keys of selected tables).
    """
    raw_input = filtered_tables
    if isinstance(raw_input, str):
        raw_input = json.loads(raw_input)

    if isinstance(raw_input, dict) and "tables" in raw_input:
        validated = FilteredSchemaSelection.model_validate(raw_input)
    elif isinstance(raw_input, list):
        validated = FilteredSchemaSelection.model_validate({"tables": raw_input})
    else:
        raise ValueError(
            "filtered_tables must be a list of {table_name, columns} items or a JSON string."
        )

    resolved_schema = schema_data
    if resolved_schema is None:
        if not database_id:
            raise ValueError("Either database_id or schema_data is required for get_filtered_tables_columns().")
        resolved_schema = _fetch_schema_from_db(database_id)

    all_tables = resolved_schema.get("tables") or []
    table_lookup: Dict[str, Dict[str, Any]] = {
        str(t.get("table_name") or "").strip().lower(): t
        for t in all_tables
        if t.get("table_name")
    }

    # Merge requested columns per table (case-insensitive match -> exact schema casing)
    selected_col_map: Dict[str, List[str]] = {}
    selected_table_order: List[str] = []

    for item in validated.tables:
        tbl_meta = table_lookup.get(item.table_name.lower())
        if not tbl_meta:
            continue

        exact_tname = str(tbl_meta.get("table_name")).strip()
        col_summary = tbl_meta.get("column_wise_summary") or []
        col_lookup = {
            str(c.get("column_name")).strip().lower(): str(c.get("column_name")).strip()
            for c in col_summary
            if c.get("column_name")
        }
        matched_cols = [
            col_lookup[c.lower()]
            for c in item.columns
            if c.lower() in col_lookup
        ]

        existing = selected_col_map.get(exact_tname, [])
        combined = list(dict.fromkeys([*existing, *matched_cols]))
        selected_col_map[exact_tname] = combined
        if exact_tname not in selected_table_order:
            selected_table_order.append(exact_tname)

    filtered_table_objects: List[Dict[str, Any]] = []
    for t_name in selected_table_order:
        orig_tbl = table_lookup[t_name.lower()]
        allowed_cols = set(selected_col_map[t_name])
        filtered_cols = [
            col
            for col in (orig_tbl.get("column_wise_summary") or [])
            if str(col.get("column_name") or "").strip() in allowed_cols
        ]
        if not filtered_cols:
            filtered_cols = list(orig_tbl.get("column_wise_summary") or [])

        tbl_copy = dict(orig_tbl)
        tbl_copy["column_wise_summary"] = filtered_cols
        tbl_copy["number_of_columns"] = len(filtered_cols)
        filtered_table_objects.append(tbl_copy)

    if not filtered_table_objects:
        raise ValueError("No valid tables/columns from filtered_tables matched the database schema.")

    filtered_schema_payload = dict(resolved_schema)
    filtered_schema_payload["tables"] = filtered_table_objects
    return json_to_llm_text(filtered_schema_payload)


def resolve_schema_context(
    llm_prompt_text: Optional[Union[str, Dict[str, Any]]] = None,
    filtered_tables: Optional[Any] = None,
    database_id: Optional[str] = None,
    schema_data: Optional[Dict[str, Any]] = None,
) -> str:
    """
    Shared dynamic schema resolver imported by SQL agents:
    - Uses pre-built llm_prompt_text if provided (e.g. from get_filtered_tables_columns()).
    - Otherwise builds filtered text via get_filtered_tables_columns() if filtered_tables is supplied.
    - Otherwise falls back to full _schema_to_llm(database_id).
    """
    if llm_prompt_text:
        if isinstance(llm_prompt_text, dict):
            return json_to_llm_text(llm_prompt_text)
        clean_text = str(llm_prompt_text).strip()
        if clean_text:
            return clean_text

    if filtered_tables is not None:
        return get_filtered_tables_columns(
            filtered_tables=filtered_tables,
            database_id=database_id,
            schema_data=schema_data,
        )

    if database_id:
        return _schema_to_llm(database_id=database_id)

    return "No database schema provided."


