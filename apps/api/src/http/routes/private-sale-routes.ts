import {
  BuyerHandoverSchema,
  PrivateSaleAskedSchema,
  PrivateSaleBuyerPartSchema,
  PrivateSaleCreateSchema,
  PrivateSaleInviteTokenSchema,
  PrivateSaleRepliesSchema,
  PrivateSaleSellerPartSchema,
  saleChecklistToggleSchema,
  SellerHandoverSchema,
} from '@kaufcheck/shared';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { Services } from '../../container';
import { isAppError } from '../../lib/errors';
import { isUuid } from '../../repositories/analysis-repository';
import { parseInput } from '../errors';

/** The guest's access token; each sale's cookie is only sent to that sale's API paths. */
export const SALE_COOKIE = 'kc_sale';
/** The cookie ends a day after the sale is deleted (clocks may differ a little). */
const COOKIE_GRACE_MS = 24 * 60 * 60 * 1000;

/** Privatkauf-Begleiter. Without PRIVATE_SALE_ENABLED the routes do not exist. */
export function privateSaleRoutes(app: FastifyInstance, services: Services): void {
  const { privateSales, config } = services;
  if (!config.privateSaleEnabled) return;

  // The answers carry both sides' details: never into a shared or the browser's disk cache.
  app.addHook('onRequest', async (request, reply) => {
    // By the route, not the address: a query string or an encoded path changes nothing.
    if (request.routeOptions.url?.startsWith('/api/sales'))
      reply.header('cache-control', 'private, no-store');
  });

  const cookieFor = (id: string) => ({
    path: `/api/sales/${id}`,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.secureCookies,
  });
  // Never longer than the sale lives: renewed with its deletion date on every visit.
  const setGuestCookie = (reply: FastifyReply, id: string, token: string, deleteAt: Date) =>
    reply.setCookie(SALE_COOKIE, token, {
      ...cookieFor(id),
      expires: new Date(deleteAt.getTime() + COOKIE_GRACE_MS),
    });
  const limit = { rateLimit: { max: 20, timeWindow: '1 minute' } };
  /** The sale was deleted or the guest removed: the cookie has no use any more. */
  const clearIfGone = (
    reply: FastifyReply,
    id: string,
    token: string | undefined,
    error: unknown,
  ) => {
    if (token && isUuid(id) && isAppError(error) && error.code === 'NOT_FOUND')
      reply.clearCookie(SALE_COOKIE, cookieFor(id));
  };

  app.get('/api/sales', async (request) => privateSales.list(request.actor));

  app.post('/api/sales', { config: limit }, async (request, reply) => {
    const body = parseInput(PrivateSaleCreateSchema, request.body);
    return reply.status(201).send(await privateSales.create(request.actor, body));
  });

  app.post('/api/sales/invitations/preview', { config: limit }, async (request) => {
    const { token } = parseInput(PrivateSaleInviteTokenSchema, request.body);
    return privateSales.previewInvite(request.actor, token);
  });

  app.post('/api/sales/invitations/accept', { config: limit }, async (request, reply) => {
    const { token } = parseInput(PrivateSaleInviteTokenSchema, request.body);
    const { id, guestToken, deleteAt } = await privateSales.acceptInvite(request.actor, token);
    setGuestCookie(reply, id, guestToken, deleteAt);
    return { id };
  });

  app.get<{ Params: { id: string } }>('/api/sales/:id', async (request, reply) => {
    const { id } = request.params;
    const token = request.cookies[SALE_COOKIE];
    try {
      const { sale, access } = await privateSales.get(request.actor, id, token);
      if (access === 'guest' && token)
        setGuestCookie(reply, sale.id, token, new Date(sale.deleteAt));
      return sale;
    } catch (error) {
      clearIfGone(reply, id, token, error);
      throw error;
    }
  });

  // Each side saves its own part of the contract.
  app.put<{ Params: { id: string } }>(
    '/api/sales/:id/part',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { id } = request.params;
      const token = request.cookies[SALE_COOKIE];
      try {
        const { sale, access } = await privateSales.savePart(request.actor, id, token, (side) =>
          side === 'seller'
            ? parseInput(PrivateSaleSellerPartSchema, request.body)
            : parseInput(PrivateSaleBuyerPartSchema, request.body),
        );
        if (access === 'guest' && token)
          setGuestCookie(reply, sale.id, token, new Date(sale.deleteAt));
        return sale;
      } catch (error) {
        clearIfGone(reply, id, token, error);
        throw error;
      }
    },
  );

  // The buyer saves which questions to ask, the seller the answers.
  app.put<{ Params: { id: string } }>(
    '/api/sales/:id/questions',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { id } = request.params;
      const token = request.cookies[SALE_COOKIE];
      try {
        const { sale, access } = await privateSales.saveQuestions(
          request.actor,
          id,
          token,
          (side) =>
            side === 'buyer'
              ? parseInput(PrivateSaleAskedSchema, request.body)
              : parseInput(PrivateSaleRepliesSchema, request.body),
        );
        if (access === 'guest' && token)
          setGuestCookie(reply, sale.id, token, new Date(sale.deleteAt));
        return sale;
      } catch (error) {
        clearIfGone(reply, id, token, error);
        throw error;
      }
    },
  );

  // The seller enters the handover, the buyer confirms it; that completes the sale.
  app.put<{ Params: { id: string } }>(
    '/api/sales/:id/handover',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { id } = request.params;
      const token = request.cookies[SALE_COOKIE];
      try {
        const { sale, access } = await privateSales.saveHandover(
          request.actor,
          id,
          token,
          (side) => {
            if (side === 'seller')
              return { seller: parseInput(SellerHandoverSchema, request.body) };
            const { version, note } = parseInput(BuyerHandoverSchema, request.body);
            return { buyer: { version, note } };
          },
        );
        if (access === 'guest' && token)
          setGuestCookie(reply, sale.id, token, new Date(sale.deleteAt));
        return sale;
      } catch (error) {
        clearIfGone(reply, id, token, error);
        throw error;
      }
    },
  );

  // The seller takes the handover entries back, e.g. when the money is not there after all.
  app.delete<{ Params: { id: string } }>(
    '/api/sales/:id/handover',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { id } = request.params;
      const token = request.cookies[SALE_COOKIE];
      try {
        const { sale, access } = await privateSales.withdrawHandover(request.actor, id, token);
        if (access === 'guest' && token)
          setGuestCookie(reply, sale.id, token, new Date(sale.deleteAt));
        return sale;
      } catch (error) {
        clearIfGone(reply, id, token, error);
        throw error;
      }
    },
  );

  // After the handover each side ticks off its steps, one at a time.
  app.put<{ Params: { id: string } }>(
    '/api/sales/:id/checklist',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { id } = request.params;
      const token = request.cookies[SALE_COOKIE];
      try {
        const { sale, access } = await privateSales.saveChecklist(
          request.actor,
          id,
          token,
          (side) => parseInput(saleChecklistToggleSchema(side), request.body),
        );
        if (access === 'guest' && token)
          setGuestCookie(reply, sale.id, token, new Date(sale.deleteAt));
        return sale;
      } catch (error) {
        clearIfGone(reply, id, token, error);
        throw error;
      }
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/sales/:id/invite',
    { config: limit },
    async (request) => privateSales.invite(request.actor, request.params.id),
  );

  app.delete<{ Params: { id: string } }>('/api/sales/:id/guest', async (request, reply) => {
    const { id } = request.params;
    const access = await privateSales.removeGuest(request.actor, id, request.cookies[SALE_COOKIE]);
    if (access === 'guest') reply.clearCookie(SALE_COOKIE, cookieFor(id));
    return reply.status(204).send();
  });

  app.delete<{ Params: { id: string } }>('/api/sales/:id', async (request, reply) => {
    await privateSales.remove(request.actor, request.params.id, request.cookies[SALE_COOKIE]);
    return reply.status(204).send();
  });
}
