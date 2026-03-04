import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Play, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/StatusBadge';
import { toast } from 'sonner';
import { RunScanDialog } from '@/components/RunScanDialog';
import { scansApi } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/errors';
import type { ScanRun } from '@/types';

const STATUS_OPTIONS = ['ALL', 'QUEUED', 'RUNNING', 'SUCCESS', 'FAILED', 'PARTIAL'];

export function Scans() {
  const [scans, setScans] = useState<ScanRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);

  const load = useCallback((p: number, s: string, background = false) => {
    if (!background) setLoading(true);
    scansApi
      .list({ status: s === 'ALL' ? undefined : s, page: p, pageSize: 20 })
      .then((res) => {
        setScans(res.data.data);
        setTotalPages(res.data.meta.totalPages);
      })
      .catch((err) => {
        if (!background) toast.error(getApiErrorMessage(err));
      })
      .finally(() => {
        if (!background) setLoading(false);
      });
  }, []);

  useEffect(() => {
    load(1, status);
    setPage(1);
  }, [status, load]);

  useEffect(() => {
    // Auto-refresh when any scan is running
    const running = scans.some((s) => s.status === 'QUEUED' || s.status === 'RUNNING');
    if (!running) return;
    const t = setTimeout(() => load(page, status, true), 2000);
    return () => clearTimeout(t);
  }, [scans, page, status, load]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Scan History</h1>
          <p className="text-muted-foreground">All Cloud Custodian evaluation runs</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => load(page, status)}>
            <RefreshCw className="h-4 w-4 mr-1.5" />
            Refresh
          </Button>
          <Button onClick={() => setDialogOpen(true)}>
            <Play className="h-4 w-4 mr-2" />
            Run Scan
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Status:</span>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Policy</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead className="text-right">Resources</TableHead>
                  <TableHead className="text-right">Duration</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {scans.map((scan) => (
                  <TableRow key={scan.id}>
                    <TableCell>
                      {scan.policy ? (
                        <Link
                          to={`/policies/${scan.policy.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {scan.policy.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <code className="text-xs">{scan.region}</code>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={scan.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(scan.startedAt), 'MMM d, HH:mm:ss')}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {scan.status === 'SUCCESS' ? scan.resourceCount : '—'}
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">
                      {scan.durationMs != null ? `${scan.durationMs}ms` : '—'}
                    </TableCell>
                    <TableCell>
                      <Link
                        to={`/scans/${scan.id}`}
                        className="text-xs text-primary hover:underline"
                      >
                        View
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
                {scans.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No scan runs found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              setPage(page - 1);
              load(page - 1, status);
            }}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => {
              setPage(page + 1);
              load(page + 1, status);
            }}
          >
            Next
          </Button>
        </div>
      )}

      <RunScanDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={() => load(1, status)}
      />
    </div>
  );
}
