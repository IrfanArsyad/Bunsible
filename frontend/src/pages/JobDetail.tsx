import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, StopCircle, Terminal, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, Button } from '@/components/ui';
import { JobStatusBadge } from '@/components/ui/job-status-badge';
import { jobApi } from '@/services/api';
import type { Job, JobLog } from '@/types';
import { format } from 'date-fns';

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [job, setJob] = useState<Job | null>(null);
  const [logs, setLogs] = useState<JobLog[]>([]);
  const [loading, setLoading] = useState(true);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const fetchJob = async () => {
    if (!id) return;
    try {
      const data = await jobApi.get(parseInt(id));
      setJob(data);
    } catch (error) {
      console.error('Failed to fetch job:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLogs = async () => {
    if (!id) return;
    try {
      const data = await jobApi.getLogs(parseInt(id), { limit: 1000 });
      setLogs(data);
    } catch (error) {
      console.error('Failed to fetch logs:', error);
    }
  };

  useEffect(() => {
    fetchJob();
    fetchLogs();
  }, [id]);

  // WebSocket for real-time updates
  useEffect(() => {
    if (!id || !job) return;

    if (job.status === 'running' || job.status === 'pending') {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/ws/jobs/${id}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.type === 'log') {
          setLogs((prev) => [...prev, data]);
        } else if (data.type === 'job_status' || data.type === 'job_complete') {
          setJob((prev) => prev ? { ...prev, status: data.status } : prev);
          if (data.type === 'job_complete') {
            fetchJob();
          }
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

      return () => {
        ws.close();
      };
    }
  }, [id, job?.status]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const handleCancel = async () => {
    if (!job || !confirm('Are you sure you want to cancel this job?')) return;
    try {
      await jobApi.cancel(job.id);
      fetchJob();
    } catch (error) {
      console.error('Failed to cancel job:', error);
    }
  };

  const handleRerun = async () => {
    if (!job) return;
    try {
      const newJob = await jobApi.rerun(job.id);
      navigate(`/jobs/${newJob.id}`);
    } catch (error) {
      console.error('Failed to rerun job:', error);
    }
  };

  const getLogColor = (eventType?: string) => {
    if (eventType?.includes('failed') || eventType?.includes('unreachable')) {
      return 'text-red-400';
    }
    if (eventType?.includes('ok') || eventType?.includes('changed')) {
      return 'text-green-400';
    }
    if (eventType?.includes('skipped')) {
      return 'text-yellow-400';
    }
    return 'text-gray-300';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Job not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/jobs')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              Job #{job.id}
            </h1>
            <p className="text-muted-foreground">{job.name}</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <JobStatusBadge status={job.status} />
          {job.status === 'running' && (
            <Button variant="outline" onClick={handleCancel}>
              <StopCircle className="h-4 w-4 mr-2" />
              Cancel
            </Button>
          )}
          {['successful', 'failed', 'canceled'].includes(job.status) && (
            <Button variant="outline" onClick={handleRerun}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Rerun
            </Button>
          )}
        </div>
      </div>

      {/* Job Info */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Started</p>
            <p className="font-medium">
              {job.started_at
                ? format(new Date(job.started_at), 'MMM d, yyyy HH:mm:ss')
                : '-'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Finished</p>
            <p className="font-medium">
              {job.finished_at
                ? format(new Date(job.finished_at), 'MMM d, yyyy HH:mm:ss')
                : '-'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Duration</p>
            <p className="font-medium">
              {job.started_at && job.finished_at
                ? `${Math.round(
                    (new Date(job.finished_at).getTime() -
                      new Date(job.started_at).getTime()) /
                      1000
                  )}s`
                : job.started_at
                ? 'Running...'
                : '-'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Verbosity</p>
            <p className="font-medium">
              {job.verbosity === 0 ? 'Normal' : `-${'v'.repeat(job.verbosity)}`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Output Terminal */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center space-x-2">
            <Terminal className="h-5 w-5 text-muted-foreground" />
            <CardTitle>Output</CardTitle>
          </div>
          {(job.status === 'running' || job.status === 'pending') && (
            <div className="flex items-center space-x-2">
              <div className="animate-pulse h-2 w-2 bg-green-500 rounded-full" />
              <span className="text-sm text-muted-foreground">Live</span>
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <div className="terminal bg-gray-900 p-4 h-[500px] overflow-auto rounded-b-lg">
            {logs.length === 0 ? (
              <p className="text-gray-400">
                {job.status === 'pending'
                  ? 'Waiting to start...'
                  : 'No output yet'}
              </p>
            ) : (
              <div className="terminal-output">
                {logs.map((log, index) => (
                  <div key={index} className={`${getLogColor(log.event_type)} mb-1`}>
                    {log.timestamp && (
                      <span className="text-gray-500">
                        [{format(new Date(log.timestamp), 'HH:mm:ss')}]
                      </span>
                    )}{' '}
                    {log.task && <span className="text-blue-400">TASK [{log.task}]</span>}
                    {log.host && <span className="text-purple-400"> {log.host}</span>}
                    {log.event_type && (
                      <span className="text-gray-400"> ({log.event_type})</span>
                    )}
                    {log.output && (
                      <pre className="ml-4 text-gray-300 whitespace-pre-wrap">
                        {log.output}
                      </pre>
                    )}
                  </div>
                ))}
                <div ref={logsEndRef} />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
