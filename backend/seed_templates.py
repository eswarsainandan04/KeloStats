import json
import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine, text

current_dir = Path(__file__).resolve().parent
env_file = current_dir / ".env"
if env_file.exists():
    load_dotenv(dotenv_path=env_file)
else:
    load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    print("[-] DATABASE_URL is not set.", file=sys.stderr)
    sys.exit(1)

TEMPLATE_ID = "temp_a48f92b1-5e23-4d7a-8c90-1b3e5f7a9d02"
TEMPLATE_NAME = "Orange Simple Professional Minimalist Pitch Deck"
TEMPLATE_CATEGORY = "Corporate"

TEMPLATE_COMPONENTS = [
    ("cover", {
        "title": "string",
        "companyName": "string (optional)",
        "author": "string (optional)",
        "subtitle": "string (optional)",
        "accentWidth": "number (optional)",
        "align": "left | center | right (optional)",
    }),
    ("header", {
        "title": "string",
        "eyebrow": "string (optional)",
        "subtitle": "string (optional)",
        "showAccentBar": "boolean (optional)",
        "accentWidth": "number (optional)",
        "titleSize": "number (optional)",
        "dark": "boolean (optional)",
        "align": "left | center | right (optional)",
    }),
    ("text", {
        "text": "string",
        "role": "title | heading | subheading | body | caption | eyebrow (optional)",
        "font": "sans | serif (optional)",
        "size": "number (optional)",
        "weight": "normal | medium | semibold | bold | extrabold (optional)",
        "color": "string hex (optional)",
        "align": "left | center | right (optional)",
        "uppercase": "boolean (optional)",
        "markdown": "boolean (optional)",
    }),
    ("toc", {
        "items": [{"number": "string", "title": "string", "description": "string (optional)"}],
        "showDividers": "boolean (optional)",
        "fontSize": "number (optional)",
        "rowGap": "number (optional)",
        "dark": "boolean (optional)",
    }),
    ("bullet_list", {
        "title": "string (optional)",
        "items": ["string"],
        "marker": "square | dot | number | bar (optional)",
        "fontSize": "number (optional)",
        "dark": "boolean (optional)",
    }),
    ("panel", {
        "title": "string (optional)",
        "eyebrow": "string (optional)",
        "body": "string (optional)",
        "items": ["string (optional)"],
        "footer": "string (optional)",
        "variant": "default | accent_top | accent_left | tinted | dark | outline (optional)",
        "padding": "number (optional)",
        "markdown": "boolean (optional)",
    }),
    ("kpi_card", {
        "label": "string",
        "value": "string | number",
        "trend": "string (optional)",
        "trendDirection": "up | down | neutral (optional)",
        "subtext": "string (optional)",
        "prefix": "string (optional)",
        "suffix": "string (optional)",
        "variant": "accent_top | accent_left | minimal | dark | tinted (optional)",
    }),
    ("table", {
        "title": "string (optional)",
        "columns": [{"key": "string", "label": "string", "align": "left | center | right (optional)", "width": "number (optional)"}],
        "rows": "array of object",
        "headerVariant": "dark | accent | minimal (optional)",
        "striped": "boolean (optional)",
        "compact": "boolean (optional)",
        "caption": "string (optional)",
    }),
    ("bar_chart", {
        "title": "string (optional)",
        "subtitle": "string (optional)",
        "labels": ["string"],
        "datasets": [{"label": "string", "data": ["number"], "color": "string hex (optional)"}],
        "data": "array of object (optional)",
        "xKey": "string (optional)",
        "yKey": "string (optional)",
        "horizontal": "boolean (optional)",
        "stacked": "boolean (optional)",
        "showValues": "boolean (optional)",
        "showLegend": "boolean (optional)",
        "valuePrefix": "string (optional)",
        "valueSuffix": "string (optional)",
        "colors": ["string hex (optional)"],
        "bordered": "boolean (optional)",
    }),
    ("line_chart", {
        "title": "string (optional)",
        "subtitle": "string (optional)",
        "labels": ["string"],
        "datasets": [{"label": "string", "data": ["number"], "color": "string hex (optional)", "fill": "boolean (optional)"}],
        "data": "array of object (optional)",
        "xKey": "string (optional)",
        "yKey": "string (optional)",
        "smooth": "boolean (optional)",
        "area": "boolean (optional)",
        "showValues": "boolean (optional)",
        "showLegend": "boolean (optional)",
        "valuePrefix": "string (optional)",
        "valueSuffix": "string (optional)",
        "colors": ["string hex (optional)"],
        "bordered": "boolean (optional)",
    }),
    ("pie_chart", {
        "title": "string (optional)",
        "subtitle": "string (optional)",
        "labels": ["string"],
        "values": ["number"],
        "data": "array of object (optional)",
        "nameKey": "string (optional)",
        "valueKey": "string (optional)",
        "centerLabel": "string (optional)",
        "centerValue": "string (optional)",
        "showPercentages": "boolean (optional)",
        "valuePrefix": "string (optional)",
        "valueSuffix": "string (optional)",
        "colors": ["string hex (optional)"],
        "bordered": "boolean (optional)",
    }),
    ("doughnut_chart", {
        "title": "string (optional)",
        "subtitle": "string (optional)",
        "labels": ["string"],
        "values": ["number"],
        "data": "array of object (optional)",
        "nameKey": "string (optional)",
        "valueKey": "string (optional)",
        "centerLabel": "string (optional)",
        "centerValue": "string (optional)",
        "showPercentages": "boolean (optional)",
        "valuePrefix": "string (optional)",
        "valueSuffix": "string (optional)",
        "colors": ["string hex (optional)"],
        "bordered": "boolean (optional)",
    }),
    ("quote", {
        "quote": "string",
        "author": "string (optional)",
        "role": "string (optional)",
        "variant": "accent_left | centered | dark (optional)",
    }),
    ("timeline", {
        "steps": [{"label": "string", "title": "string", "description": "string (optional)"}],
        "orientation": "horizontal | vertical (optional)",
    }),
    ("comparison", {
        "columns": [{"title": "string", "subtitle": "string (optional)", "items": ["string"], "highlight": "boolean (optional)"}],
        "gap": "number (optional)",
    }),
    ("image", {
        "src": "string (optional)",
        "alt": "string (optional)",
        "caption": "string (optional)",
        "fit": "cover | contain (optional)",
        "accentFrame": "boolean (optional)",
        "borderRadius": "number (optional)",
    }),
    ("divider", {
        "orientation": "horizontal | vertical (optional)",
        "variant": "accent | subtle | dark (optional)",
        "thickness": "number (optional)",
    }),
    ("progress_bars", {
        "title": "string (optional)",
        "items": [{"label": "string", "value": "number", "max": "number (optional)", "displayValue": "string (optional)", "color": "string hex (optional)"}],
        "bordered": "boolean (optional)",
    }),
]


