import axios, { AxiosError } from 'axios';
import type {
  AuthResponse,
  LoginCredentials,
  User,
  Inventory,
  InventoryListItem,
  Host,
  HostGroup,
  Playbook,
  PlaybookListItem,
  Job,
  JobLog,
  JobStats,
  Schedule,
  DashboardStats,
  JobHistory,
  AuditLog,
  AuditLogStats,
  AuditAction,
  NotificationSetting,
  NotificationListResponse,
  TelegramTestResponse,
  GlobalNotificationConfig,
  PlaybookTemplate,
  PlaybookTemplatesResponse,
  Variable,
  VariableListResponse,
  VariableScope,
  HostFactsResponse,
  HostFactsStatus,
  CloudflareTunnel,
  CloudflareTunnelListItem,
  IngressRule,
  TunnelConfig,
  CloudflareAPIConfig,
  CloudflaredStatus,
  ServiceActionResponse,
  CloudflareSyncResponse,
  ConfigValidationResponse,
} from '@/types';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const formData = new URLSearchParams();
    formData.append('username', credentials.username);
    formData.append('password', credentials.password);
    const response = await api.post<AuthResponse>('/auth/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    return response.data;
  },

  register: async (data: {
    username: string;
    email: string;
    password: string;
    full_name?: string;
  }): Promise<User> => {
    const response = await api.post<User>('/auth/register', data);
    return response.data;
  },

  getMe: async (): Promise<User> => {
    const response = await api.get<User>('/auth/me');
    return response.data;
  },

  updateMe: async (data: Partial<User & { password?: string }>): Promise<User> => {
    const response = await api.put<User>('/auth/me', data);
    return response.data;
  },

  getUsers: async (): Promise<User[]> => {
    const response = await api.get<User[]>('/auth/users');
    return response.data;
  },

  updateUser: async (id: number, data: Partial<User>): Promise<User> => {
    const response = await api.put<User>(`/auth/users/${id}`, data);
    return response.data;
  },

  deleteUser: async (id: number): Promise<void> => {
    await api.delete(`/auth/users/${id}`);
  },
};

// Dashboard API
export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    const response = await api.get<DashboardStats>('/dashboard/stats');
    return response.data;
  },

  getJobHistory: async (days = 7): Promise<JobHistory[]> => {
    const response = await api.get<JobHistory[]>(`/dashboard/job-history?days=${days}`);
    return response.data;
  },
};

// Inventory API
export const inventoryApi = {
  list: async (): Promise<InventoryListItem[]> => {
    const response = await api.get<InventoryListItem[]>('/inventories');
    return response.data;
  },

  get: async (id: number): Promise<Inventory> => {
    const response = await api.get<Inventory>(`/inventories/${id}`);
    return response.data;
  },

  create: async (data: { name: string; description?: string }): Promise<Inventory> => {
    const response = await api.post<Inventory>('/inventories', data);
    return response.data;
  },

  update: async (id: number, data: { name?: string; description?: string }): Promise<Inventory> => {
    const response = await api.put<Inventory>(`/inventories/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/inventories/${id}`);
  },

  export: async (id: number): Promise<{ content: string; filename: string }> => {
    const response = await api.get<{ content: string; filename: string }>(`/inventories/${id}/export`);
    return response.data;
  },

  // Hosts
  listHosts: async (inventoryId: number): Promise<Host[]> => {
    const response = await api.get<Host[]>(`/inventories/${inventoryId}/hosts`);
    return response.data;
  },

  createHost: async (inventoryId: number, data: Partial<Host>): Promise<Host> => {
    const response = await api.post<Host>(`/inventories/${inventoryId}/hosts`, data);
    return response.data;
  },

  updateHost: async (inventoryId: number, hostId: number, data: Partial<Host>): Promise<Host> => {
    const response = await api.put<Host>(`/inventories/${inventoryId}/hosts/${hostId}`, data);
    return response.data;
  },

  deleteHost: async (inventoryId: number, hostId: number): Promise<void> => {
    await api.delete(`/inventories/${inventoryId}/hosts/${hostId}`);
  },

  // Groups
  listGroups: async (inventoryId: number): Promise<HostGroup[]> => {
    const response = await api.get<HostGroup[]>(`/inventories/${inventoryId}/groups`);
    return response.data;
  },

  createGroup: async (inventoryId: number, data: Partial<HostGroup>): Promise<HostGroup> => {
    const response = await api.post<HostGroup>(`/inventories/${inventoryId}/groups`, data);
    return response.data;
  },

  updateGroup: async (inventoryId: number, groupId: number, data: Partial<HostGroup>): Promise<HostGroup> => {
    const response = await api.put<HostGroup>(`/inventories/${inventoryId}/groups/${groupId}`, data);
    return response.data;
  },

  deleteGroup: async (inventoryId: number, groupId: number): Promise<void> => {
    await api.delete(`/inventories/${inventoryId}/groups/${groupId}`);
  },
};

