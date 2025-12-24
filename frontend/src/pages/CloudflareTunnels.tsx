import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Cloud,
  Plus,
  Trash2,
  Play,
  Square,
  RotateCw,
  Loader2,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
} from '@/components/ui';
import { TunnelStatusBadge } from '@/components/TunnelStatusBadge';
import { cloudflareApi } from '@/services/api';
import type { CloudflareTunnelListItem, CloudflaredStatus } from '@/types';
import { format } from 'date-fns';
import { useAuthStore } from '@/stores';

export function CloudflareTunnelsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [tunnels, setTunnels] = useState<CloudflareTunnelListItem[]>([]);
  const [cloudflaredStatus, setCloudflaredStatus] = useState<CloudflaredStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<Record<number, string>>({});

  const isAdmin = user?.role === 'admin';
  const canManage = user?.role === 'admin' || user?.role === 'operator';

  const fetchData = async () => {
    try {
      const [tunnelsData, statusData] = await Promise.all([
        cloudflareApi.listTunnels(),
        cloudflareApi.getStatus(),
      ]);
      setTunnels(tunnelsData);
      setCloudflaredStatus(statusData);
    } catch (err) {
      console.error('Failed to fetch tunnels:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      await cloudflareApi.createTunnel({ name: formData.name });
      setIsModalOpen(false);
      setFormData({ name: '' });
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      setError(error.response?.data?.detail || 'Failed to create tunnel');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to delete tunnel "${name}"? This action cannot be undone.`)) {
      return;
    }

    setActionLoading((prev) => ({ ...prev, [id]: 'delete' }));
    try {
      await cloudflareApi.deleteTunnel(id, true);
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to delete tunnel');
    } finally {
      setActionLoading((prev) => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
    }
  };

  const handleStart = async (id: number) => {
    setActionLoading((prev) => ({ ...prev, [id]: 'start' }));
    try {
      await cloudflareApi.startTunnel(id);
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to start tunnel');
    } finally {
      setActionLoading((prev) => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
    }
  };

  const handleStop = async (id: number) => {
    setActionLoading((prev) => ({ ...prev, [id]: 'stop' }));
    try {
      await cloudflareApi.stopTunnel(id);
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to stop tunnel');
    } finally {
      setActionLoading((prev) => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
    }
  };

  const handleRestart = async (id: number) => {
    setActionLoading((prev) => ({ ...prev, [id]: 'restart' }));
    try {
      await cloudflareApi.restartTunnel(id);
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to restart tunnel');
    } finally {
      setActionLoading((prev) => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const EmptyState = () => (
    <div className="text-center py-12">
      <Cloud className="mx-auto h-12 w-12 text-muted-foreground" />
      <h3 className="mt-2 text-sm font-medium">No tunnels</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Create a Cloudflare Tunnel to expose your local services to the internet.
      </p>
      {isAdmin && cloudflaredStatus?.installed && (
        <Button onClick={() => setIsModalOpen(true)} className="mt-4">
          <Plus className="h-4 w-4 mr-2" />
          Create Tunnel
        </Button>
      )}
    </div>
  );

  const TunnelCard = ({ tunnel }: { tunnel: CloudflareTunnelListItem }) => {
    const isLoading = !!actionLoading[tunnel.id];
    const loadingAction = actionLoading[tunnel.id];

    return (
      <div className="p-4 border-b last:border-b-0">
        <div className="flex items-start justify-between gap-3">
          <div
            className="flex-1 min-w-0 cursor-pointer"
            onClick={() => navigate(`/tunnels/${tunnel.id}`)}
          >
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <p className="font-medium">{tunnel.name}</p>
              <TunnelStatusBadge status={tunnel.status} />
            </div>
            <p className="text-xs text-muted-foreground mb-1">
              ID: <code className="bg-muted px-1 rounded">{tunnel.tunnel_id}</code>
            </p>
            <p className="text-xs text-muted-foreground">
              {tunnel.ingress_count} ingress rule{tunnel.ingress_count !== 1 ? 's' : ''} |
              Created {format(new Date(tunnel.created_at), 'MMM d, yyyy')}
            </p>
          </div>
          {canManage && (
            <div className="flex items-center gap-1">
              {tunnel.status === 'stopped' || tunnel.status === 'unknown' ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => handleStart(tunnel.id)}
                  disabled={isLoading}
                  title="Start"
                >
                  {loadingAction === 'start' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4 text-green-600" />
                  )}
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => handleStop(tunnel.id)}
                  disabled={isLoading}
                  title="Stop"
                >
                  {loadingAction === 'stop' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Square className="h-4 w-4 text-orange-600" />
                  )}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleRestart(tunnel.id)}
                disabled={isLoading}
                title="Restart"
              >
                {loadingAction === 'restart' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCw className="h-4 w-4" />
                )}
              </Button>
              {isAdmin && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => handleDelete(tunnel.id, tunnel.name)}
                  disabled={isLoading}
                  title="Delete"
                >
                  {loadingAction === 'delete' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4 text-destructive" />
                  )}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Cloudflare Tunnels</h1>
          <p className="text-sm text-muted-foreground">
            Manage your Cloudflare Tunnel ingress rules
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && cloudflaredStatus?.installed && (
            <Button onClick={() => setIsModalOpen(true)} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Create Tunnel
            </Button>
          )}
        </div>
      </div>

      {!cloudflaredStatus?.installed && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            cloudflared is not installed on this server. Please install it first to manage tunnels.
            <a
              href="https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-1 underline inline-flex items-center gap-1"
            >
              Download cloudflared <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {cloudflaredStatus?.installed && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Cloudflared Status</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{cloudflaredStatus.version}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {tunnels.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {/* Mobile: Card Layout */}
              <div className="md:hidden divide-y">
                {tunnels.map((tunnel) => (
                  <TunnelCard key={tunnel.id} tunnel={tunnel} />
                ))}
              </div>

              {/* Desktop: Table Layout */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Tunnel ID</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Ingress Rules</TableHead>
                      <TableHead>Created</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tunnels.map((tunnel) => {
                      const isLoading = !!actionLoading[tunnel.id];
                      const loadingAction = actionLoading[tunnel.id];

                      return (
                        <TableRow
                          key={tunnel.id}
                          className="cursor-pointer"
                          onClick={() => navigate(`/tunnels/${tunnel.id}`)}
                        >
                          <TableCell className="font-medium">{tunnel.name}</TableCell>
                          <TableCell>
                            <code className="text-xs bg-muted px-2 py-1 rounded">
                              {tunnel.tunnel_id.substring(0, 8)}...
                            </code>
                          </TableCell>
                          <TableCell>
                            <TunnelStatusBadge status={tunnel.status} />
                          </TableCell>
                          <TableCell>{tunnel.ingress_count}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {format(new Date(tunnel.created_at), 'MMM d, yyyy')}
                          </TableCell>
                          {canManage && (
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center space-x-1">
                                {tunnel.status === 'stopped' || tunnel.status === 'unknown' ? (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleStart(tunnel.id)}
                                    disabled={isLoading}
                                    title="Start"
                                  >
                                    {loadingAction === 'start' ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Play className="h-4 w-4 text-green-600" />
                                    )}
                                  </Button>
                                ) : (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleStop(tunnel.id)}
                                    disabled={isLoading}
                                    title="Stop"
                                  >
                                    {loadingAction === 'stop' ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Square className="h-4 w-4 text-orange-600" />
                                    )}
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleRestart(tunnel.id)}
                                  disabled={isLoading}
                                  title="Restart"
                                >
                                  {loadingAction === 'restart' ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <RotateCw className="h-4 w-4" />
                                  )}
                                </Button>
                                {isAdmin && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDelete(tunnel.id, tunnel.name)}
                                    disabled={isLoading}
                                    title="Delete"
                                  >
                                    {loadingAction === 'delete' ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    )}
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Tunnel Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Tunnel</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            {error && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="name">Tunnel Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ name: e.target.value })}
                placeholder="e.g., my-tunnel"
                pattern="^[a-zA-Z][a-zA-Z0-9_-]*$"
                required
              />
              <p className="text-xs text-muted-foreground">
                Must start with a letter. Only letters, numbers, hyphens, and underscores allowed.
              </p>
            </div>

            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsModalOpen(false);
                  setFormData({ name: '' });
                  setError('');
                }}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Tunnel
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
