import { Badge } from '@/components/ui';
import { Circle } from 'lucide-react';
import type { TunnelStatus } from '@/types';

interface TunnelStatusBadgeProps {
  status: TunnelStatus;
  showIcon?: boolean;
}

export function TunnelStatusBadge({ status, showIcon = true }: TunnelStatusBadgeProps) {
  const getStatusConfig = (status: TunnelStatus) => {
    switch (status) {
      case 'running':
        return {
          label: 'Running',
          className: 'bg-green-100 text-green-800 hover:bg-green-100',
          iconClass: 'text-green-500',
        };
      case 'stopped':
        return {
          label: 'Stopped',
          className: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
          iconClass: 'text-gray-500',
        };
      case 'error':
        return {
          label: 'Error',
          className: 'bg-red-100 text-red-800 hover:bg-red-100',
          iconClass: 'text-red-500',
        };
      default:
        return {
          label: 'Unknown',
          className: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
          iconClass: 'text-yellow-500',
        };
    }
  };

  const config = getStatusConfig(status);

  return (
    <Badge className={config.className}>
      {showIcon && <Circle className={`h-2 w-2 mr-1.5 fill-current ${config.iconClass}`} />}
      {config.label}
    </Badge>
  );
}