// Playbook API
export const playbookApi = {
  list: async (): Promise<PlaybookListItem[]> => {
    const response = await api.get<PlaybookListItem[]>('/playbooks');
    return response.data;
  },

  get: async (id: number): Promise<Playbook> => {
    const response = await api.get<Playbook>(`/playbooks/${id}`);
    return response.data;
  },

  create: async (data: { name: string; description?: string; content: string }): Promise<Playbook> => {
    const response = await api.post<Playbook>('/playbooks', data);
    return response.data;
  },

  update: async (id: number, data: { name?: string; description?: string; content?: string }): Promise<Playbook> => {
    const response = await api.put<Playbook>(`/playbooks/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/playbooks/${id}`);
  },

  validate: async (id: number): Promise<{ is_valid: boolean; error?: string }> => {
    const response = await api.post<{ is_valid: boolean; error?: string }>(`/playbooks/${id}/validate`);
    return response.data;
  },

  export: async (id: number): Promise<{ content: string; filename: string; name: string; description: string }> => {
    const response = await api.get<Playbook>(`/playbooks/${id}`);
    const playbook = response.data;
    return {
      content: playbook.content || '',
      filename: `${playbook.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.yml`,
      name: playbook.name,
      description: playbook.description || '',
    };
  },

  import: async (data: { name: string; description?: string; content: string }): Promise<Playbook> => {
    const response = await api.post<Playbook>('/playbooks', data);
    return response.data;
  },

  listFiles: async (): Promise<{ name: string; path: string; size: number; modified: number }[]> => {
    const response = await api.get('/playbooks/files/list');
    return response.data;
  },

  listRoles: async (): Promise<{ name: string; path: string }[]> => {
    const response = await api.get('/playbooks/roles/list');
    return response.data;
  },

  installRole: async (roleName: string): Promise<{ message: string; output: string }> => {
    const response = await api.post(`/playbooks/roles/install?role_name=${encodeURIComponent(roleName)}`);
    return response.data;
  },

  getTemplates: async (): Promise<PlaybookTemplatesResponse> => {
    const response = await api.get<PlaybookTemplatesResponse>('/playbooks/templates');
    return response.data;
  },

  getTemplate: async (templateId: string): Promise<PlaybookTemplate> => {
    const response = await api.get<PlaybookTemplate>(`/playbooks/templates/${templateId}`);
    return response.data;
  },
};

