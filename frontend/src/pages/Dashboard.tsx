import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Server,
  FileCode,
  Play,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui';
import { JobStatusBadge } from '@/components/ui/job-status-badge';
import { dashboardApi } from '@/services/api';
import type { DashboardStats, JobHistory } from '@/types';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format } from 'date-fns';

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [history, setHistory] = useState<JobHistory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, historyData] = await Promise.all([
          dashboardApi.getStats(),
          dashboardApi.getJobHistory(7),
        ]);
        setStats(statsData);
        setHistory(historyData);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Failed to load dashboard data</p>
      </div>
    );
  }

  const statCards = [
    {
      name: 'Inventories',
      value: stats.inventories,
      icon: Server,
      href: '/inventories',
      color: 'bg-blue-500',
    },
    {
      name: 'Playbooks',
      value: stats.playbooks,
      icon: FileCode,
      href: '/playbooks',
      color: 'bg-green-500',
    },
    {
      name: 'Hosts',
      value: stats.hosts,
      icon: Server,
      href: '/inventories',
      color: 'bg-purple-500',
    },
    {
      name: 'Active Schedules',
      value: stats.active_schedules,
      icon: Clock,
      href: '/schedules',
      color: 'bg-yellow-500',
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <Link key={stat.name} to={stat.href}>
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-center">
                  <div className={`${stat.color} p-3 rounded-lg`}>
                    <stat.icon className="h-6 w-6 text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-muted-foreground">{stat.name}</p>
                    <p className="text-2xl font-semibold">{stat.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Job Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Job Status Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-4">
              <div className="text-center">
                <div className="flex items-center justify-center">
                  <AlertCircle className="h-8 w-8 text-yellow-500" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{stats.jobs.pending}</p>
                <p className="text-sm text-muted-foreground">Pending</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center">
                  <Play className="h-8 w-8 text-blue-500" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{stats.jobs.running}</p>
                <p className="text-sm text-muted-foreground">Running</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center">
                  <CheckCircle className="h-8 w-8 text-green-500" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{stats.jobs.successful}</p>
                <p className="text-sm text-muted-foreground">Successful</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center">
                  <XCircle className="h-8 w-8 text-red-500" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{stats.jobs.failed}</p>
                <p className="text-sm text-muted-foreground">Failed</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center">
                  <XCircle className="h-8 w-8 text-gray-400" />
                </div>
                <p className="mt-2 text-2xl font-semibold">{stats.jobs.canceled}</p>
                <p className="text-sm text-muted-foreground">Canceled</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Total Jobs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <p className="text-5xl font-bold">{stats.jobs.total}</p>
              <p className="mt-2 text-muted-foreground">All time</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Job History Chart */}
      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Job History (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => format(new Date(value), 'MMM d')}
                  />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(value) => format(new Date(value), 'MMM d, yyyy')}
                  />
                  <Area
                    type="monotone"
                    dataKey="successful"
                    stackId="1"
                    stroke="#22c55e"
                    fill="#22c55e"
                    name="Successful"
                  />
                  <Area
                    type="monotone"
                    dataKey="failed"
                    stackId="1"
                    stroke="#ef4444"
                    fill="#ef4444"
                    name="Failed"
                  />
                  <Area
                    type="monotone"
                    dataKey="canceled"
                    stackId="1"
                    stroke="#9ca3af"
                    fill="#9ca3af"
                    name="Canceled"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Jobs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Jobs</CardTitle>
          <Link
            to="/jobs"
            className="text-sm text-primary hover:underline"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {stats.recent_jobs.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No jobs yet</p>
            ) : (
              stats.recent_jobs.map((job) => (
                <Link
                  key={job.id}
                  to={`/jobs/${job.id}`}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50"
                >
                  <div>
                    <p className="font-medium">
                      {job.name || `Job #${job.id}`}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(job.created_at), 'MMM d, yyyy HH:mm')}
                    </p>
                  </div>
                  <JobStatusBadge status={job.status} />
                </Link>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
