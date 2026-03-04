import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Play } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { policiesApi } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/errors';
import type { Policy } from '@/types';

export function PolicyDetail() {
  const { id } = useParams<{ id: string }>();
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (id) {
      policiesApi
        .get(id)
        .then((res) => setPolicy(res.data.data))
        .catch((err) => toast.error(getApiErrorMessage(err)))
        .finally(() => setLoading(false));
    }
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (!policy) {
    return <div className="text-muted-foreground text-center py-16">Policy not found.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <Link
            to="/policies"
            className="text-sm text-muted-foreground flex items-center gap-1 hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" /> Policies
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{policy.name}</h1>
          {policy.description && (
            <p className="text-muted-foreground max-w-2xl">{policy.description}</p>
          )}
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Play className="h-4 w-4 mr-2" />
          Run Scan
        </Button>
      </div>

      {/* Meta */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">{policy.provider.toUpperCase()}</Badge>
        <Badge variant="info">
          <code className="text-xs">{policy.resourceType}</code>
        </Badge>
        <Badge variant={policy.isActive ? 'success' : 'muted'}>
          {policy.isActive ? 'Active' : 'Inactive'}
        </Badge>
      </div>

      <Tabs defaultValue="yaml">
        <TabsList>
          <TabsTrigger value="yaml">Policy YAML</TabsTrigger>
          <TabsTrigger value="runs">Scan History ({policy.scanRuns?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="yaml">
          <Card>
            <CardHeader>
              <CardTitle>YAML Definition</CardTitle>
              <CardDescription>Raw Cloud Custodian policy file</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted rounded-md p-4 text-sm overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed">
                {policy.yamlContent ?? '— YAML not available —'}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="runs">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Started</TableHead>
                    <TableHead>Region</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Resources</TableHead>
                    <TableHead className="text-right">Duration</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(policy.scanRuns ?? []).map((run) => (
                    <TableRow key={run.id}>
                      <TableCell className="text-sm">
                        {format(new Date(run.startedAt), 'MMM d, HH:mm')}
                      </TableCell>
                      <TableCell>
                        <code className="text-xs">{run.region}</code>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={run.status} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {run.resourceCount}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {run.durationMs != null ? `${run.durationMs}ms` : '—'}
                      </TableCell>
                      <TableCell>
                        <Link
                          to={`/scans/${run.id}`}
                          className="text-xs text-primary hover:underline"
                        >
                          View
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(policy.scanRuns?.length ?? 0) === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No scan runs yet. Click &quot;Run Scan&quot; to start one.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <RunScanDialog open={dialogOpen} onOpenChange={setDialogOpen} prefillPolicyId={policy.id} />
    </div>
  );
}