// Job API
export const jobApi = {
  list: async (params?: { status?: string; limit?: number; offset?: number }): Promise<Job[]> => {
    const response = await api.get<Job[]>('/jobs', { params });
    return response.data;
  },

  get: async (id: number): Promise<Job> => {
    const response = await api.get<Job>(`/jobs/${id}`);
    return response.data;
  },

  getStats: async (): Promise<JobStats> => {
    const response = await api.get<JobStats>('/jobs/stats');
    return response.data;
  },

  create: async (data: {
    playbook_id: number;
    inventory_id: number;
    name?: string;
    extra_vars?: Record<string, unknown>;
    limit_hosts?: string;
    tags?: string;
    skip_tags?: string;
    verbosity?: number;
    forks?: number;
    check_mode?: boolean;
    diff_mode?: boolean;
  }): Promise<Job> => {
    const response = await api.post<Job>('/jobs', data);
    return response.data;
  },

  getLogs: async (id: number, params?: { limit?: number; offset?: number }): Promise<JobLog[]> => {
    const response = await api.get<JobLog[]>(`/jobs/${id}/logs`, { params });
    return response.data;
  },

  cancel: async (id: number): Promise<void> => {
    await api.post(`/jobs/${id}/cancel`);
  },

  rerun: async (id: number): Promise<Job> => {
    const response = await api.post<Job>(`/jobs/${id}/rerun`);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/jobs/${id}`);
  },
};

// Schedule API
export const scheduleApi = {
  list: async (): Promise<Schedule[]> => {
    const response = await api.get<Schedule[]>('/schedules');
    return response.data;
  },

  get: async (id: number): Promise<Schedule> => {
    const response = await api.get<Schedule>(`/schedules/${id}`);
    return response.data;
  },

  create: async (data: {
    name: string;
    description?: string;
    playbook_id: number;
    inventory_id: number;
    cron_expression: string;
    extra_vars?: Record<string, unknown>;
    limit_hosts?: string;
    tags?: string;
    skip_tags?: string;
    verbosity?: number;
  }): Promise<Schedule> => {
    const response = await api.post<Schedule>('/schedules', data);
    return response.data;
  },

  update: async (id: number, data: Partial<Schedule>): Promise<Schedule> => {
    const response = await api.put<Schedule>(`/schedules/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/schedules/${id}`);
  },

  toggle: async (id: number): Promise<{ is_active: boolean }> => {
    const response = await api.post<{ is_active: boolean }>(`/schedules/${id}/toggle`);
    return response.data;
  },
};

// Audit Log API
export const auditLogApi = {
  list: async (params?: {
    user_id?: number;
    action?: AuditAction;
    resource_type?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
    limit?: number;
    offset?: number;
  }): Promise<AuditLog[]> => {
    const response = await api.get<AuditLog[]>('/audit-logs', { params });
    return response.data;
  },

  get: async (id: number): Promise<AuditLog> => {
    const response = await api.get<AuditLog>(`/audit-logs/${id}`);
    return response.data;
  },

  getStats: async (): Promise<AuditLogStats> => {
    const response = await api.get<AuditLogStats>('/audit-logs/stats');
    return response.data;
  },

  getActions: async (): Promise<string[]> => {
    const response = await api.get<string[]>('/audit-logs/actions');
    return response.data;
  },

  getResourceTypes: async (): Promise<string[]> => {
    const response = await api.get<string[]>('/audit-logs/resource-types');
    return response.data;
  },
};

// Notification API
export const notificationApi = {
  getSettings: async (): Promise<NotificationSetting> => {
    const response = await api.get<NotificationSetting>('/notifications/settings');
    return response.data;
  },

  updateSettings: async (data: Partial<NotificationSetting>): Promise<NotificationSetting> => {
    const response = await api.put<NotificationSetting>('/notifications/settings', data);
    return response.data;
  },

  testTelegram: async (botToken: string, chatId: string): Promise<TelegramTestResponse> => {
    const response = await api.post<TelegramTestResponse>('/notifications/test-telegram', {
      bot_token: botToken,
      chat_id: chatId,
    });
    return response.data;
  },

  getHistory: async (params?: { limit?: number; offset?: number }): Promise<NotificationListResponse> => {
    const response = await api.get<NotificationListResponse>('/notifications/history', { params });
    return response.data;
  },

  getGlobalConfig: async (): Promise<GlobalNotificationConfig> => {
    const response = await api.get<GlobalNotificationConfig>('/notifications/global-config');
    return response.data;
  },
};

// Variable API
export const variableApi = {
  list: async (params?: {
    scope?: VariableScope;
    inventory_id?: number;
    playbook_id?: number;
  }): Promise<VariableListResponse> => {
    const response = await api.get<VariableListResponse>('/variables', { params });
    return response.data;
  },

  get: async (id: number): Promise<Variable> => {
    const response = await api.get<Variable>(`/variables/${id}`);
    return response.data;
  },

  create: async (data: {
    name: string;
    value: string;
    description?: string;
    variable_type?: string;
    scope?: VariableScope;
    inventory_id?: number;
    playbook_id?: number;
  }): Promise<Variable> => {
    const response = await api.post<Variable>('/variables', data);
    return response.data;
  },

  update: async (id: number, data: {
    name?: string;
    value?: string;
    description?: string;
    variable_type?: string;
  }): Promise<Variable> => {
    const response = await api.put<Variable>(`/variables/${id}`, data);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/variables/${id}`);
  },

  decrypt: async (id: number): Promise<{ value: string }> => {
    const response = await api.get<{ value: string }>(`/variables/${id}/decrypt`);
    return response.data;
  },
};

// Host Facts API (extends inventory)
export const factsApi = {
  getFacts: async (inventoryId: number, hostId: number): Promise<HostFactsResponse> => {
    const response = await api.get<HostFactsResponse>(`/inventories/${inventoryId}/hosts/${hostId}/facts`);
    return response.data;
  },

  refreshFacts: async (inventoryId: number, hostId: number): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>(`/inventories/${inventoryId}/hosts/${hostId}/facts/refresh`);
    return response.data;
  },

  refreshAllFacts: async (inventoryId: number): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>(`/inventories/${inventoryId}/facts/refresh-all`);
    return response.data;
  },

  getFactsStatus: async (inventoryId: number): Promise<HostFactsStatus[]> => {
    const response = await api.get<HostFactsStatus[]>(`/inventories/${inventoryId}/facts/status`);
    return response.data;
  },
};

