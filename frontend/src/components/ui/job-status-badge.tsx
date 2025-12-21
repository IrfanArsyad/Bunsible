import { Badge } from './badge';

// Helper component for job status
export function JobStatusBadge({ status }: { status: string }) {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    pending: 'secondary',
    running: 'default',
    successful: 'default',
    failed: 'destructive',
    canceled: 'outline',
  };

  const statusClasses: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
    running: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
    successful: 'bg-green-100 text-green-800 hover:bg-green-100',
    failed: 'bg-red-100 text-red-800 hover:bg-red-100',
    canceled: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
  };

  return (
    <Badge
      variant={variants[status] || 'outline'}
      className={statusClasses[status] || ''}
    >
      {status}
    </Badge>
  );
}
