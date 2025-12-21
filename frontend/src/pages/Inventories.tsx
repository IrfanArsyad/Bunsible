import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Server, Trash2, Edit, Download, Loader2, Users, Layers } from 'lucide-react';
import {
  Card,
  CardContent,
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
import { inventoryApi } from '@/services/api';
import type { InventoryListItem } from '@/types';
import { format, formatDistanceToNow } from 'date-fns';

export function InventoriesPage() {
  const [inventories, setInventories] = useState<InventoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchInventories = async () => {
    try {
      const data = await inventoryApi.list();
      setInventories(data);
    } catch (error) {
      console.error('Failed to fetch inventories:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventories();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await inventoryApi.create(formData);
      setIsModalOpen(false);
      setFormData({ name: '', description: '' });
      fetchInventories();
    } catch (error) {
      console.error('Failed to create inventory:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this inventory?')) return;
    try {
      await inventoryApi.delete(id);
      fetchInventories();
    } catch (error) {
      console.error('Failed to delete inventory:', error);
    }
  };

  const handleExport = async (id: number, _name: string) => {
    try {
      const { content, filename } = await inventoryApi.export(id);
      const blob = new Blob([content], { type: 'text/yaml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export inventory:', error);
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
      <Server className="mx-auto h-12 w-12 text-muted-foreground" />
      <h3 className="mt-2 text-sm font-medium">No inventories</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Get started by creating a new inventory.
      </p>
      <div className="mt-6">
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Inventory
        </Button>
      </div>
    </div>
  );

  // Mobile Card Component
  const InventoryCard = ({ inventory }: { inventory: InventoryListItem }) => (
    <Link to={`/inventories/${inventory.id}`} className="block">
      <div className="p-4 border-b last:border-b-0 hover:bg-muted/50 active:bg-muted transition-colors">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="font-medium text-primary truncate">{inventory.name}</p>
            {inventory.description && (
              <p className="text-sm text-muted-foreground truncate mt-0.5">
                {inventory.description}
              </p>
            )}
            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Users className="h-3 w-3" />
                {inventory.host_count} hosts
              </span>
              <span className="flex items-center gap-1">
                <Layers className="h-3 w-3" />
                {inventory.group_count} groups
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Created {formatDistanceToNow(new Date(inventory.created_at), { addSuffix: true })}
            </p>
          </div>
          <div className="flex items-center gap-1" onClick={(e) => e.preventDefault()}>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => handleExport(inventory.id, inventory.name)}
            >
              <Download className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => handleDelete(inventory.id)}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>
      </div>
    </Link>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold">Inventories</h1>
        <Button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4 mr-2" />
          New Inventory
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {inventories.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {/* Mobile: Card Layout */}
              <div className="md:hidden divide-y">
                {inventories.map((inventory) => (
                  <InventoryCard key={inventory.id} inventory={inventory} />
                ))}
              </div>

              {/* Desktop: Table Layout */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Hosts</TableHead>
                      <TableHead>Groups</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inventories.map((inventory) => (
                      <TableRow key={inventory.id}>
                        <TableCell>
                          <Link
                            to={`/inventories/${inventory.id}`}
                            className="text-primary hover:underline font-medium"
                          >
                            {inventory.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {inventory.description || '-'}
                        </TableCell>
                        <TableCell>{inventory.host_count}</TableCell>
                        <TableCell>{inventory.group_count}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(inventory.created_at), 'MMM d, yyyy')}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-1">
                            <Link to={`/inventories/${inventory.id}`}>
                              <Button variant="ghost" size="icon" title="Edit">
                                <Edit className="h-4 w-4" />
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleExport(inventory.id, inventory.name)}
                              title="Export"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(inventory.id)}
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Inventory</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="Enter inventory name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter description (optional)"
              />
            </div>
            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
