import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Edit,
  Play,
  Square,
  RotateCw,
  Loader2,
  Cloud,
  Check,
  FileCode,
  Upload,
  RefreshCw,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Input,
  Label,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Badge,
} from '@/components/ui';
import { TunnelStatusBadge } from '@/components/TunnelStatusBadge';
import { cloudflareApi } from '@/services/api';
import type { CloudflareTunnel, IngressRule, TunnelConfig } from '@/types';
import { format } from 'date-fns';
import { useAuthStore } from '@/stores';

export function CloudflareTunnelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [tunnel, setTunnel] = useState<CloudflareTunnel | null>(null);
  const [config, setConfig] = useState<TunnelConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ingress');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<IngressRule | null>(null);
  const [formData, setFormData] = useState({
    hostname: '',
    path: '',
    service: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Action states
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState('');

  const isAdmin = user?.role === 'admin';
  const canManage = user?.role === 'admin' || user?.role === 'operator';
  const tunnelId = parseInt(id || '0');

  const fetchData = async () => {
    try {
      const [tunnelData, configData] = await Promise.all([
        cloudflareApi.getTunnel(tunnelId),
        cloudflareApi.getConfig(tunnelId).catch(() => null),
      ]);
      setTunnel(tunnelData);
      setConfig(configData);
    } catch (err) {
      console.error('Failed to fetch tunnel:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tunnelId) {
      fetchData();
    }
  }, [tunnelId]);

  const showSuccess = (message: string) => {
    setSuccessMessage(message);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const handleStart = async () => {
    setActionLoading('start');
    try {
      await cloudflareApi.startTunnel(tunnelId);
      showSuccess('Tunnel started successfully');
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to start tunnel');
    } finally {
      setActionLoading(null);
    }
  };

  const handleStop = async () => {
    setActionLoading('stop');
    try {
      await cloudflareApi.stopTunnel(tunnelId);
      showSuccess('Tunnel stopped successfully');
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to stop tunnel');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRestart = async () => {
    setActionLoading('restart');
    try {
      await cloudflareApi.restartTunnel(tunnelId);
      showSuccess('Tunnel restarted successfully');
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to restart tunnel');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSync = async () => {
    setActionLoading('sync');
    try {
      const result = await cloudflareApi.syncToCloudflare(tunnelId);
      showSuccess(`Synced ${result.synced_rules} rules to Cloudflare`);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to sync to Cloudflare');
    } finally {
      setActionLoading(null);
    }
  };

  const handleApplyConfig = async () => {
    setActionLoading('apply');
    try {
      await cloudflareApi.applyConfig(tunnelId);
      showSuccess('Configuration applied and tunnel restarted');
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to apply configuration');
    } finally {
      setActionLoading(null);
    }
  };

  const resetForm = () => {
    setFormData({ hostname: '', path: '', service: '' });
    setEditingRule(null);
    setError('');
  };

  const handleCreateRule = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleEditRule = (rule: IngressRule) => {
    if (rule.is_catch_all) return;
    setEditingRule(rule);
    setFormData({
      hostname: rule.hostname || '',
      path: rule.path || '',
      service: rule.service,
    });
    setIsModalOpen(true);
  };

  const handleSubmitRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      if (editingRule) {
        await cloudflareApi.updateIngressRule(tunnelId, editingRule.id, {
          hostname: formData.hostname || undefined,
          path: formData.path || undefined,
          service: formData.service,
        });
        showSuccess('Rule updated successfully');
      } else {
        await cloudflareApi.createIngressRule(tunnelId, {
          hostname: formData.hostname || undefined,
          path: formData.path || undefined,
          service: formData.service,
        });
        showSuccess('Rule created successfully');
      }
      setIsModalOpen(false);
      resetForm();
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      setError(error.response?.data?.detail || 'Failed to save rule');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRule = async (ruleId: number) => {
    if (!confirm('Are you sure you want to delete this ingress rule?')) return;

    try {
      await cloudflareApi.deleteIngressRule(tunnelId, ruleId);
      showSuccess('Rule deleted successfully');
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to delete rule');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!tunnel) {
    return (
      <div className="text-center py-12">
        <Cloud className="mx-auto h-12 w-12 text-muted-foreground" />
        <h3 className="mt-2 text-sm font-medium">Tunnel not found</h3>
        <Button onClick={() => navigate('/tunnels')} className="mt-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Tunnels
        </Button>
      </div>
    );
  }

  const sortedRules = [...tunnel.ingress_rules].sort(
    (a, b) => (a.is_catch_all ? 1 : 0) - (b.is_catch_all ? 1 : 0) || a.priority - b.priority
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/tunnels')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{tunnel.name}</h1>
              <TunnelStatusBadge status={tunnel.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              <code className="bg-muted px-1.5 py-0.5 rounded">{tunnel.tunnel_id}</code>
            </p>
          </div>
        </div>

        {canManage && (
          <div className="flex items-center gap-2 flex-wrap">
            {tunnel.status === 'stopped' || tunnel.status === 'unknown' ? (
              <Button
                onClick={handleStart}
                disabled={actionLoading !== null}
                variant="outline"
                size="sm"
              >
                {actionLoading === 'start' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                Start
              </Button>
            ) : (
              <Button
                onClick={handleStop}
                disabled={actionLoading !== null}
                variant="outline"
                size="sm"
              >
                {actionLoading === 'stop' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Square className="h-4 w-4 mr-2" />
                )}
                Stop
              </Button>
            )}
            <Button
              onClick={handleRestart}
              disabled={actionLoading !== null}
              variant="outline"
              size="sm"
            >
              {actionLoading === 'restart' ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RotateCw className="h-4 w-4 mr-2" />
              )}
              Restart
            </Button>
            {isAdmin && (
              <Button
                onClick={handleSync}
                disabled={actionLoading !== null}
                variant="outline"
                size="sm"
              >
                {actionLoading === 'sync' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4 mr-2" />
                )}
                Sync to Cloudflare
              </Button>
            )}
          </div>
        )}
      </div>

      {successMessage && (
        <div className="bg-green-100 text-green-800 text-sm p-3 rounded-lg flex items-center gap-2">
          <Check className="h-4 w-4" />
          {successMessage}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="border-b">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('ingress')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'ingress'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Ingress Rules
          </button>
          <button
            onClick={() => setActiveTab('config')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'config'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            Configuration
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'ingress' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Ingress Rules</CardTitle>
                <CardDescription>
                  Route traffic from hostnames to local services
                </CardDescription>
              </div>
              {canManage && (
                <Button onClick={handleCreateRule} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Rule
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {sortedRules.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No ingress rules configured</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Hostname</TableHead>
                      <TableHead>Path</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Type</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedRules.map((rule) => (
                      <TableRow key={rule.id}>
                        <TableCell>
                          {rule.is_catch_all ? (
                            <span className="text-muted-foreground italic">catch-all</span>
                          ) : (
                            <code className="text-sm">{rule.hostname || '*'}</code>
                          )}
                        </TableCell>
                        <TableCell>
                          {rule.path ? (
                            <code className="text-sm">{rule.path}</code>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <code className="text-sm bg-muted px-2 py-1 rounded">
                            {rule.service}
                          </code>
                        </TableCell>
                        <TableCell>
                          {rule.is_catch_all ? (
                            <Badge variant="outline">Catch-all</Badge>
                          ) : (
                            <Badge variant="secondary">Route</Badge>
                          )}
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            {!rule.is_catch_all && (
                              <div className="flex items-center space-x-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEditRule(rule)}
                                  title="Edit"
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteRule(rule.id)}
                                  title="Delete"
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {canManage && (
            <div className="flex justify-end">
              <Button
                onClick={handleApplyConfig}
                disabled={actionLoading !== null}
              >
                {actionLoading === 'apply' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Apply Changes & Restart
              </Button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'config' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileCode className="h-5 w-5" />
                config.yml
              </CardTitle>
              <CardDescription>
                {tunnel.config_file}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {config ? (
                <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-sm font-mono">
                  {config.raw_yaml}
                </pre>
              ) : (
                <p className="text-muted-foreground">Configuration file not found</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tunnel Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Tunnel ID</p>
                  <code className="text-sm">{tunnel.tunnel_id}</code>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Created</p>
                  <p className="text-sm">
                    {format(new Date(tunnel.created_at), 'MMM d, yyyy HH:mm')}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Credentials File</p>
                  <code className="text-xs">{tunnel.credentials_file}</code>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Config File</p>
                  <code className="text-xs">{tunnel.config_file}</code>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create/Edit Rule Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          setIsModalOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? 'Edit Ingress Rule' : 'Add Ingress Rule'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitRule} className="space-y-4">
            {error && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="hostname">Hostname</Label>
              <Input
                id="hostname"
                value={formData.hostname}
                onChange={(e) => setFormData({ ...formData, hostname: e.target.value })}
                placeholder="e.g., app.example.com"
              />
              <p className="text-xs text-muted-foreground">
                Public hostname that will route to the service
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="path">Path (optional)</Label>
              <Input
                id="path"
                value={formData.path}
                onChange={(e) => setFormData({ ...formData, path: e.target.value })}
                placeholder="e.g., /api/*"
              />
              <p className="text-xs text-muted-foreground">
                Optional path pattern to match
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="service">Service</Label>
              <Input
                id="service"
                value={formData.service}
                onChange={(e) => setFormData({ ...formData, service: e.target.value })}
                placeholder="e.g., http://localhost:8080"
                required
              />
              <p className="text-xs text-muted-foreground">
                Local service URL (http://, https://, tcp://, ssh://)
              </p>
            </div>

            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingRule ? 'Save Changes' : 'Add Rule'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