// Cloudflare Tunnel API
export const cloudflareApi = {
  // Status
  getStatus: async (): Promise<CloudflaredStatus> => {
    const response = await api.get<CloudflaredStatus>('/cloudflare/status');
    return response.data;
  },

  // Tunnels
  listTunnels: async (): Promise<CloudflareTunnelListItem[]> => {
    const response = await api.get<CloudflareTunnelListItem[]>('/cloudflare/tunnels');
    return response.data;
  },

  getTunnel: async (id: number): Promise<CloudflareTunnel> => {
    const response = await api.get<CloudflareTunnel>(`/cloudflare/tunnels/${id}`);
    return response.data;
  },

  createTunnel: async (data: { name: string }): Promise<CloudflareTunnel> => {
    const response = await api.post<CloudflareTunnel>('/cloudflare/tunnels', data);
    return response.data;
  },

  deleteTunnel: async (id: number, force?: boolean): Promise<void> => {
    await api.delete(`/cloudflare/tunnels/${id}`, { params: { force } });
  },

  // Service Control
  startTunnel: async (id: number): Promise<ServiceActionResponse> => {
    const response = await api.post<ServiceActionResponse>(`/cloudflare/tunnels/${id}/start`);
    return response.data;
  },

  stopTunnel: async (id: number): Promise<ServiceActionResponse> => {
    const response = await api.post<ServiceActionResponse>(`/cloudflare/tunnels/${id}/stop`);
    return response.data;
  },

  restartTunnel: async (id: number): Promise<ServiceActionResponse> => {
    const response = await api.post<ServiceActionResponse>(`/cloudflare/tunnels/${id}/restart`);
    return response.data;
  },

  // Ingress Rules
  listIngressRules: async (tunnelId: number): Promise<IngressRule[]> => {
    const response = await api.get<IngressRule[]>(`/cloudflare/tunnels/${tunnelId}/ingress`);
    return response.data;
  },

  createIngressRule: async (tunnelId: number, data: {
    hostname?: string;
    path?: string;
    service: string;
    origin_request?: Record<string, unknown>;
  }): Promise<IngressRule> => {
    const response = await api.post<IngressRule>(`/cloudflare/tunnels/${tunnelId}/ingress`, data);
    return response.data;
  },

  updateIngressRule: async (tunnelId: number, ruleId: number, data: {
    hostname?: string;
    path?: string;
    service?: string;
    origin_request?: Record<string, unknown>;
    priority?: number;
  }): Promise<IngressRule> => {
    const response = await api.put<IngressRule>(`/cloudflare/tunnels/${tunnelId}/ingress/${ruleId}`, data);
    return response.data;
  },

  deleteIngressRule: async (tunnelId: number, ruleId: number): Promise<void> => {
    await api.delete(`/cloudflare/tunnels/${tunnelId}/ingress/${ruleId}`);
  },

  reorderIngressRules: async (tunnelId: number, ruleIds: number[]): Promise<void> => {
    await api.post(`/cloudflare/tunnels/${tunnelId}/ingress/reorder`, ruleIds);
  },

  // Config
  getConfig: async (tunnelId: number): Promise<TunnelConfig> => {
    const response = await api.get<TunnelConfig>(`/cloudflare/tunnels/${tunnelId}/config`);
    return response.data;
  },

  validateConfig: async (tunnelId: number): Promise<ConfigValidationResponse> => {
    const response = await api.post<ConfigValidationResponse>(`/cloudflare/tunnels/${tunnelId}/config/validate`);
    return response.data;
  },

  applyConfig: async (tunnelId: number): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>(`/cloudflare/tunnels/${tunnelId}/config/apply`);
    return response.data;
  },

  // API Config
  getAPIConfig: async (): Promise<CloudflareAPIConfig | null> => {
    const response = await api.get<CloudflareAPIConfig | null>('/cloudflare/api-config');
    return response.data;
  },

  setAPIConfig: async (data: {
    api_token: string;
    account_id: string;
    zone_id?: string;
  }): Promise<CloudflareAPIConfig> => {
    const response = await api.post<CloudflareAPIConfig>('/cloudflare/api-config', data);
    return response.data;
  },

  // Sync
  syncToCloudflare: async (tunnelId: number): Promise<CloudflareSyncResponse> => {
    const response = await api.post<CloudflareSyncResponse>(`/cloudflare/tunnels/${tunnelId}/sync`);
    return response.data;
  },
};

export default api;
