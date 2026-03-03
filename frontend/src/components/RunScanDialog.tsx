import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { policiesApi, scansApi } from '@/lib/api';
import type { Policy } from '@/types';

const AWS_REGIONS = [
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'eu-west-1',
  'eu-west-2',
  'eu-central-1',
  'ap-southeast-1',
  'ap-southeast-2',
  'ap-northeast-1',
];

interface RunScanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefillPolicyId?: string;
}

export function RunScanDialog({ open, onOpenChange, prefillPolicyId }: RunScanDialogProps) {
  const navigate = useNavigate();
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [policyId, setPolicyId] = useState(prefillPolicyId ?? '');
  const [region, setRegion] = useState('us-east-1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      policiesApi.list({ pageSize: 100 }).then((res) => {
        setPolicies(res.data.data);
      });
      if (prefillPolicyId) setPolicyId(prefillPolicyId);
    }
  }, [open, prefillPolicyId]);

  const handleSubmit = async () => {
    if (!policyId || !region) {
      setError('Please select a policy and region.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await scansApi.create({ policyId, region, provider: 'aws', mode: 'mock' });
      const { scanRunId } = res.data;
      onOpenChange(false);
      navigate(`/scans/${scanRunId}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } }; message?: string })
        ?.response?.data?.message ?? (err as { message?: string })?.message ?? 'Unknown error';
      setError(String(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Run a Scan</DialogTitle>
          <DialogDescription>
            Trigger a mock Cloud Custodian evaluation against the selected policy.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="policy-select">Policy</Label>
            <Select value={policyId} onValueChange={setPolicyId}>
              <SelectTrigger id="policy-select">
                <SelectValue placeholder="Select a policy…" />
              </SelectTrigger>
              <SelectContent>
                {policies.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="region-select">AWS Region</Label>
            <Select value={region} onValueChange={setRegion}>
              <SelectTrigger id="region-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AWS_REGIONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Mode</Label>
            <div className="flex h-10 w-full items-center rounded-md border border-input bg-muted px-3 py-2 text-sm text-muted-foreground">
              mock (demo — no cloud credentials required)
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading || !policyId}>
            {loading ? 'Starting…' : 'Run Scan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
