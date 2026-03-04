import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { spawn } from 'child_process';
import * as yaml from 'js-yaml';
import { ENV, DEFAULTS, CUSTODIAN_TMPDIR_PREFIX } from '../../common/constants';

@Injectable()
export class CustodianExecutorService {
  private readonly logger = new Logger(CustodianExecutorService.name);
  private readonly TIMEOUT_MS = DEFAULTS.CUSTODIAN_TIMEOUT_MS;

  async execute(policySlug: string, region: string): Promise<any[]> {
    const policiesDir = process.env[ENV.POLICIES_DIR] || path.join(process.cwd(), '..', 'policies');
    const policyFile = path.join(policiesDir, `${policySlug}.yml`);

    if (!fs.existsSync(policyFile)) {
      throw new Error(`Policy file not found: ${policyFile}`);
    }

    // Custodian names the output dir after the policy YAML `name:` field, not the filename
    const yamlContent = fs.readFileSync(policyFile, 'utf8');
    const parsed: any = yaml.load(yamlContent);
    const policyName: string = parsed?.policies?.[0]?.name ?? policySlug;

    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), CUSTODIAN_TMPDIR_PREFIX));
    try {
      await this.runCustodian(policyFile, outDir, region);
      return this.readResults(outDir, policyName);
    } finally {
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  }

  private runCustodian(policyFile: string, outDir: string, region: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const args = ['run', '--output-dir', outDir, '--region', region, policyFile];

      // Strip empty-string env vars — docker-compose passes unset vars as ""
      // which causes botocore ProfileNotFound errors for AWS_PROFILE="" etc.
      const env = Object.fromEntries(
        Object.entries(process.env).filter(([, v]) => v !== ''),
      ) as NodeJS.ProcessEnv;

      let proc: ReturnType<typeof spawn>;
      try {
        proc = spawn('custodian', args, { env });
      } catch (err: any) {
        if (err.code === 'ENOENT') {
          return reject(
            new Error(
              'custodian binary not found. Build with INSTALL_CUSTODIAN=true or install c7n.',
            ),
          );
        }
        return reject(err);
      }

      // Collect output so failures include the actual custodian error message
      const stderrChunks: Buffer[] = [];
      const stdoutChunks: Buffer[] = [];
      proc.stderr?.on('data', (chunk) => stderrChunks.push(chunk));
      proc.stdout?.on('data', (chunk) => stdoutChunks.push(chunk));

      const timer = setTimeout(() => {
        proc.kill('SIGTERM');
        reject(new Error(`custodian timed out after ${this.TIMEOUT_MS}ms`));
      }, this.TIMEOUT_MS);

      proc.on('error', (err: any) => {
        clearTimeout(timer);
        if (err.code === 'ENOENT') {
          reject(
            new Error(
              'custodian binary not found. Build with INSTALL_CUSTODIAN=true or install c7n.',
            ),
          );
        } else {
          reject(err);
        }
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0) {
          const stdout = Buffer.concat(stdoutChunks).toString().trim();
          if (stdout) this.logger.log(`custodian stdout:\n${stdout}`);
          resolve();
        } else {
          const stderr = Buffer.concat(stderrChunks).toString().trim();
          const stdout = Buffer.concat(stdoutChunks).toString().trim();
          const detail = stderr || stdout || '(no output captured)';
          this.logger.error(`custodian stderr:\n${detail}`);
          reject(new Error(`custodian exited with code ${code}: ${detail}`));
        }
      });
    });
  }

  private readResults(outDir: string, policyName: string): any[] {
    const resourcesFile = path.join(outDir, policyName, 'resources.json');
    if (!fs.existsSync(resourcesFile)) {
      this.logger.warn(`No resources.json at ${resourcesFile} — 0 resources flagged`);
      return [];
    }
    return JSON.parse(fs.readFileSync(resourcesFile, 'utf8'));
  }
}
