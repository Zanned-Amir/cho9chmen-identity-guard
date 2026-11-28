import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('DebugLogger');

  use(req: Request, res: Response, next: NextFunction) {
    if (process.env.NODE_ENV === 'production') {
      return next();
    }
    const { method, originalUrl, body, query, headers } = req;

    this.logger.debug(`🚀 [${method}] ${originalUrl}`);
    this.logger.debug(`Body:    ${JSON.stringify(body, null, 2)}`);
    this.logger.debug(`Query:   ${JSON.stringify(query, null, 2)}`);
    this.logger.debug(`parameters:   ${JSON.stringify(req.params, null, 2)}`);

    next();
  }
}
