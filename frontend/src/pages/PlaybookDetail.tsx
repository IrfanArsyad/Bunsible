import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Play, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, Button, Input, Label, Badge } from '@/components/ui';
import { playbookApi } from '@/services/api';
import type { Playbook } from '@/types';
import Editor from '@monaco-editor/react';

export function PlaybookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [playbook, setPlaybook] = useState<Playbook | null>(null);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const fetchPlaybook = async () => {
    if (!id) return;
    try {
      const data = await playbookApi.get(parseInt(id));
      setPlaybook(data);
      setContent(data.content || '');
      setName(data.name);
      setDescription(data.description || '');
    } catch (error) {
      console.error('Failed to fetch playbook:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlaybook();
  }, [id]);

  useEffect(() => {
    if (playbook) {
      const changed =
        content !== (playbook.content || '') ||
        name !== playbook.name ||
        description !== (playbook.description || '');
      setHasChanges(changed);
    }
  }, [content, name, description, playbook]);

  const handleSave = async () => {
    if (!playbook) return;
    setIsSaving(true);
    try {
      const updated = await playbookApi.update(playbook.id, {
        name,
        description,
        content,
      });
      setPlaybook(updated);
      setHasChanges(false);
    } catch (error) {
      console.error('Failed to save playbook:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleValidate = async () => {
    if (!playbook) return;
    setIsValidating(true);
    try {
      const result = await playbookApi.validate(playbook.id);
      setPlaybook({ ...playbook, is_valid: result.is_valid, validation_error: result.error });
    } catch (error) {
      console.error('Failed to validate playbook:', error);
    } finally {
      setIsValidating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!playbook) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Playbook not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/playbooks')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{playbook.name}</h1>
            <p className="text-sm text-muted-foreground">{playbook.file_path}</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {playbook.is_valid ? (
            <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
              <CheckCircle className="h-3 w-3 mr-1" />
              Valid
            </Badge>
          ) : (
            <Badge variant="destructive">
              <XCircle className="h-3 w-3 mr-1" />
              Invalid
            </Badge>
          )}
          <Button variant="outline" onClick={handleValidate} disabled={isValidating}>
            {isValidating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Validate
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(`/jobs/new?playbook=${playbook.id}`)}
          >
            <Play className="h-4 w-4 mr-2" />
            Run
          </Button>
          <Button
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
          >
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Save className="h-4 w-4 mr-2" />
            Save
          </Button>
        </div>
      </div>

      {playbook.validation_error && (
        <Card className="bg-destructive/10 border-destructive/20">
          <CardHeader>
            <CardTitle className="text-destructive">Validation Error</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="text-sm text-destructive whitespace-pre-wrap">
              {playbook.validation_error}
            </pre>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Content</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Editor
                height="600px"
                language="yaml"
                value={content}
                onChange={(value) => setContent(value || '')}
                theme="vs-light"
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                }}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="detail_name">Name</Label>
                <Input
                  id="detail_name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="detail_description">Description</Label>
                <Input
                  id="detail_description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Version: {playbook.version}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
