import type { AppConfig } from './config';
import type { CustomerRow } from './database/repositories/customers';
import type { SessionRow } from './database/repositories/auth';
import type { Env } from './env';

export type AppBindings = {
  Bindings: Env;
  Variables: {
    config: AppConfig;
    requestId: string;
    customer: CustomerRow;
    session: SessionRow;
  };
};
