import { PrivateSaleCreateSchema, PrivateSaleInviteTokenSchema } from '@kaufcheck/shared';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { Services } from '../../container';
import { parseInput } from '../errors';

/** The guest's access token; each sale's cookie is only sent to that sale's API paths. */
export const SALE_COOKIE = 'kc_sale';
/** Longer than a sale can live; the server deletes the sale itself (see maintenance). */
const SALE_COOKIE_MAX_AGE_S = 180 * 24 * 60 * 60;

/** Privatkauf-Begleiter. Without PRIVATE_SALE_ENABLED the routes do not exist. */
export function privateSaleRoutes(app: FastifyInstance, services: Services): void {
  const { privateSales, config } = services;
  if (!config.privateSaleEnabled) return;

  const cookieFor = (id: string) => ({
    path: `/api/sales/${id}`,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: config.secureCookies,
  });
  const setGuestCookie = (reply: FastifyReply, id: string, token: string) =>
    reply.setCookie(SALE_COOKIE, token, { ...cookieFor(id), maxAge: SALE_COOKIE_MAX_AGE_S });
  const limit = { rateLimit: { max: 20, timeWindow: '1 minute' } };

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
    const { id, guestToken } = await privateSales.acceptInvite(request.actor, token);
    setGuestCookie(reply, id, guestToken);
    return { id };
  });

  app.get<{ Params: { id: string } }>('/api/sales/:id', async (request, reply) => {
    const { id } = request.params;
    const token = request.cookies[SALE_COOKIE];
    const { sale, access } = await privateSales.get(request.actor, id, token);
    // Keeps the guest's cookie alive as long as the guest comes back.
    if (access === 'guest' && token) setGuestCookie(reply, sale.id, token);
    return sale;
  });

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
