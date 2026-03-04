import { Badge } from '@/components/ui/badge';
import type { ScanStatus } from '@/types';

interface StatusBadgeProps {
  status: ScanStatus;
}

const STATUS_CONFIG: Record<
  ScanStatus,
  { label: string; variant: 'success' | 'destructive' | 'warning' | 'info' | 'muted' }
> = {
  SUCCESS: { label: 'Success', variant: 'success' },
  FAILED: { label: 'Failed', variant: 'destructive' },
  RUNNING: { label: 'Running', variant: 'info' },
  QUEUED: { label: 'Queued', variant: 'muted' },
  PARTIAL: { label: 'Partial', variant: 'warning' },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? { label: status, variant: 'muted' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
