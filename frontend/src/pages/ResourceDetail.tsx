import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/StatusBadge';
import { scansApi } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/errors';
import type { ScanResource } from '@/types';

export function ResourceDetail() {
  const { scanId, resourceId } = useParams<{ scanId: string; resourceId: string }>();
  const [resource, setResource] = useState<ScanResource | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (scanId && resourceId) {
      scansApi
        .getResource(scanId, resourceId)
        .then((res) => setResource(res.data.data))
        .catch((err) => toast.error(getApiErrorMessage(err)))
        .finally(() => setLoading(false));
    }
  }, [scanId, resourceId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!resource) {
    return <div className="text-muted-foreground text-center py-16">Resource not found.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          to={`/scans/${scanId}`}
          className="text-sm text-muted-foreground flex items-center gap-1 hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-3 w-3" /> Back to Scan
        </Link>
        <h1 className="text-xl font-bold tracking-tight font-mono">{resource.resourceId}</h1>
        {resource.resourceName && <p className="text-muted-foreground">{resource.resourceName}</p>}
      </div>

      {/* Meta grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">
              Resource Type
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <code className="bg-muted px-2 py-1 rounded text-sm">{resource.resourceType}</code>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">
              Region
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <code className="text-sm">{resource.region ?? '—'}</code>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground uppercase tracking-wide">
              Flagged At
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <span className="text-sm">
              {format(new Date(resource.createdAt), 'MMM d, yyyy HH:mm:ss')}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* References */}
      {resource.scanRun && (
        <Card>
          <CardHeader>
            <CardTitle>Scan Context</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground w-24">Scan Run:</span>
              <Link
                to={`/scans/${resource.scanRunId}`}
                className="font-mono text-primary hover:underline"
              >
                {resource.scanRunId.slice(0, 8)}…
              </Link>
              <StatusBadge status={resource.scanRun.status} />
            </div>
            {resource.scanRun.policy && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground w-24">Policy:</span>
                <Link
                  to={`/policies/${resource.scanRun.policy.id}`}
                  className="text-primary hover:underline"
                >
                  {resource.scanRun.policy.name}
                </Link>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground w-24">Region:</span>
              <code>{resource.scanRun.region}</code>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tags */}
      {resource.tags && Object.keys(resource.tags).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Tags</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Object.entries(resource.tags).map(([k, v]) => (
                <Badge key={k} variant="secondary" className="font-mono text-xs">
                  {k} = {v}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Raw Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Raw Metadata</CardTitle>
          <CardDescription>
            Full Cloud Custodian resource object — useful for writing or refining policies
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="bg-muted rounded-md p-4 text-xs overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed max-h-[32rem] overflow-y-auto">
            {JSON.stringify(resource.metadata, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
