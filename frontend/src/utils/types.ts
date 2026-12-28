export interface DatabaseItem {
  db_id: string;
  database_type: string;
  database_name?: string;
  host: string;
  port: number;
  username: string;
  schema_name?: string;
  service_name?: string;
  ssl_mode?: string;
  created_at?: string;
  display_name?: string;
}

export interface TemplateItem {
  template_id: string;
  template_name: string;
  category: string;
  preview_url: string;
}

export interface DocumentItem {
  document_id: string;
  file_name: string;
  file_type?: string;
  file_size?: number;
  total_pages?: number;
  chunks_count?: number;
  s3_path?: string;
  created_at?: string;
}

export interface CollectionItem {
  collection_id: string;
  display_name: string;
  user_id?: string;
  total_files: number;
  documents: DocumentItem[];
  created_at?: string;
  updated_at?: string;
  status?: "processing" | "completed" | "failed";
  errorMessage?: string;
}

export interface WorkspaceItem {
  project_id: string;
  project_name: string;
  user_id: string;
  database_id?: string;
  database_name?: string;
  database_display_name?: string;
  database_type?: string;
  collection_id?: string;
  collection_display_name?: string;
  source?: "database" | "documents" | "research";
  template_id?: string;
  template_name?: string;
  template_category?: string;
  slide_count: number;
  has_pptx: boolean;
  s3_folder: string;
  created_at?: string;
  updated_at?: string;
}

export interface SlideItem {
  slide_number: number;
  filename: string;
  name: string;
  s3_key?: string;
  json?: unknown;
}
