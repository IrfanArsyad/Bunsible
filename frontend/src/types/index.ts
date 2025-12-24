// User types
export type UserRole = 'admin' | 'operator' | 'viewer';

export interface User {
  id: number;
  username: string;
  email: string;
  full_name?: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  last_login?: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

// Inventory types
export interface Inventory {
  id: number;
  name: string;
  description?: string;
  file_path?: string;
  created_at: string;
  created_by?: number;
  hosts: Host[];
  groups: HostGroup[];
}

export interface InventoryListItem {
  id: number;
  name: string;
  description?: string;
  host_count: number;
  group_count: number;
  created_at: string;
}

export interface Host {
  id: number;
  hostname: string;
  ip_address?: string;
  port: number;
  ansible_user?: string;
  description?: string;
  variables?: Record<string, unknown>;
  inventory_id: number;
  groups: HostGroup[];
  created_at: string;
}

export interface HostGroup {
  id: number;
  name: string;
  description?: string;
  variables?: Record<string, unknown>;
  inventory_id: number;
  parent_id?: number;
  created_at: string;
}

// Playbook types
export interface Playbook {
  id: number;
  name: string;
  description?: string;
  file_path: string;
  content?: string;
  is_valid: boolean;
  validation_error?: string;
  version: number;
  created_at: string;
  updated_at?: string;
  created_by?: number;
}

export interface PlaybookListItem {
  id: number;
  name: string;
  description?: string;
  file_path: string;
  is_valid: boolean;
  version: number;
  created_at: string;
  updated_at?: string;
}

// Job types
export type JobStatus = 'pending' | 'running' | 'successful' | 'failed' | 'canceled';

export interface Job {
  id: number;
  name?: string;
  playbook_id: number;
  inventory_id: number;
  status: JobStatus;
  extra_vars?: Record<string, unknown>;
  limit_hosts?: string;
  tags?: string;
  skip_tags?: string;
  verbosity: number;
  forks: number;
  check_mode: number;
  diff_mode: number;
  runner_ident?: string;
  started_at?: string;
  finished_at?: string;
  created_at: string;
  created_by?: number;
  schedule_id?: number;
}

export interface JobLog {
  id: number;
  job_id: number;
  event_type?: string;
  event_data?: Record<string, unknown>;
  host?: string;
  task?: string;
  output?: string;
  timestamp: string;
}

export interface JobStats {
  total: number;
  pending: number;
  running: number;
  successful: number;
  failed: number;
  canceled: number;
}

// Schedule types
export interface Schedule {
  id: number;
  name: string;
  description?: string;
  playbook_id: number;
  inventory_id: number;
  cron_expression: string;
  is_active: boolean;
  extra_vars?: Record<string, unknown>;
  limit_hosts?: string;
  tags?: string;
  skip_tags?: string;
  verbosity: number;
  next_run?: string;
  last_run?: string;
  run_count: number;
  created_at: string;
  updated_at?: string;
  created_by?: number;
}

// Dashboard types
export interface DashboardStats {
  jobs: JobStats;
  inventories: number;
  hosts: number;
  playbooks: number;
  active_schedules: number;
  recent_jobs: {
    id: number;
    name?: string;
    status: JobStatus;
    created_at: string;
    finished_at?: string;
  }[];
}

export interface JobHistory {
  date: string;
  successful: number;
  failed: number;
  canceled: number;
  total: number;
}

// Audit Log types
export type AuditAction = 'create' | 'update' | 'delete' | 'login' | 'logout' | 'run' | 'cancel' | 'view';

export interface AuditLog {
  id: number;
  user_id?: number;
  username?: string;
  action: AuditAction;
  resource_type: string;
  resource_id?: number;
  resource_name?: string;
  details?: Record<string, unknown>;
  ip_address?: string;
  user_agent?: string;
  status: string;
  error_message?: string;
  created_at: string;
}

export interface AuditLogStats {
  total: number;
  by_action: Record<string, number>;
  by_resource: Record<string, number>;
  by_status: {
    success: number;
    failure: number;
  };
}

// WebSocket types
export interface WSMessage {
  type: string;
  [key: string]: unknown;
}

export interface WSLogMessage extends WSMessage {
  type: 'log';
  event_type?: string;
  host?: string;
  task?: string;
  output?: string;
  timestamp?: string;
}

export interface WSStatusMessage extends WSMessage {
  type: 'job_status' | 'job_complete';
  status: JobStatus;
  started_at?: string;
  finished_at?: string;
}

// Notification types
export type NotificationType = 'telegram';
export type NotificationEvent = 'job_started' | 'job_completed' | 'job_failed' | 'schedule_triggered';
export type NotificationStatus = 'pending' | 'sent' | 'failed';

export interface NotificationSetting {
  id: number;
  user_id: number;
  telegram_enabled: boolean;
  telegram_chat_id?: string;
  telegram_bot_token?: string;
  notify_on_start: boolean;
  notify_on_success: boolean;
  notify_on_failure: boolean;
  notify_schedule: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Notification {
  id: number;
  user_id: number;
  job_id?: number;
  notification_type: NotificationType;
  event: NotificationEvent;
  status: NotificationStatus;
  recipient?: string;
  title?: string;
  message?: string;
  error_message?: string;
  created_at?: string;
  sent_at?: string;
}

export interface NotificationListResponse {
  total: number;
  notifications: Notification[];
}

export interface TelegramTestResponse {
  success: boolean;
  message: string;
}

export interface GlobalNotificationConfig {
  telegram_bot_configured: boolean;
  telegram_default_chat_configured: boolean;
}

// Playbook Template types
export interface TemplateVariableOption {
  value: string;
  label: string;
}

export interface TemplateVariable {
  name: string;
  label: string;
  type: 'text' | 'select' | 'boolean' | 'password';
  default: string | boolean;
  options?: TemplateVariableOption[];
  description: string;
}

export interface PlaybookTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  variables: TemplateVariable[];
  content: string;
}

export interface PlaybookTemplatesResponse {
  templates: PlaybookTemplate[];
  categories: string[];
}

// Variable types
export type VariableScope = 'global' | 'inventory' | 'playbook';
export type VariableType = 'plain' | 'secret' | 'ssh_key';

export interface Variable {
  id: number;
  name: string;
  value: string;
  description?: string;
  variable_type: VariableType;
  is_encrypted: boolean;
  scope: VariableScope;
  inventory_id?: number;
  playbook_id?: number;
  inventory_name?: string;
  playbook_name?: string;
  created_at: string;
  updated_at?: string;
  created_by?: number;
}

export interface VariableListResponse {
  total: number;
  variables: Variable[];
}

// Host Facts types
export interface HostFactsResponse {
  host_id: number;
  facts: Record<string, unknown> | null;
  status: 'never_gathered' | 'gathering' | 'success' | 'failed';
  gathered_at: string | null;
  error_message?: string;
}

export interface HostFactsStatus {
  host_id: number;
  hostname: string;
  status: 'never_gathered' | 'gathering' | 'success' | 'failed';
  gathered_at: string | null;
  error_message?: string;
}

// Cloudflare Tunnel types
export type TunnelStatus = 'unknown' | 'running' | 'stopped' | 'error';

export interface CloudflareTunnel {
  id: number;
  tunnel_id: string;
  name: string;
  status: TunnelStatus;
  credentials_file?: string;
  config_file?: string;
  account_id?: string;
  created_at: string;
  updated_at?: string;
  created_by?: number;
  ingress_rules: IngressRule[];
}

export interface CloudflareTunnelListItem {
  id: number;
  tunnel_id: string;
  name: string;
  status: TunnelStatus;
  ingress_count: number;
  created_at: string;
}

export interface IngressRule {
  id: number;
  tunnel_id: number;
  priority: number;
  hostname?: string;
  path?: string;
  service: string;
  origin_request?: Record<string, unknown>;
  is_catch_all: boolean;
  created_at: string;
  updated_at?: string;
}

export interface TunnelConfig {
  tunnel: string;
  credentials_file: string;
  ingress: Array<{
    hostname?: string;
    path?: string;
    service: string;
    originRequest?: Record<string, unknown>;
  }>;
  raw_yaml: string;
}

export interface CloudflareAPIConfig {
  id: number;
  account_id: string;
  zone_id?: string;
  is_configured: boolean;
  created_at: string;
}

export interface CloudflaredStatus {
  installed: boolean;
  version?: string;
  message: string;
}

export interface ServiceActionResponse {
  success: boolean;
  message: string;
  status?: TunnelStatus;
}

export interface CloudflareSyncResponse {
  success: boolean;
  message: string;
  synced_rules: number;
}

export interface ConfigValidationResponse {
  valid: boolean;
  message: string;
}
