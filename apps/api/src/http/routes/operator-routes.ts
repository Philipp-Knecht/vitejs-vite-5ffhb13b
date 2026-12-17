import type {
  ModelDemandPruneResponse,
  ModelDemandResponse,
  OperatorStatsResponse,
} from '@kaufcheck/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Actor } from '../../application/actor';
import { MODEL_DEMAND_MAX_FREE_TEXT_ROWS } from '../../application/model-demand-service';
import type { Services } from '../../container';
import { AppError } from '../../lib/errors';

/** The account is one of the operator's (`OPERATOR_EMAILS`). */
export function isOperator(actor: Actor, operatorEmails: readonly string[]): boolean {
  return actor.email !== null && operatorEmails.includes(actor.email.toLowerCase());
}

/** The operator's pages; to everyone else they do not exist. */
export function operatorRoutes(app: FastifyInstance, services: Services): void {
  const { modelDemand, operatorStats, config } = services;
  const operatorOnly = (request: FastifyRequest): Promise<void> =>
    isOperator(request.actor, config.operatorEmails)
      ? Promise.resolve()
      : Promise.reject(new AppError('NOT_FOUND'));

  app.get(
    '/api/operator/model-demand',
    { preHandler: operatorOnly },
    async (_request, reply): Promise<ModelDemandResponse> => {
      reply.header('cache-control', 'private, no-store');
      return { items: await modelDemand.list(), maxFreeText: MODEL_DEMAND_MAX_FREE_TEXT_ROWS };
    },
  );

  // Before `/:key` only for readability: a POST never matches the DELETE route.
  app.post(
    '/api/operator/model-demand/prune',
    { preHandler: operatorOnly },
    async (): Promise<ModelDemandPruneResponse> => ({ removed: await modelDemand.prune() }),
  );

  app.delete<{ Params: { key: string } }>(
    '/api/operator/model-demand/:key',
    { preHandler: operatorOnly },
    async (request, reply) => {
      await modelDemand.remove(request.params.key);
      return reply.status(204).send();
    },
  );

  app.get(
    '/api/operator/stats',
    { preHandler: operatorOnly },
    async (_request, reply): Promise<OperatorStatsResponse> => {
      reply.header('cache-control', 'private, no-store');
      return operatorStats.weekly();
    },
  );
}
