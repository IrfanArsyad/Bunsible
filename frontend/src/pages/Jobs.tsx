import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Play, RefreshCw, Trash2, StopCircle, Loader2, Clock, Calendar } from 'lucide-react';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { JobStatusBadge } from '@/components/ui/job-status-badge';
import { jobApi, playbookApi, inventoryApi } from '@/services/api';
import type { Job, PlaybookListItem, InventoryListItem } from '@/types';
import { format, formatDistanceToNow } from 'date-fns';

export function JobsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [playbooks, setPlaybooks] = useState<PlaybookListItem[]>([]);
  const [inventories, setInventories] = useState<InventoryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    playbook_id: '',
    inventory_id: '',
    limit_hosts: '',
    tags: '',
    verbosity: '0',
    check_mode: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [jobsData, playbooksData, inventoriesData] = await Promise.all([
        jobApi.list({ limit: 50 }),
        playbookApi.list(),
        inventoryApi.list(),
      ]);
      setJobs(jobsData);
      setPlaybooks(playbooksData);
      setInventories(inventoriesData);

      // Check if we should open modal with pre-selected playbook
      const playbookId = searchParams.get('playbook');
      if (playbookId) {
        setFormData((prev) => ({ ...prev, playbook_id: playbookId }));
        setIsModalOpen(true);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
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
    try {
      const job = await jobApi.create({
        playbook_id: parseInt(formData.playbook_id),
        inventory_id: parseInt(formData.inventory_id),
        limit_hosts: formData.limit_hosts || undefined,
        tags: formData.tags || undefined,
        verbosity: parseInt(formData.verbosity),
        check_mode: formData.check_mode,
      });
      setIsModalOpen(false);
      navigate(`/jobs/${job.id}`);
    } catch (error) {
      console.error('Failed to create job:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (id: number) => {
    if (!confirm('Are you sure you want to cancel this job?')) return;
    try {
      await jobApi.cancel(id);
      fetchData();
    } catch (error) {
      console.error('Failed to cancel job:', error);
    }
  };

  const handleRerun = async (id: number) => {
    try {
      const job = await jobApi.rerun(id);
      navigate(`/jobs/${job.id}`);
    } catch (error) {
      console.error('Failed to rerun job:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this job?')) return;
    try {
      await jobApi.delete(id);
      fetchData();
    } catch (error) {
      console.error('Failed to delete job:', error);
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
      <Play className="mx-auto h-12 w-12 text-muted-foreground" />
      <h3 className="mt-2 text-sm font-medium">No jobs</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Get started by running a playbook.
      </p>
      <div className="mt-6">
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Job
        </Button>
      </div>
    </div>
  );

  // Mobile Card Component
  const JobCard = ({ job }: { job: Job }) => (
    <Link to={`/jobs/${job.id}`} className="block">
      <div className="p-4 border-b last:border-b-0 hover:bg-muted/50 active:bg-muted transition-colors">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-primary">#{job.id}</span>
              <JobStatusBadge status={job.status} />
            </div>
            <p className="text-sm font-medium truncate">
              {job.name || 'Unnamed Job'}
            </p>
            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
              {job.started_at && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatDistanceToNow(new Date(job.started_at), { addSuffix: true })}
                </span>
              )}
              {job.finished_at && job.started_at && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {Math.round((new Date(job.finished_at).getTime() - new Date(job.started_at).getTime()) / 1000)}s
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1" onClick={(e) => e.preventDefault()}>
            {job.status === 'running' && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleCancel(job.id)}
              >
                <StopCircle className="h-4 w-4 text-yellow-500" />
              </Button>
            )}
            {['successful', 'failed', 'canceled'].includes(job.status) && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleRerun(job.id)}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            )}
            {job.status !== 'running' && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleDelete(job.id)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </Link>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold">Jobs</h1>
        <Button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4 mr-2" />
          New Job
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {jobs.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {/* Mobile: Card Layout */}
              <div className="md:hidden divide-y">
                {jobs.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>

              {/* Desktop: Table Layout */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Started</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {jobs.map((job) => (
                      <TableRow key={job.id}>
                        <TableCell>
                          <Link
                            to={`/jobs/${job.id}`}
                            className="text-primary hover:underline font-medium"
                          >
                            #{job.id}
                          </Link>
                        </TableCell>
                        <TableCell>{job.name || '-'}</TableCell>
                        <TableCell>
                          <JobStatusBadge status={job.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {job.started_at
                            ? format(new Date(job.started_at), 'MMM d, HH:mm:ss')
                            : '-'}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {job.finished_at && job.started_at
                            ? `${Math.round((new Date(job.finished_at).getTime() - new Date(job.started_at).getTime()) / 1000)}s`
                            : job.status === 'running' ? 'Running...' : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-1">
                            {job.status === 'running' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleCancel(job.id)}
                                title="Cancel"
                              >
                                <StopCircle className="h-4 w-4 text-yellow-500" />
                              </Button>
                            )}
                            {['successful', 'failed', 'canceled'].includes(job.status) && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRerun(job.id)}
                                title="Rerun"
                              >
                                <RefreshCw className="h-4 w-4" />
                              </Button>
                            )}
                            {job.status !== 'running' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(job.id)}
                                title="Delete"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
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

      {/* Create Job Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Run Playbook</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label>Playbook</Label>
              <Select
                value={formData.playbook_id}
                onValueChange={(value) => setFormData({ ...formData, playbook_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a playbook" />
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
                  <SelectValue placeholder="Select an inventory" />
                </SelectTrigger>
                <SelectContent>
                  {inventories.map((inv) => (
                    <SelectItem key={inv.id} value={inv.id.toString()}>
                      {inv.name} ({inv.host_count} hosts)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="limit_hosts">Limit Hosts</Label>
                <Input
                  id="limit_hosts"
                  value={formData.limit_hosts}
                  onChange={(e) => setFormData({ ...formData, limit_hosts: e.target.value })}
                  placeholder="e.g., webservers"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tags">Tags</Label>
                <Input
                  id="tags"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  placeholder="e.g., deploy"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Verbosity</Label>
                <Select
                  value={formData.verbosity}
                  onValueChange={(value) => setFormData({ ...formData, verbosity: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Normal</SelectItem>
                    <SelectItem value="1">Verbose (-v)</SelectItem>
                    <SelectItem value="2">More (-vv)</SelectItem>
                    <SelectItem value="3">Debug (-vvv)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.check_mode}
                    onChange={(e) => setFormData({ ...formData, check_mode: e.target.checked })}
                    className="h-4 w-4 rounded border-input"
                  />
                  <span className="ml-2 text-sm">Dry Run</span>
                </label>
              </div>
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
              <Button
                type="submit"
                disabled={isSubmitting || !formData.playbook_id || !formData.inventory_id}
                className="w-full sm:w-auto"
              >
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Play className="h-4 w-4 mr-2" />
                Run
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
