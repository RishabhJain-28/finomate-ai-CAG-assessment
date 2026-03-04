import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Play, Zap } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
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
import { RunScanDialog } from '@/components/RunScanDialog';
import { policiesApi } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/errors';
import type { Policy } from '@/types';

export function Policies() {
  const navigate = useNavigate();
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [prefillId, setPrefillId] = useState<string | undefined>();
  const [runAllMode, setRunAllMode] = useState(false);

  useEffect(() => {
    policiesApi
      .list({ pageSize: 100 })
      .then((res) => setPolicies(res.data.data))
      .catch((err) => toast.error(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const openRunDialog = (id: string) => {
    setPrefillId(id);
    setRunAllMode(false);
    setDialogOpen(true);
  };

  const openRunAllDialog = () => {
    setPrefillId(undefined);
    setRunAllMode(true);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Policies</h1>
          <p className="text-muted-foreground">
            Cloud Custodian governance policies loaded from YAML
          </p>
        </div>
        <Button onClick={openRunAllDialog} disabled={loading || policies.length === 0}>
          <Zap className="h-4 w-4 mr-2" />
          Run All
        </Button>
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
                  <TableHead>Name</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Resource Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Runs</TableHead>
                  <TableHead className="w-32" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((policy) => (
                  <TableRow key={policy.id}>
                    <TableCell>
                      <div>
                        <Link
                          to={`/policies/${policy.id}`}
                          className="font-medium text-primary hover:underline flex items-center gap-1"
                        >
                          {policy.name}
                          <ChevronRight className="h-3 w-3" />
                        </Link>
                        {policy.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 max-w-sm">
                            {policy.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{policy.provider.toUpperCase()}</Badge>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {policy.resourceType}
                      </code>
                    </TableCell>
                    <TableCell>
                      <Badge variant={policy.isActive ? 'success' : 'muted'}>
                        {policy.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {policy._count?.scanRuns ?? 0}
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => openRunDialog(policy.id)}>
                        <Play className="h-3 w-3 mr-1.5" />
                        Run Scan
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {policies.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      No policies found. Ensure the backend seeded YAML files correctly.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <RunScanDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        prefillPolicyId={prefillId}
        defaultRunAll={runAllMode}
        onSuccess={(scanRunId) => navigate(scanRunId ? `/scans/${scanRunId}` : '/scans')}
      />
    </div>
  );
}
