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
import { policiesApi, scansApi, capabilitiesApi } from '@/lib/api';
import type { Policy, Capabilities } from '@/types';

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
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [policyId, setPolicyId] = useState(prefillPolicyId ?? '');
  const [region, setRegion] = useState('us-east-1');
  const [mode, setMode] = useState<'mock' | 'real'>('mock');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      policiesApi.list({ pageSize: 100 }).then((res) => {
        setPolicies(res.data.data);
      });
      capabilitiesApi.get().then((res) => {
        setCapabilities(res.data);
        // Reset to mock if real is no longer available
        if (!res.data.realMode) setMode('mock');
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
      const res = await scansApi.create({ policyId, region, provider: 'aws', mode });
      const { scanRunId } = res.data;
      onOpenChange(false);
      navigate(`/scans/${scanRunId}`);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ??
        (err as { message?: string })?.message ??
        'Unknown error';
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
            Trigger a Cloud Custodian evaluation against the selected policy.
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
            <Label htmlFor="mode-select">Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as 'mock' | 'real')}>
              <SelectTrigger id="mode-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mock">Mock (demo — no credentials required)</SelectItem>
                <SelectItem value="real" disabled={!capabilities?.realMode}>
                  Real (runs Cloud Custodian
                  {!capabilities?.realMode ? ' — credentials not detected' : ''})
                </SelectItem>
              </SelectContent>
            </Select>
            {!capabilities?.realMode && (
              <p className="text-xs text-muted-foreground">
                Real mode requires <code>AWS_ACCESS_KEY_ID</code> +{' '}
                <code>AWS_SECRET_ACCESS_KEY</code> (or <code>AWS_PROFILE</code>) in the server
                environment. See <code>docker-compose.override.yml.example</code>.
              </p>
            )}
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
