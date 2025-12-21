import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FileCode, Trash2, Edit, CheckCircle, XCircle, Loader2, Download, Upload } from 'lucide-react';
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
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui';
import { playbookApi } from '@/services/api';
import type { PlaybookListItem } from '@/types';
import { format } from 'date-fns';
import Editor from '@monaco-editor/react';

export function PlaybooksPage() {
  const [playbooks, setPlaybooks] = useState<PlaybookListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    content: `---\n- name: Example Playbook\n  hosts: all\n  tasks:\n    - name: Ping hosts\n      ping:\n`,
  });
  const [importData, setImportData] = useState({
    name: '',
    description: '',
    content: '',
    filename: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchPlaybooks = async () => {
    try {
      const data = await playbookApi.list();
      setPlaybooks(data);
    } catch (error) {
      console.error('Failed to fetch playbooks:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlaybooks();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await playbookApi.create(formData);
      setIsModalOpen(false);
      setFormData({
        name: '',
        description: '',
        content: `---\n- name: Example Playbook\n  hosts: all\n  tasks:\n    - name: Ping hosts\n      ping:\n`,
      });
      fetchPlaybooks();
    } catch (error) {
      console.error('Failed to create playbook:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this playbook?')) return;
    try {
      await playbookApi.delete(id);
      fetchPlaybooks();
    } catch (error) {
      console.error('Failed to delete playbook:', error);
    }
  };

  const handleExport = async (id: number) => {
    try {
      const { content, filename } = await playbookApi.export(id);
      const blob = new Blob([content], { type: 'text/yaml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export playbook:', error);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      // Extract name from filename (remove extension)
      const name = file.name.replace(/\.(ya?ml)$/i, '').replace(/_/g, ' ');
      setImportData({
        name: name,
        description: `Imported from ${file.name}`,
        content: content,
        filename: file.name,
      });
      setIsImportModalOpen(true);
    };
    reader.readAsText(file);

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await playbookApi.import({
        name: importData.name,
        description: importData.description,
        content: importData.content,
      });
      setIsImportModalOpen(false);
      setImportData({ name: '', description: '', content: '', filename: '' });
      fetchPlaybooks();
    } catch (error) {
      console.error('Failed to import playbook:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold">Playbooks</h1>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".yml,.yaml"
            onChange={handleFileSelect}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto"
          >
            <Upload className="h-4 w-4 mr-2" />
            Import
          </Button>
          <Button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            New Playbook
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {playbooks.length === 0 ? (
            <div className="text-center py-12">
              <FileCode className="mx-auto h-12 w-12 text-muted-foreground" />
              <h3 className="mt-2 text-sm font-medium">No playbooks</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Get started by creating a new playbook or importing one.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
                <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-2" />
                  Import Playbook
                </Button>
                <Button onClick={() => setIsModalOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  New Playbook
                </Button>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">File</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden sm:table-cell">Version</TableHead>
                  <TableHead className="hidden sm:table-cell">Updated</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {playbooks.map((playbook) => (
                  <TableRow key={playbook.id}>
                    <TableCell>
                      <Link
                        to={`/playbooks/${playbook.id}`}
                        className="text-primary hover:underline font-medium"
                      >
                        {playbook.name}
                      </Link>
                      <p className="text-xs text-muted-foreground md:hidden">
                        {playbook.file_path}
                      </p>
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-sm hidden md:table-cell">
                      {playbook.file_path}
                    </TableCell>
                    <TableCell>
                      {playbook.is_valid ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          <span className="hidden sm:inline">Valid</span>
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <XCircle className="h-3 w-3 mr-1" />
                          <span className="hidden sm:inline">Invalid</span>
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">v{playbook.version}</TableCell>
                    <TableCell className="text-muted-foreground hidden sm:table-cell">
                      {format(new Date(playbook.updated_at || playbook.created_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-1">
                        <Link to={`/playbooks/${playbook.id}`}>
                          <Button variant="ghost" size="icon" title="Edit">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleExport(playbook.id)}
                          title="Export"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(playbook.id)}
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
          )}
        </CardContent>
      </Card>

      {/* Create Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Playbook</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pb_name">Name</Label>
                <Input
                  id="pb_name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="Enter playbook name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pb_description">Description</Label>
                <Input
                  id="pb_description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter description"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Content (YAML)</Label>
              <div className="border rounded-lg overflow-hidden">
                <Editor
                  height="300px"
                  language="yaml"
                  value={formData.content}
                  onChange={(value) => setFormData({ ...formData, content: value || '' })}
                  theme="vs-light"
                  options={{
                    minimap: { enabled: false },
                    fontSize: 13,
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                  }}
                />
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
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Import Modal */}
      <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Import Playbook</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleImport} className="space-y-4">
            <div className="bg-muted/50 p-3 rounded-lg">
              <p className="text-sm text-muted-foreground">
                Importing: <span className="font-mono font-medium">{importData.filename}</span>
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="import_name">Name</Label>
                <Input
                  id="import_name"
                  value={importData.name}
                  onChange={(e) => setImportData({ ...importData, name: e.target.value })}
                  required
                  placeholder="Enter playbook name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="import_description">Description</Label>
                <Input
                  id="import_description"
                  value={importData.description}
                  onChange={(e) => setImportData({ ...importData, description: e.target.value })}
                  placeholder="Enter description"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Content Preview</Label>
              <div className="border rounded-lg overflow-hidden">
                <Editor
                  height="300px"
                  language="yaml"
                  value={importData.content}
                  onChange={(value) => setImportData({ ...importData, content: value || '' })}
                  theme="vs-light"
                  options={{
                    minimap: { enabled: false },
                    fontSize: 13,
                    lineNumbers: 'on',
                    scrollBeyondLastLine: false,
                  }}
                />
              </div>
            </div>
            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportData({ name: '', description: '', content: '', filename: '' });
                }}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Import
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
