import { useEffect, useState } from 'react';
import { Plus, Clock, Trash2, Edit, Play, Pause, Loader2, Calendar, Hash } from 'lucide-react';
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
import { scheduleApi, playbookApi, inventoryApi } from '@/services/api';
import type { Schedule, PlaybookListItem, InventoryListItem } from '@/types';
import { format, formatDistanceToNow } from 'date-fns';

export function SchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [playbooks, setPlaybooks] = useState<PlaybookListItem[]>([]);
  const [inventories, setInventories] = useState<InventoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    playbook_id: '',
    inventory_id: '',
    cron_expression: '0 * * * *',
  });
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [schedulesData, playbooksData, inventoriesData] = await Promise.all([
        scheduleApi.list(),
        playbookApi.list(),
        inventoryApi.list(),
      ]);
      setSchedules(schedulesData);
      setPlaybooks(playbooksData);
      setInventories(inventoriesData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingSchedule) {
        await scheduleApi.update(editingSchedule.id, {
          name: formData.name,
          description: formData.description,
          playbook_id: parseInt(formData.playbook_id),
          inventory_id: parseInt(formData.inventory_id),
          cron_expression: formData.cron_expression,
        });
      } else {
        await scheduleApi.create({
          name: formData.name,
          description: formData.description,
          playbook_id: parseInt(formData.playbook_id),
          inventory_id: parseInt(formData.inventory_id),
          cron_expression: formData.cron_expression,
        });
      }
      setIsModalOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Failed to save schedule:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      playbook_id: '',
      inventory_id: '',
      cron_expression: '0 * * * *',
    });
    setEditingSchedule(null);
  };

  const handleEdit = (schedule: Schedule) => {
    setEditingSchedule(schedule);
    setFormData({
      name: schedule.name,
      description: schedule.description || '',
      playbook_id: schedule.playbook_id.toString(),
      inventory_id: schedule.inventory_id.toString(),
      cron_expression: schedule.cron_expression,
    });
    setIsModalOpen(true);
  };

  const handleToggle = async (id: number) => {
    try {
      await scheduleApi.toggle(id);
      fetchData();
    } catch (error) {
      console.error('Failed to toggle schedule:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this schedule?')) return;
    try {
      await scheduleApi.delete(id);
      fetchData();
    } catch (error) {
      console.error('Failed to delete schedule:', error);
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
      <Clock className="mx-auto h-12 w-12 text-muted-foreground" />
      <h3 className="mt-2 text-sm font-medium">No schedules</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Create a schedule to run playbooks automatically.
      </p>
      <div className="mt-6">
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Schedule
        </Button>
      </div>
    </div>
  );

  // Mobile Card Component
  const ScheduleCard = ({ schedule }: { schedule: Schedule }) => (
    <div className="p-4 border-b last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <p className="font-medium truncate">{schedule.name}</p>
            <Badge className={schedule.is_active ? 'bg-green-100 text-green-800 hover:bg-green-100' : ''}>
              {schedule.is_active ? 'Active' : 'Inactive'}
            </Badge>
          </div>
          <p className="text-xs font-mono text-muted-foreground mb-2">
            {schedule.cron_expression}
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {schedule.next_run && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Next: {formatDistanceToNow(new Date(schedule.next_run), { addSuffix: true })}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Hash className="h-3 w-3" />
              {schedule.run_count} runs
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => handleToggle(schedule.id)}
          >
            {schedule.is_active ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => handleEdit(schedule)}
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => handleDelete(schedule.id)}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold">Schedules</h1>
        <Button
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          className="w-full sm:w-auto"
        >
          <Plus className="h-4 w-4 mr-2" />
          New Schedule
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {schedules.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {/* Mobile: Card Layout */}
              <div className="md:hidden divide-y">
                {schedules.map((schedule) => (
                  <ScheduleCard key={schedule.id} schedule={schedule} />
                ))}
              </div>

              {/* Desktop: Table Layout */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Cron</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Next Run</TableHead>
                      <TableHead>Last Run</TableHead>
                      <TableHead>Runs</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schedules.map((schedule) => (
                      <TableRow key={schedule.id}>
                        <TableCell className="font-medium">{schedule.name}</TableCell>
                        <TableCell className="font-mono text-sm">
                          {schedule.cron_expression}
                        </TableCell>
                        <TableCell>
                          <Badge className={schedule.is_active ? 'bg-green-100 text-green-800 hover:bg-green-100' : ''}>
                            {schedule.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {schedule.next_run
                            ? format(new Date(schedule.next_run), 'MMM d, HH:mm')
                            : '-'}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {schedule.last_run
                            ? format(new Date(schedule.last_run), 'MMM d, HH:mm')
                            : '-'}
                        </TableCell>
                        <TableCell>{schedule.run_count}</TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleToggle(schedule.id)}
                              title={schedule.is_active ? 'Pause' : 'Resume'}
                            >
                              {schedule.is_active ? (
                                <Pause className="h-4 w-4" />
                              ) : (
                                <Play className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(schedule)}
                              title="Edit"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(schedule.id)}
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

      {/* Create/Edit Modal */}
      <Dialog open={isModalOpen} onOpenChange={(open) => {
        setIsModalOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSchedule ? 'Edit Schedule' : 'Create Schedule'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="schedule_name">Name</Label>
              <Input
                id="schedule_name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="Enter schedule name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="schedule_description">Description</Label>
              <Input
                id="schedule_description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter description"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Playbook</Label>
                <Select
                  value={formData.playbook_id}
                  onValueChange={(value) => setFormData({ ...formData, playbook_id: value })}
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
              <div className="space-y-2">
                <Label>Inventory</Label>
                <Select
                  value={formData.inventory_id}
                  onValueChange={(value) => setFormData({ ...formData, inventory_id: value })}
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="cron_expression">Cron Expression</Label>
              <Input
                id="cron_expression"
                value={formData.cron_expression}
                onChange={(e) => setFormData({ ...formData, cron_expression: e.target.value })}
                required
                placeholder="0 * * * *"
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Format: min hour day month weekday (e.g., '0 * * * *' = setiap jam)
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
                {editingSchedule ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
