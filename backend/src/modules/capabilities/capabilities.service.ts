import { Injectable } from '@nestjs/common';
import { ENV } from '../../common/constants';

@Injectable()
export class CapabilitiesService {
  getCapabilities() {
    const awsCredentialsPresent = !!(
      (process.env[ENV.AWS_ACCESS_KEY_ID] && process.env[ENV.AWS_SECRET_ACCESS_KEY]) ||
      process.env[ENV.AWS_PROFILE]
    );

    return {
      mockMode: true,
      realMode: awsCredentialsPresent,
      awsCredentialsPresent,
    };
  }
}
