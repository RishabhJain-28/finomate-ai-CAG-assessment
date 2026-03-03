import { Injectable } from '@nestjs/common';

export interface ParsedResource {
  resourceId: string;
  resourceName?: string;
  resourceType: string;
  region: string;
  tags: Record<string, string> | null;
  metadata: any;
}

const ID_CANDIDATES = [
  'InstanceId',
  'VolumeId',
  'SnapshotId',
  'DBSnapshotIdentifier',
  'DBInstanceIdentifier',
  'AllocationId',
  'BucketName',
  'Name',
  'Arn',
  'ARN',
  'id',
  'Id',
  'ResourceId',
];

@Injectable()
export class ResourceParserService {
  parseResources(
    resources: any[],
    context: { resourceType: string; region: string },
  ): ParsedResource[] {
    if (!Array.isArray(resources)) return [];
    return resources.map((r) => this.parseResource(r, context));
  }

  private parseResource(
    resource: any,
    context: { resourceType: string; region: string },
  ): ParsedResource {
    return {
      resourceId: this.extractId(resource),
      resourceName: this.extractName(resource),
      resourceType: context.resourceType,
      region: this.extractRegion(resource, context.region),
      tags: this.extractTags(resource),
      metadata: resource,
    };
  }

  private extractId(resource: any): string {
    for (const key of ID_CANDIDATES) {
      if (resource[key] && typeof resource[key] === 'string') {
        return resource[key];
      }
    }
    return `unknown-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  private extractName(resource: any): string | undefined {
    // Try AWS-style Tags array first
    const tags = resource.Tags || resource.tags;
    if (Array.isArray(tags)) {
      const nameTag = tags.find(
        (t: any) =>
          (t.Key || t.key) === 'Name',
      );
      if (nameTag) return nameTag.Value || nameTag.value;
    } else if (tags && typeof tags === 'object') {
      if (tags.Name) return tags.Name;
    }

    // Fallback to scalar fields
    if (resource.Name && typeof resource.Name === 'string') return resource.Name;
    if (resource.name && typeof resource.name === 'string') return resource.name;

    return undefined;
  }

  private extractRegion(resource: any, fallback: string): string {
    const r =
      resource.Region ||
      resource.region ||
      resource.AWSRegion ||
      resource.awsRegion ||
      resource.NetworkBorderGroup;

    if (r) return r;

    // Derive region from AZ (remove last char)
    const az = resource.AvailabilityZone || resource.availabilityZone;
    if (az && typeof az === 'string' && az.length > 1) {
      return az.slice(0, -1);
    }

    return fallback;
  }

  private extractTags(resource: any): Record<string, string> | null {
    const raw = resource.Tags || resource.tags;
    if (!raw) return null;

    if (Array.isArray(raw)) {
      return raw.reduce((acc: Record<string, string>, tag: any) => {
        const key = tag.Key || tag.key;
        const value = tag.Value ?? tag.value ?? '';
        if (key) acc[String(key)] = String(value);
        return acc;
      }, {});
    }

    if (typeof raw === 'object') {
      return raw as Record<string, string>;
    }

    return null;
  }
}
