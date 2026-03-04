import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/StatusBadge';
import { scansApi } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/errors';
import type { ScanRun, ScanResource, PaginatedResponse } from '@/types';

export function ScanDetail() {
  const { id } = useParams<{ id: string }>();
  const [scan, setScan] = useState<ScanRun | null>(null);
  const [resources, setResources] = useState<ScanResource[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [resLoading, setResLoading] = useState(false);

  const loadScan = () => {
    if (!id) return;
    return scansApi.get(id).then((res) => setScan(res.data.data));
  };

  const loadResources = (page = 1, background = false) => {
    if (!id) return;
    if (!background) setResLoading(true);
    scansApi
      .getResources(id, { page, pageSize: 20 })
      .then((res) => {
        const d = res.data as PaginatedResponse<ScanResource>;
        setResources(d.data);
        setMeta({ total: d.meta.total, page: d.meta.page, totalPages: d.meta.totalPages });
      })
      .catch((err) => {
        if (!background) toast.error(getApiErrorMessage(err));
      })
      .finally(() => {
        if (!background) setResLoading(false);
      });
  };

  useEffect(() => {
    if (!id) return;
    scansApi
      .get(id)
      .then((res) => setScan(res.data.data))
      .catch((err) => toast.error(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
    loadResources(1);
  }, [id]);

  // Poll while running/queued
  useEffect(() => {
    if (!scan) return;
    if (scan.status !== 'QUEUED' && scan.status !== 'RUNNING') return;
    const t = setTimeout(() => {
      loadScan()?.then(() => loadResources(meta.page, true));
    }, 2000);
    return () => clearTimeout(t);
  }, [scan]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!scan) {
    return <div className="text-muted-foreground text-center py-16">Scan not found.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <Link
            to="/scans"
            className="text-sm text-muted-foreground flex items-center gap-1 hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" /> Scan History
          </Link>
          <h1 className="text-xl font-bold tracking-tight font-mono">{scan.id.slice(0, 8)}…</h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            loadScan();
            loadResources(meta.page);
          }}
        >
          <RefreshCw className="h-4 w-4 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Metadata */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">
              Status
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <StatusBadge status={scan.status} />
            {scan.errorMessage && (
              <p className="text-xs text-destructive mt-1">{scan.errorMessage}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">
              Policy
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {scan.policy ? (
              <Link
                to={`/policies/${scan.policy.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                {scan.policy.name}
              </Link>
            ) : (
              <span className="text-muted-foreground text-sm">—</span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">
              Region
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <code className="text-sm">{scan.region}</code>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">
              Resources Flagged
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <span className="text-2xl font-bold">{scan.resourceCount}</span>
          </CardContent>
        </Card>
      </div>

      {/* Timing */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-muted-foreground text-xs">Started</div>
              <div>{format(new Date(scan.startedAt), 'MMM d, yyyy HH:mm:ss')}</div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">Finished</div>
              <div>
                {scan.finishedAt ? format(new Date(scan.finishedAt), 'MMM d, yyyy HH:mm:ss') : '—'}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">Duration</div>
              <div>{scan.durationMs != null ? `${scan.durationMs}ms` : '—'}</div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">Provider</div>
              <div>
                <Badge variant="outline">{scan.provider.toUpperCase()}</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resources */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Flagged Resources{' '}
            <span className="text-muted-foreground text-base font-normal">({meta.total})</span>
          </h2>
        </div>

        <Card>
          <CardContent className="p-0">
            {resLoading && resources.length === 0 ? (
              <div className="p-6 space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Resource ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Region</TableHead>
                    <TableHead>Tags</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resources.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs">{r.resourceId}</TableCell>
                      <TableCell className="text-sm">{r.resourceName ?? '—'}</TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                          {r.resourceType}
                        </code>
                      </TableCell>
                      <TableCell className="text-sm">{r.region ?? '—'}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {r.tags &&
                            Object.entries(r.tags)
                              .slice(0, 3)
                              .map(([k, v]) => (
                                <span
                                  key={k}
                                  className="text-xs bg-secondary text-secondary-foreground px-1.5 py-0.5 rounded"
                                >
                                  {k}={v}
                                </span>
                              ))}
                          {r.tags && Object.keys(r.tags).length > 3 && (
                            <span className="text-xs text-muted-foreground">
                              +{Object.keys(r.tags).length - 3} more
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Link
                          to={`/scans/${id}/resources/${r.id}`}
                          className="text-xs text-primary hover:underline flex items-center gap-0.5"
                        >
                          Detail <ChevronRight className="h-3 w-3" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                  {resources.length === 0 && scan.status === 'SUCCESS' && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No resources flagged by this scan.
                      </TableCell>
                    </TableRow>
                  )}
                  {resources.length === 0 &&
                    (scan.status === 'QUEUED' || scan.status === 'RUNNING') && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          Scan in progress…
                        </TableCell>
                      </TableRow>
                    )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page <= 1}
              onClick={() => loadResources(meta.page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {meta.page} of {meta.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page >= meta.totalPages}
              onClick={() => loadResources(meta.page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