def seed_templates() -> None:
    host_info = DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else DATABASE_URL
    print(f"[*] Seeding template '{TEMPLATE_ID}' into: {host_info}")

    engine = create_engine(DATABASE_URL, pool_pre_ping=True)
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                INSERT INTO templates (template_id, template_name, category)
                VALUES (:template_id, :template_name, :category)
                ON CONFLICT (template_id) DO UPDATE SET
                    template_name = EXCLUDED.template_name,
                    category = EXCLUDED.category,
                    updated_at = CURRENT_TIMESTAMP;
                """
            ),
            {
                "template_id": TEMPLATE_ID,
                "template_name": TEMPLATE_NAME,
                "category": TEMPLATE_CATEGORY,
            },
        )

        for component_type, props_schema in TEMPLATE_COMPONENTS:
            conn.execute(
                text(
                    """
                    INSERT INTO template_components (template_id, component_type, props_schema)
                    VALUES (:template_id, :component_type, CAST(:props_schema AS jsonb))
                    ON CONFLICT (template_id, component_type) DO UPDATE SET
                        props_schema = EXCLUDED.props_schema,
                        updated_at = CURRENT_TIMESTAMP;
                    """
                ),
                {
                    "template_id": TEMPLATE_ID,
                    "component_type": component_type,
                    "props_schema": json.dumps(props_schema),
                },
            )

    print(f"[SUCCESS] Seeded 1 template + {len(TEMPLATE_COMPONENTS)} template_components rows.")


if __name__ == "__main__":
    seed_templates()
