import { Injectable } from '@nestjs/common';

@Injectable()
export class CapabilitiesService {
  getCapabilities() {
    const awsCredentialsPresent = !!(
      (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) ||
      process.env.AWS_PROFILE
    );

    return {
      mockMode: true,
      realMode: awsCredentialsPresent,
      awsCredentialsPresent,
    };
  }
}
