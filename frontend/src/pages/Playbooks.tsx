import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FileCode, Trash2, Edit, CheckCircle, XCircle, Loader2, Download, Upload, FileText, Server, Database, Shield, Container, Code, RefreshCw, Users, Lock, Layers } from 'lucide-react';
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
import type { PlaybookListItem, PlaybookTemplate, TemplateVariable } from '@/types';
import { format } from 'date-fns';
import Editor from '@monaco-editor/react';

// Icon mapping for templates
const templateIcons: Record<string, React.ReactNode> = {
  file: <FileText className="h-6 w-6" />,
  nodejs: <Code className="h-6 w-6 text-green-600" />,
  php: <Code className="h-6 w-6 text-purple-600" />,
  nginx: <Server className="h-6 w-6 text-green-500" />,
  redis: <Database className="h-6 w-6 text-red-500" />,
  mysql: <Database className="h-6 w-6 text-blue-500" />,
  postgresql: <Database className="h-6 w-6 text-blue-600" />,
  docker: <Container className="h-6 w-6 text-blue-400" />,
  lock: <Lock className="h-6 w-6 text-yellow-600" />,
  shield: <Shield className="h-6 w-6 text-green-600" />,
  users: <Users className="h-6 w-6 text-gray-600" />,
  refresh: <RefreshCw className="h-6 w-6 text-blue-500" />,
  laravel: <Layers className="h-6 w-6 text-red-500" />,
};

export function PlaybooksPage() {
  const [playbooks, setPlaybooks] = useState<PlaybookListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [templates, setTemplates] = useState<PlaybookTemplate[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<PlaybookTemplate | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [variableValues, setVariableValues] = useState<Record<string, string | boolean>>({});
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

  const fetchTemplates = async () => {
    setTemplatesLoading(true);
    try {
      const data = await playbookApi.getTemplates();
      setTemplates(data.templates);
      setCategories(data.categories);
    } catch (error) {
      console.error('Failed to fetch templates:', error);
    } finally {
      setTemplatesLoading(false);
    }
  };

  const handleOpenTemplateModal = () => {
    setIsTemplateModalOpen(true);
    if (templates.length === 0) {
      fetchTemplates();
    }
  };

  const handleSelectTemplate = (template: PlaybookTemplate) => {
    setSelectedTemplate(template);
    setIsTemplateModalOpen(false);

    // If template has variables, show config modal
    if (template.variables && template.variables.length > 0) {
      // Initialize variable values with defaults
      const defaults: Record<string, string | boolean> = {};
      template.variables.forEach((v) => {
        defaults[v.name] = v.default;
      });
      setVariableValues(defaults);
      setIsConfigModalOpen(true);
    } else {
      // No variables, go directly to create modal
      setFormData({
        name: template.name,
        description: template.description,
        content: template.content,
      });
      setIsModalOpen(true);
    }
  };

  const handleConfigSubmit = () => {
    if (!selectedTemplate) return;

    // Replace placeholders in content with variable values
    let content = selectedTemplate.content;
    Object.entries(variableValues).forEach(([key, value]) => {
      const placeholder = `{{${key}}}`;
      const replacement = typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value);
      content = content.replace(new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'), replacement);
    });

    setFormData({
      name: selectedTemplate.name,
      description: selectedTemplate.description,
      content: content,
    });
    setIsConfigModalOpen(false);
    setIsModalOpen(true);
  };

  const filteredTemplates = selectedCategory === 'all'
    ? templates
    : templates.filter(t => t.category === selectedCategory);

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
          <Button onClick={handleOpenTemplateModal} className="w-full sm:w-auto">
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
                <Button onClick={handleOpenTemplateModal}>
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

      {/* Template Selection Modal */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Choose a Template</DialogTitle>
          </DialogHeader>

          {templatesLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Category Filter */}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={selectedCategory === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedCategory('all')}
                >
                  All
                </Button>
                {categories.map((category) => (
                  <Button
                    key={category}
                    variant={selectedCategory === category ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                  </Button>
                ))}
              </div>

              {/* Templates Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredTemplates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => handleSelectTemplate(template)}
                    className="text-left p-4 border rounded-lg hover:border-primary hover:bg-muted/50 transition-colors group"
                  >
                    <div className="flex items-start space-x-3">
                      <div className="p-2 bg-muted rounded-lg group-hover:bg-primary/10">
                        {templateIcons[template.icon] || <FileText className="h-6 w-6" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-sm group-hover:text-primary">
                          {template.name}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {template.description}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="secondary" className="text-xs">
                            {template.category}
                          </Badge>
                          {template.variables && template.variables.length > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {template.variables.length} options
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsTemplateModalOpen(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Template Configuration Modal */}
      <Dialog open={isConfigModalOpen} onOpenChange={setIsConfigModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configure {selectedTemplate?.name}</DialogTitle>
          </DialogHeader>

          {selectedTemplate && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {selectedTemplate.description}
              </p>

              <div className="space-y-4">
                {selectedTemplate.variables.map((variable) => (
                  <div key={variable.name} className="space-y-2">
                    <Label htmlFor={variable.name}>{variable.label}</Label>

                    {variable.type === 'select' && variable.options && (
                      <select
                        id={variable.name}
                        value={String(variableValues[variable.name] || variable.default)}
                        onChange={(e) => setVariableValues({ ...variableValues, [variable.name]: e.target.value })}
                        className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                      >
                        {variable.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}

                    {variable.type === 'text' && (
                      <Input
                        id={variable.name}
                        value={String(variableValues[variable.name] || variable.default)}
                        onChange={(e) => setVariableValues({ ...variableValues, [variable.name]: e.target.value })}
                        placeholder={variable.description}
                      />
                    )}

                    {variable.type === 'password' && (
                      <Input
                        id={variable.name}
                        type="password"
                        value={String(variableValues[variable.name] || variable.default)}
                        onChange={(e) => setVariableValues({ ...variableValues, [variable.name]: e.target.value })}
                        placeholder={variable.description}
                      />
                    )}

                    {variable.type === 'boolean' && (
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id={variable.name}
                          checked={Boolean(variableValues[variable.name] ?? variable.default)}
                          onChange={(e) => setVariableValues({ ...variableValues, [variable.name]: e.target.checked })}
                          className="h-4 w-4 rounded border-input accent-primary"
                        />
                        <span className="text-sm text-muted-foreground">{variable.description}</span>
                      </div>
                    )}

                    {variable.type !== 'boolean' && (
                      <p className="text-xs text-muted-foreground">{variable.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsConfigModalOpen(false);
                setIsTemplateModalOpen(true);
              }}
              className="w-full sm:w-auto"
            >
              Back
            </Button>
            <Button onClick={handleConfigSubmit} className="w-full sm:w-auto">
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
