import { randomUUID } from 'crypto';
import type { Logger } from 'pino';
import pinoHttp from 'pino-http';

/** Explicit allowlist: never serialize headers, URLs, bodies or error messages. */
export function privateHttpLogger(logger: Logger) {
  return pinoHttp({
    logger,
    wrapSerializers: false,
    genReqId: (_req, res) => {
      const id = randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    serializers: {
      req: (req) => ({ id: req.id, method: req.method }),
      res: (res) => ({ statusCode: res.statusCode }),
      err: () => ({ type: 'HttpRequestError' }),
    },
    customSuccessMessage: () => 'request completed',
    customErrorMessage: () => 'request failed',
  });
}
