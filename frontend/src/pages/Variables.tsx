import { useEffect, useState } from 'react';
import {
  Lock,
  Key,
  FileKey,
  Plus,
  Trash2,
  Edit,
  Eye,
  EyeOff,
  Loader2,
  Globe,
  Server,
  FileCode,
  Copy,
  Check,
} from 'lucide-react';
import {
  Card,
  CardContent,
  Button,
  Input,
  Label,
  Badge,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { variableApi, inventoryApi, playbookApi } from '@/services/api';
import type { Variable, VariableScope, VariableType, InventoryListItem, PlaybookListItem } from '@/types';
import { format } from 'date-fns';
import { useAuthStore } from '@/stores';

export function VariablesPage() {
  const { user } = useAuthStore();
  const [variables, setVariables] = useState<Variable[]>([]);
  const [inventories, setInventories] = useState<InventoryListItem[]>([]);
  const [playbooks, setPlaybooks] = useState<PlaybookListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeScope, setActiveScope] = useState<VariableScope | 'all'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVariable, setEditingVariable] = useState<Variable | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    value: '',
    description: '',
    variable_type: 'plain' as VariableType,
    scope: 'global' as VariableScope,
    inventory_id: undefined as number | undefined,
    playbook_id: undefined as number | undefined,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [revealedIds, setRevealedIds] = useState<Set<number>>(new Set());
  const [decryptedValues, setDecryptedValues] = useState<Record<number, string>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const canEdit = user?.role === 'admin' || user?.role === 'operator';
  const canDecrypt = user?.role === 'admin';

  const fetchData = async () => {
    try {
      const [varsResponse, invsResponse, pbsResponse] = await Promise.all([
        variableApi.list(activeScope !== 'all' ? { scope: activeScope } : undefined),
        inventoryApi.list(),
        playbookApi.list(),
      ]);
      setVariables(varsResponse?.variables || []);
      setInventories(invsResponse || []);
      setPlaybooks(pbsResponse || []);
    } catch (err) {
      console.error('Failed to fetch data:', err);
      setVariables([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeScope]);

  const resetForm = () => {
    setFormData({
      name: '',
      value: '',
      description: '',
      variable_type: 'plain',
      scope: 'global',
      inventory_id: undefined,
      playbook_id: undefined,
    });
    setEditingVariable(null);
    setError('');
  };

  const handleCreate = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleEdit = (variable: Variable) => {
    setEditingVariable(variable);
    setFormData({
      name: variable.name,
      value: '', // Don't show encrypted value
      description: variable.description || '',
      variable_type: variable.variable_type,
      scope: variable.scope,
      inventory_id: variable.inventory_id,
      playbook_id: variable.playbook_id,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      if (editingVariable) {
        await variableApi.update(editingVariable.id, {
          name: formData.name,
          value: formData.value || undefined,
          description: formData.description || undefined,
          variable_type: formData.variable_type,
        });
      } else {
        await variableApi.create({
          name: formData.name,
          value: formData.value,
          description: formData.description || undefined,
          variable_type: formData.variable_type,
          scope: formData.scope,
          inventory_id: formData.scope === 'inventory' ? formData.inventory_id : undefined,
          playbook_id: formData.scope === 'playbook' ? formData.playbook_id : undefined,
        });
      }
      setIsModalOpen(false);
      resetForm();
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      setError(error.response?.data?.detail || 'Failed to save variable');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this variable?')) return;
    try {
      await variableApi.delete(id);
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to delete variable');
    }
  };

  const handleReveal = async (variable: Variable) => {
    if (revealedIds.has(variable.id)) {
      setRevealedIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(variable.id);
        return newSet;
      });
      return;
    }

    if (!variable.is_encrypted) {
      setDecryptedValues((prev) => ({ ...prev, [variable.id]: variable.value }));
      setRevealedIds((prev) => new Set(prev).add(variable.id));
      return;
    }

    try {
      const { value } = await variableApi.decrypt(variable.id);
      setDecryptedValues((prev) => ({ ...prev, [variable.id]: value }));
      setRevealedIds((prev) => new Set(prev).add(variable.id));
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Failed to decrypt variable');
    }
  };

  const handleCopy = async (variable: Variable) => {
    let valueToCopy = variable.value;
    if (variable.is_encrypted && decryptedValues[variable.id]) {
      valueToCopy = decryptedValues[variable.id];
    } else if (variable.is_encrypted) {
      try {
        const { value } = await variableApi.decrypt(variable.id);
        valueToCopy = value;
      } catch {
        alert('Failed to decrypt variable for copying');
        return;
      }
    }

    await navigator.clipboard.writeText(valueToCopy);
    setCopiedId(variable.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getTypeIcon = (type: VariableType) => {
    switch (type) {
      case 'secret':
        return <Lock className="h-4 w-4" />;
      case 'ssh_key':
        return <FileKey className="h-4 w-4" />;
      default:
        return <Key className="h-4 w-4" />;
    }
  };

  const getTypeBadgeClass = (type: VariableType) => {
    switch (type) {
      case 'secret':
        return 'bg-red-100 text-red-800 hover:bg-red-100';
      case 'ssh_key':
        return 'bg-purple-100 text-purple-800 hover:bg-purple-100';
      default:
        return 'bg-gray-100 text-gray-800 hover:bg-gray-100';
    }
  };

  const getScopeIcon = (scope: VariableScope) => {
    switch (scope) {
      case 'global':
        return <Globe className="h-4 w-4" />;
      case 'inventory':
        return <Server className="h-4 w-4" />;
      case 'playbook':
        return <FileCode className="h-4 w-4" />;
    }
  };

  const getScopeBadgeClass = (scope: VariableScope) => {
    switch (scope) {
      case 'global':
        return 'bg-blue-100 text-blue-800 hover:bg-blue-100';
      case 'inventory':
        return 'bg-green-100 text-green-800 hover:bg-green-100';
      case 'playbook':
        return 'bg-orange-100 text-orange-800 hover:bg-orange-100';
    }
  };

  const getScopeLabel = (variable: Variable) => {
    if (variable.scope === 'inventory' && variable.inventory_name) {
      return variable.inventory_name;
    }
    if (variable.scope === 'playbook' && variable.playbook_name) {
      return variable.playbook_name;
    }
    return variable.scope.charAt(0).toUpperCase() + variable.scope.slice(1);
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
      <Lock className="mx-auto h-12 w-12 text-muted-foreground" />
      <h3 className="mt-2 text-sm font-medium">No variables</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Store your secrets, API keys, and configuration variables securely.
      </p>
      {canEdit && (
        <Button onClick={handleCreate} className="mt-4">
          <Plus className="h-4 w-4 mr-2" />
          Add Variable
        </Button>
      )}
    </div>
  );

  const VariableCard = ({ variable }: { variable: Variable }) => {
    const isRevealed = revealedIds.has(variable.id);
    const displayValue = isRevealed ? decryptedValues[variable.id] : variable.value;

    return (
      <div className="p-4 border-b last:border-b-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <p className="font-mono font-medium">{variable.name}</p>
              <Badge className={getTypeBadgeClass(variable.variable_type)}>
                {getTypeIcon(variable.variable_type)}
                <span className="ml-1 capitalize">{variable.variable_type}</span>
              </Badge>
              <Badge className={getScopeBadgeClass(variable.scope)}>
                {getScopeIcon(variable.scope)}
                <span className="ml-1">{getScopeLabel(variable)}</span>
              </Badge>
            </div>
            {variable.description && (
              <p className="text-sm text-muted-foreground mb-2">{variable.description}</p>
            )}
            <div className="flex items-center gap-2 mt-2">
              <code className="text-xs bg-muted px-2 py-1 rounded font-mono truncate max-w-[200px]">
                {displayValue}
              </code>
              {canDecrypt && variable.is_encrypted && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => handleReveal(variable)}
                >
                  {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </Button>
              )}
              {canDecrypt && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => handleCopy(variable)}
                >
                  {copiedId === variable.id ? (
                    <Check className="h-3 w-3 text-green-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Created {format(new Date(variable.created_at), 'MMM d, yyyy')}
            </p>
          </div>
          {canEdit && (
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(variable)}>
                <Edit className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(variable.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h1 className="text-2xl font-bold">Variables</h1>
        <div className="flex items-center gap-2">
          <p className="text-muted-foreground text-sm">
            {(variables || []).length} variable{(variables || []).length !== 1 ? 's' : ''}
          </p>
          {canEdit && (
            <Button onClick={handleCreate} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Variable
            </Button>
          )}
        </div>
      </div>

      <div className="border-b">
        <nav className="-mb-px flex space-x-8">
          {(['all', 'global', 'inventory', 'playbook'] as const).map((scope) => (
            <button
              key={scope}
              onClick={() => setActiveScope(scope)}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeScope === scope
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
              }`}
            >
              {scope === 'all' && <Globe className="inline h-4 w-4 mr-2" />}
              {scope === 'global' && <Globe className="inline h-4 w-4 mr-2" />}
              {scope === 'inventory' && <Server className="inline h-4 w-4 mr-2" />}
              {scope === 'playbook' && <FileCode className="inline h-4 w-4 mr-2" />}
              {scope.charAt(0).toUpperCase() + scope.slice(1)}
            </button>
          ))}
        </nav>
      </div>

      <Card>
        <CardContent className="p-0">
          {(variables || []).length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {/* Mobile: Card Layout */}
              <div className="md:hidden divide-y">
                {(variables || []).map((variable) => (
                  <VariableCard key={variable.id} variable={variable} />
                ))}
              </div>

              {/* Desktop: Table Layout */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Value</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Created</TableHead>
                      {canEdit && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(variables || []).map((variable) => {
                      const isRevealed = revealedIds.has(variable.id);
                      const displayValue = isRevealed ? decryptedValues[variable.id] : variable.value;

                      return (
                        <TableRow key={variable.id}>
                          <TableCell>
                            <div>
                              <p className="font-mono font-medium">{variable.name}</p>
                              {variable.description && (
                                <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                                  {variable.description}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <code className="text-xs bg-muted px-2 py-1 rounded font-mono truncate max-w-[200px]">
                                {displayValue}
                              </code>
                              {canDecrypt && variable.is_encrypted && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => handleReveal(variable)}
                                >
                                  {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                </Button>
                              )}
                              {canDecrypt && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => handleCopy(variable)}
                                >
                                  {copiedId === variable.id ? (
                                    <Check className="h-3 w-3 text-green-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={getTypeBadgeClass(variable.variable_type)}>
                              {getTypeIcon(variable.variable_type)}
                              <span className="ml-1 capitalize">{variable.variable_type}</span>
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge className={getScopeBadgeClass(variable.scope)}>
                              {getScopeIcon(variable.scope)}
                              <span className="ml-1">{getScopeLabel(variable)}</span>
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {format(new Date(variable.created_at), 'MMM d, yyyy')}
                          </TableCell>
                          {canEdit && (
                            <TableCell>
                              <div className="flex items-center space-x-1">
                                <Button variant="ghost" size="icon" onClick={() => handleEdit(variable)} title="Edit">
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDelete(variable.id)}
                                  title="Delete"
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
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

      {/* Create/Edit Modal */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          setIsModalOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingVariable ? `Edit Variable: ${editingVariable.name}` : 'Create Variable'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-lg">{error}</div>}

            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., DB_PASSWORD"
                required
              />
              <p className="text-xs text-muted-foreground">Use UPPER_SNAKE_CASE for consistency</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="value">{editingVariable ? 'New Value (leave empty to keep current)' : 'Value'}</Label>
              {formData.variable_type === 'ssh_key' ? (
                <textarea
                  id="value"
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  placeholder="Paste your SSH private key..."
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-mono text-xs h-32 resize-none"
                  required={!editingVariable}
                />
              ) : (
                <Input
                  id="value"
                  type={formData.variable_type === 'secret' ? 'password' : 'text'}
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  required={!editingVariable}
                />
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description"
              />
            </div>

            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={formData.variable_type}
                onValueChange={(value: VariableType) => setFormData({ ...formData, variable_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="plain">Plain - Not encrypted</SelectItem>
                  <SelectItem value="secret">Secret - Encrypted at rest</SelectItem>
                  <SelectItem value="ssh_key">SSH Key - For ansible_ssh_private_key</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {!editingVariable && (
              <>
                <div className="space-y-2">
                  <Label>Scope</Label>
                  <Select
                    value={formData.scope}
                    onValueChange={(value: VariableScope) =>
                      setFormData({
                        ...formData,
                        scope: value,
                        inventory_id: undefined,
                        playbook_id: undefined,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="global">Global - Available everywhere</SelectItem>
                      <SelectItem value="inventory">Inventory - Specific to an inventory</SelectItem>
                      <SelectItem value="playbook">Playbook - Specific to a playbook</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.scope === 'inventory' && (
                  <div className="space-y-2">
                    <Label>Inventory</Label>
                    <Select
                      value={formData.inventory_id?.toString() || ''}
                      onValueChange={(value) => setFormData({ ...formData, inventory_id: parseInt(value) })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select inventory" />
                      </SelectTrigger>
                      <SelectContent>
                        {inventories.map((inv) => (
                          <SelectItem key={inv.id} value={inv.id.toString()}>
                            {inv.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {formData.scope === 'playbook' && (
                  <div className="space-y-2">
                    <Label>Playbook</Label>
                    <Select
                      value={formData.playbook_id?.toString() || ''}
                      onValueChange={(value) => setFormData({ ...formData, playbook_id: parseInt(value) })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select playbook" />
                      </SelectTrigger>
                      <SelectContent>
                        {playbooks.map((pb) => (
                          <SelectItem key={pb.id} value={pb.id.toString()}>
                            {pb.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </>
            )}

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
                {editingVariable ? 'Save Changes' : 'Create Variable'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
