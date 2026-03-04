import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { AlertTriangle, Activity, Play } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { RunScanDialog } from '@/components/RunScanDialog';
import { overviewApi } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/errors';
import type { Overview } from '@/types';

export function Overview() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const load = (background = false) => {
    if (!background) setLoading(true);
    overviewApi
      .get()
      .then((res) => setData(res.data.data))
      .catch((err) => {
        if (!background) toast.error(getApiErrorMessage(err));
      })
      .finally(() => {
        if (!background) setLoading(false);
      });
  };

  useEffect(() => {
    load(false);
    const interval = setInterval(() => load(true), 10_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
          <p className="text-muted-foreground">Aggregated Cloud Custodian governance results</p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Play className="h-4 w-4 mr-2" />
          Run Scan
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Evaluations</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-3xl font-bold">{data?.totalEvaluations ?? 0}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">Scan runs triggered</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Flagged Resources</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-3xl font-bold text-destructive">
                {data?.totalFlaggedResources ?? 0}
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Resources matching policy conditions
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Evaluations Over Time */}
        <Card>
          <CardHeader>
            <CardTitle>Evaluations Over Time</CardTitle>
            <CardDescription>Successful scan runs per day</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-48" />
            ) : (data?.evaluationsOverTime?.length ?? 0) === 0 ? (
              <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                Run a scan to see data here.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={data?.evaluationsOverTime}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(v) => {
                      try {
                        return format(parseISO(v), 'MMM d');
                      } catch {
                        return v;
                      }
                    }}
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip
                    labelFormatter={(v) => {
                      try {
                        return format(parseISO(String(v)), 'MMM d, yyyy');
                      } catch {
                        return String(v);
                      }
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Breakdown by Resource Type */}
        <Card>
          <CardHeader>
            <CardTitle>By Resource Type</CardTitle>
            <CardDescription>Flagged resource counts per type</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-48" />
            ) : (data?.breakdownByResourceType?.length ?? 0) === 0 ? (
              <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
                No data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data?.breakdownByResourceType}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="resourceType" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Policies Table */}
      <Card>
        <CardHeader>
          <CardTitle>Policies by Flagged Resource Count</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Policy</TableHead>
                  <TableHead className="text-right">Flagged Resources</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.breakdownByPolicy.map((item) => (
                  <TableRow key={item.policyId}>
                    <TableCell>
                      <Link
                        to={`/policies/${item.policyId}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {item.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-mono">{item.count}</TableCell>
                  </TableRow>
                ))}
                {(data?.breakdownByPolicy?.length ?? 0) === 0 && (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground">
                      No data. Run a scan to populate.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <RunScanDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
