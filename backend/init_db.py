import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine, text

# Locate and load .env file from current file directory or parent directory
current_dir = Path(__file__).resolve().parent
if (current_dir / ".env").exists():
    load_dotenv(dotenv_path=current_dir / ".env")
elif (current_dir.parent / ".env").exists():
    load_dotenv(dotenv_path=current_dir.parent / ".env")
else:
    load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://root:@localhost:5432/kelostats")

# 1. Users table DDL
CREATE_USERS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS users (
    user_id UUID PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
"""

# 2. User databases table DDL (with database_id PK and user_id FK -> users)
CREATE_USER_DATABASES_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS user_databases (
    database_id VARCHAR(255) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,

    database_type VARCHAR(50) NOT NULL,
    database_name VARCHAR(255),

    host VARCHAR(255) NOT NULL,
    port INTEGER NOT NULL,

    username VARCHAR(255) NOT NULL,
    password TEXT NOT NULL,

    schema_name VARCHAR(255),
    service_name VARCHAR(255),
    ssl_mode VARCHAR(50) DEFAULT 'prefer',
    schema JSONB,
    display_name VARCHAR(255),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_user_databases_user_id ON user_databases(user_id);
"""

# 3. Templates table DDL
CREATE_TEMPLATES_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS templates (
    template_id VARCHAR(255) PRIMARY KEY,
    template_name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
"""

# 4. Template components table DDL (FK -> templates)
CREATE_TEMPLATE_COMPONENTS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS template_components (
    id SERIAL PRIMARY KEY,
    template_id VARCHAR(255) NOT NULL REFERENCES templates(template_id) ON DELETE CASCADE,
    component_type VARCHAR(100) NOT NULL,
    props_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (template_id, component_type)
);
CREATE INDEX IF NOT EXISTS idx_template_components_template_id ON template_components(template_id);
"""

# 5. Users documents table DDL (FK -> users)
CREATE_USERS_DOCUMENTS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS users_documents (
    document_id VARCHAR(255) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50) NOT NULL,
    file_size BIGINT NOT NULL,
    total_pages INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_users_documents_user_id ON users_documents(user_id);
"""

# 6. User collections table DDL (FK -> users)
CREATE_USER_COLLECTIONS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS user_collections (
    collection_id VARCHAR(255) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    display_name VARCHAR(255) NOT NULL,
    documents JSONB DEFAULT '[]'::jsonb,
    total_files INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_user_collections_user_id ON user_collections(user_id);
"""

# 7. Workspace table DDL (FKs -> users, user_databases, user_collections, templates)
CREATE_WORKSPACE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS workspace (
    project_id VARCHAR(255) PRIMARY KEY,
    project_name VARCHAR(255) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    database_id VARCHAR(255) REFERENCES user_databases(database_id) ON DELETE SET NULL,
    collection_id VARCHAR(255) REFERENCES user_collections(collection_id) ON DELETE SET NULL,
    source VARCHAR(50),
    response_mode VARCHAR(50) DEFAULT 'agent',
    template_id VARCHAR(255) NOT NULL REFERENCES templates(template_id) ON DELETE RESTRICT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
"""

# 8. Chat messages table DDL (FK -> workspace)
CREATE_CHAT_MESSAGES_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS chat_messages (
    message_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id VARCHAR(255) NOT NULL REFERENCES workspace(project_id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_project_id ON chat_messages(project_id);
"""

# 9. Enable pgvector extension DDL
ENABLE_PGVECTOR_EXTENSION_SQL = """
CREATE EXTENSION IF NOT EXISTS vector;
"""

# 10. Document chunks table DDL (FKs -> user_collections, users_documents)
CREATE_DOCUMENT_CHUNKS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS document_chunks (
    chunk_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id VARCHAR(255) REFERENCES user_collections(collection_id) ON DELETE CASCADE,
    document_id VARCHAR(255) NOT NULL REFERENCES users_documents(document_id) ON DELETE CASCADE,
    chunk_index INTEGER DEFAULT 0,
    context TEXT,
    embedding vector,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_document_chunks_document_id ON document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_collection_id ON document_chunks(collection_id);
"""

def init_db(db_url: str = None) -> bool:
    """
    Creates all tables, foreign-key relationships, and indexes if they do not exist.
    """
    target_url = db_url or DATABASE_URL
    print(f"[*] Connecting to database using URL: {target_url.split('@')[-1] if '@' in target_url else target_url}")

    try:
        engine = create_engine(target_url, pool_pre_ping=True)
        with engine.connect() as conn:
            # 1. Base & Reference Tables (ordered so every FK parent exists first)
            conn.execute(text(CREATE_USERS_TABLE_SQL))
            conn.commit()
            print("[+] Table 'users' created/verified successfully!")

            conn.execute(text(CREATE_USER_DATABASES_TABLE_SQL))
            conn.commit()
            print("[+] Table 'user_databases' created/verified successfully (PK: database_id, FK: user_id)!")

            conn.execute(text(CREATE_TEMPLATES_TABLE_SQL))
            conn.commit()
            print("[+] Table 'templates' created/verified successfully!")

            conn.execute(text(CREATE_TEMPLATE_COMPONENTS_TABLE_SQL))
            conn.commit()
            print("[+] Table 'template_components' created/verified successfully (FK: template_id)!")

            conn.execute(text(CREATE_USER_COLLECTIONS_TABLE_SQL))
            conn.commit()
            print("[+] Table 'user_collections' created/verified successfully!")

            conn.execute(text(CREATE_USERS_DOCUMENTS_TABLE_SQL))
            conn.commit()
            print("[+] Table 'users_documents' created/verified successfully!")

            conn.execute(text(CREATE_WORKSPACE_TABLE_SQL))
            conn.commit()
            print("[+] Table 'workspace' created/verified successfully (FKs: user_id, database_id, collection_id, template_id)!")

            conn.execute(text(CREATE_CHAT_MESSAGES_TABLE_SQL))
            conn.commit()
            print("[+] Table 'chat_messages' created/verified successfully!")

            # 2. PGVector Extension (safe execution query)
            has_pgvector = False
            try:
                conn.execute(text(ENABLE_PGVECTOR_EXTENSION_SQL))
                conn.commit()
                has_pgvector = True
                print("[+] Extension 'vector' (pgvector) enabled successfully!")
            except Exception:
                conn.rollback()
                print("[!] Notice: pgvector extension is not available on this PostgreSQL installation.")
                print("    Creating 'document_chunks' table with fallback 'embedding TEXT' column.")

            # 3. Document Chunks Table (vector if extension available, otherwise TEXT fallback)
            if has_pgvector:
                conn.execute(text(CREATE_DOCUMENT_CHUNKS_TABLE_SQL))
            else:
                fallback_chunks_sql = CREATE_DOCUMENT_CHUNKS_TABLE_SQL.replace("embedding vector,", "embedding TEXT,")
                conn.execute(text(fallback_chunks_sql))
            conn.commit()
            print("[+] Table 'document_chunks' created/verified successfully!")

            # 4. Workspace Indexes
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_workspace_user_id ON workspace(user_id);"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_workspace_collection_id ON workspace(collection_id);"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_workspace_database_id ON workspace(database_id);"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_workspace_template_id ON workspace(template_id);"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_workspace_source ON workspace(source);"))
            conn.commit()
            print("[+] Workspace indexes verified successfully!")

        return True
    except Exception as e:
        print(f"[-] Error creating tables: {e}", file=sys.stderr)
        return False


if __name__ == "__main__":
    print("========================================")
    print("  Initializing Kelostats Database Table ")
    print("========================================")
    success = init_db()
    if success:
        print("[SUCCESS] Database initialization completed.")
    else:
        print("[FAILED] Could not complete database initialization.")
