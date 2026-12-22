export interface UserRecord {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
}

export type PublicUser = Omit<UserRecord, "password_hash">;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export type TiptapJSON = {
  type: "doc";
  content?: Array<Record<string, unknown>>;
};

export interface DocumentRecord {
  id: string;
  title: string;
  content_json: TiptapJSON;
  content_html: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentShareRecord {
  id: string;
  document_id: string;
  shared_with_user_id: string;
  created_at: string;
}

export interface DocumentListItem {
  id: string;
  title: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  created_at: string;
  updated_at: string;
  is_owner: boolean;
  share_count?: number;
}

export interface DocumentShareView {
  id: string;
  document_id: string;
  shared_with_user_id: string;
  email: string;
  name: string;
  created_at: string;
}
