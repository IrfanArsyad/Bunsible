import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Edit, Server, Folder, Loader2 } from 'lucide-react';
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
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui';
import { inventoryApi } from '@/services/api';
import type { Inventory, Host, HostGroup } from '@/types';

export function InventoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [inventory, setInventory] = useState<Inventory | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'hosts' | 'groups'>('hosts');

  // Host modal state
  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [hostForm, setHostForm] = useState({
    hostname: '',
    ip_address: '',
    port: 22,
    ansible_user: '',
    description: '',
  });
  const [editingHost, setEditingHost] = useState<Host | null>(null);

  // Group modal state
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groupForm, setGroupForm] = useState({
    name: '',
    description: '',
  });
  const [editingGroup, setEditingGroup] = useState<HostGroup | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchInventory = async () => {
    if (!id) return;
    try {
      const data = await inventoryApi.get(parseInt(id));
      setInventory(data);
    } catch (error) {
      console.error('Failed to fetch inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [id]);

  // Host handlers
  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inventory) return;
    setIsSubmitting(true);
    try {
      if (editingHost) {
        await inventoryApi.updateHost(inventory.id, editingHost.id, hostForm);
      } else {
        await inventoryApi.createHost(inventory.id, hostForm);
      }
      setIsHostModalOpen(false);
      setHostForm({ hostname: '', ip_address: '', port: 22, ansible_user: '', description: '' });
      setEditingHost(null);
      fetchInventory();
    } catch (error) {
      console.error('Failed to save host:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditHost = (host: Host) => {
    setEditingHost(host);
    setHostForm({
      hostname: host.hostname,
      ip_address: host.ip_address || '',
      port: host.port,
      ansible_user: host.ansible_user || '',
      description: host.description || '',
    });
    setIsHostModalOpen(true);
  };

  const handleDeleteHost = async (hostId: number) => {
    if (!inventory || !confirm('Are you sure you want to delete this host?')) return;
    try {
      await inventoryApi.deleteHost(inventory.id, hostId);
      fetchInventory();
    } catch (error) {
      console.error('Failed to delete host:', error);
    }
  };

  // Group handlers
  const handleGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inventory) return;
    setIsSubmitting(true);
    try {
      if (editingGroup) {
        await inventoryApi.updateGroup(inventory.id, editingGroup.id, groupForm);
      } else {
        await inventoryApi.createGroup(inventory.id, groupForm);
      }
      setIsGroupModalOpen(false);
      setGroupForm({ name: '', description: '' });
      setEditingGroup(null);
      fetchInventory();
    } catch (error) {
      console.error('Failed to save group:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditGroup = (group: HostGroup) => {
    setEditingGroup(group);
    setGroupForm({
      name: group.name,
      description: group.description || '',
    });
    setIsGroupModalOpen(true);
  };

  const handleDeleteGroup = async (groupId: number) => {
    if (!inventory || !confirm('Are you sure you want to delete this group?')) return;
    try {
      await inventoryApi.deleteGroup(inventory.id, groupId);
      fetchInventory();
    } catch (error) {
      console.error('Failed to delete group:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!inventory) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Inventory not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/inventories')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{inventory.name}</h1>
          {inventory.description && (
            <p className="text-muted-foreground">{inventory.description}</p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('hosts')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'hosts'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            <Server className="inline h-4 w-4 mr-2" />
            Hosts ({inventory.hosts.length})
          </button>
          <button
            onClick={() => setActiveTab('groups')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'groups'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            <Folder className="inline h-4 w-4 mr-2" />
            Groups ({inventory.groups.length})
          </button>
        </nav>
      </div>

      {/* Hosts Tab */}
      {activeTab === 'hosts' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Hosts</CardTitle>
            <Button
              onClick={() => {
                setEditingHost(null);
                setHostForm({ hostname: '', ip_address: '', port: 22, ansible_user: '', description: '' });
                setIsHostModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Host
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {inventory.hosts.length === 0 ? (
              <div className="text-center py-12">
                <Server className="mx-auto h-12 w-12 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">No hosts in this inventory</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hostname</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Port</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Groups</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventory.hosts.map((host) => (
                    <TableRow key={host.id}>
                      <TableCell className="font-medium">{host.hostname}</TableCell>
                      <TableCell>{host.ip_address || '-'}</TableCell>
                      <TableCell>{host.port}</TableCell>
                      <TableCell>{host.ansible_user || '-'}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {host.groups.map((group) => (
                            <Badge key={group.id} variant="secondary">
                              {group.name}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEditHost(host)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteHost(host.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Groups Tab */}
      {activeTab === 'groups' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Groups</CardTitle>
            <Button
              onClick={() => {
                setEditingGroup(null);
                setGroupForm({ name: '', description: '' });
                setIsGroupModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Group
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {inventory.groups.length === 0 ? (
              <div className="text-center py-12">
                <Folder className="mx-auto h-12 w-12 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">No groups in this inventory</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventory.groups.map((group) => (
                    <TableRow key={group.id}>
                      <TableCell className="font-medium">{group.name}</TableCell>
                      <TableCell>{group.description || '-'}</TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEditGroup(group)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteGroup(group.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Host Modal */}
      <Dialog open={isHostModalOpen} onOpenChange={setIsHostModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingHost ? 'Edit Host' : 'Add Host'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleHostSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="hostname">Hostname</Label>
              <Input
                id="hostname"
                value={hostForm.hostname}
                onChange={(e) => setHostForm({ ...hostForm, hostname: e.target.value })}
                required
                placeholder="Enter hostname"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ip_address">IP Address</Label>
              <Input
                id="ip_address"
                value={hostForm.ip_address}
                onChange={(e) => setHostForm({ ...hostForm, ip_address: e.target.value })}
                placeholder="Enter IP address"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="port">Port</Label>
              <Input
                id="port"
                type="number"
                value={hostForm.port}
                onChange={(e) => setHostForm({ ...hostForm, port: parseInt(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ansible_user">Ansible User</Label>
              <Input
                id="ansible_user"
                value={hostForm.ansible_user}
                onChange={(e) => setHostForm({ ...hostForm, ansible_user: e.target.value })}
                placeholder="Enter ansible user"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="host_description">Description</Label>
              <Input
                id="host_description"
                value={hostForm.description}
                onChange={(e) => setHostForm({ ...hostForm, description: e.target.value })}
                placeholder="Enter description"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsHostModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingHost ? 'Update' : 'Add'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Group Modal */}
      <Dialog open={isGroupModalOpen} onOpenChange={setIsGroupModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingGroup ? 'Edit Group' : 'Add Group'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleGroupSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="group_name">Name</Label>
              <Input
                id="group_name"
                value={groupForm.name}
                onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                required
                placeholder="Enter group name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="group_description">Description</Label>
              <Input
                id="group_description"
                value={groupForm.description}
                onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
                placeholder="Enter description"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsGroupModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingGroup ? 'Update' : 'Add'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
