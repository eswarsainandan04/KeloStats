from typing import Tuple

import sqlglot
from sqlglot import exp
from sqlglot.errors import ParseError


_DIALECT_MAP = {
    "postgres": "postgres",
    "postgresql": "postgres",
    "mysql": "mysql",
    "oracle": "oracle",
    "oracledb": "oracle",
}

_ALLOWED_READ_ROOTS = (
    exp.Select,
    exp.Union,
    exp.Subquery,
    exp.Intersect,
    exp.Except,
)

# Mutating, DDL, session-altering, file-output, and unparsed vendor commands rejected anywhere in the AST
_FORBIDDEN_NODE_TYPES = (
    exp.Insert,
    exp.Update,
    exp.Delete,
    exp.Drop,
    exp.Alter,
    exp.Create,
    exp.Merge,
    exp.TruncateTable,
    exp.Copy,
    exp.Grant,
    exp.Revoke,
    exp.Commit,
    exp.Rollback,
    exp.Set,
    exp.Use,
    exp.LoadData,
    exp.Kill,
    exp.Into,
    exp.Command,
)

_FORBIDDEN_FUNCTIONS = {
    "pg_sleep",
    "sleep",
    "pg_read_file",
    "pg_read_binary_file",
    "pg_ls_dir",
    "pg_stat_file",
    "lo_import",
    "lo_export",
    "dblink",
    "dblink_exec",
    "dblink_connect",
    "load_file",
    "utl_http",
    "utl_file",
    "dbms_pipe",
}


def _resolve_dialect(dialect_type: str) -> str:
    raw = str(dialect_type or "").lower().strip()
    if raw in _DIALECT_MAP:
        return _DIALECT_MAP[raw]
    if "oracle" in raw:
        return "oracle"
    if "mysql" in raw:
        return "mysql"
    if "postgres" in raw:
        return "postgres"
    return "postgres"


def validate_sql_gaurdrail(dialect_type: str, sql: str) -> Tuple[bool, str]:
    """
    AST-based SQL guardrail powered by sqlglot.
    Validates that `sql` is a single, syntactically valid read-only query
    for the target `dialect_type`, returning `(is_safe, violation_reason)`.
    """
    if not sql or not str(sql).strip():
        return False, "Generated SQL query is empty."

    dialect = _resolve_dialect(dialect_type)

    try:
        parsed = [stmt for stmt in sqlglot.parse(sql, read=dialect) if stmt is not None]
    except ParseError as err:
        return False, f"Invalid SQL syntax for {dialect}: {err}"

    if len(parsed) == 0:
        return False, "Generated SQL query is empty."

    if len(parsed) > 1:
        return False, "Multiple SQL statements detected. Only a single read-only SELECT query is allowed."

    root = parsed[0]
    if not isinstance(root, _ALLOWED_READ_ROOTS):
        return False, (
            f"Forbidden statement type '{type(root).__name__}' detected. "
            "Only read-only SELECT queries are allowed."
        )

    for node in root.walk():
        if isinstance(node, _FORBIDDEN_NODE_TYPES):
            return False, (
                f"Forbidden mutating or non-read SQL operation '{type(node).__name__}' detected. "
                "Only read-only SELECT queries are allowed."
            )

        if isinstance(node, (exp.Anonymous, exp.Func)):
            if isinstance(node, exp.Anonymous):
                raw_name = getattr(node, "name", "")
            else:
                try:
                    raw_name = node.sql_name()
                except Exception:
                    raw_name = getattr(node, "name", "")
            func_name = str(raw_name or "").lower().strip()
            if func_name in _FORBIDDEN_FUNCTIONS:
                return False, f"Forbidden SQL function '{func_name}' detected."

    return True, ""



