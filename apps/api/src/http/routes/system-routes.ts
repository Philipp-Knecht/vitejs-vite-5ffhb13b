import {
  AnalyticsEventRequestSchema,
  isValidConceptEvent,
  SERVER_ANALYTICS_EVENTS,
  type PublicConfig,
} from '@kaufcheck/shared';
import type { FastifyInstance } from 'fastify';
import { AnalyticsService } from '../../application/analytics-service';
import type { AppConfig } from '../../config/env';
import type { Services } from '../../container';
import { AppError } from '../../lib/errors';
import { adsTxt } from '../ads';
import { parseInput } from '../errors';

export function systemRoutes(app: FastifyInstance, services: Services): void {
  const { config, db, plans, enricher, billing, auth, analytics, contracts, sponsorAds } = services;

  app.get('/api/health', { config: { rateLimit: false } }, async (_request, reply) => {
    try {
      await db.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'ok' };
    } catch {
      return reply.status(503).send({ status: 'degraded', database: 'unavailable' });
    }
  });

  app.get('/api/config', async (_request, reply): Promise<PublicConfig> => {
    reply.header('cache-control', 'public, max-age=60');
    const offer = contracts.ordersPossible ? await billing.getOffer() : null;
    return {
      features: {
        urlRetrieval: services.retriever.mode !== 'off',
        retrievablePlatforms: [...services.retriever.platforms],
        listingPhotos: config.showListingPhotos,
        ai: enricher !== null,
        aiProvider: realAiProvider(config.ai.provider, enricher?.isMock ?? true),
        aiIsMock: enricher?.isMock ?? false,
        // Photos only come with retrieved listings; pasted text has none.
        photoAnalysis: services.photoAnalysisAvailable,
        billing: offer !== null,
        passwordReset: auth.passwordResetEnabled,
        reminders: services.reminders.available,
        analytics: analytics.isEnabled,
        privateSale: config.privateSaleEnabled,
        chat: services.chat
          ? {
              isMock: services.chat.model.isMock,
              dailyFree: config.chat.dailyFree,
              dailyPro: config.chat.dailyPro,
              // The scripted model does not search.
              webSearch: config.chat.webSearch && !services.chat.model.isMock,
            }
          : null,
      },
      plans,
      pro: { offer },
      ads: config.adsense?.slot
        ? { client: config.adsense.client, slot: config.adsense.slot }
        : null,
      sponsors: { configured: sponsorAds.configured, placements: sponsorAds.placements() },
      affiliates: {
        carInsurance: config.affiliateCarInsurance,
        vehicleHistory: config.affiliateVehicleHistory,
      },
      privacy: {
        hosting: config.hostingProvider,
        anonymousRetentionDays: config.anonRetentionDays,
        emailProvider: services.email.enabled ? config.email.provider : null,
      },
    };
  });

  // Authorised sellers for AdSense; with a public-suffix host it belongs on this subdomain.
  app.get('/ads.txt', async (_request, reply) => {
    if (!config.adsense) {
      return reply.status(404).type('text/plain; charset=utf-8').send('Nicht gefunden');
    }
    reply.header('cache-control', 'public, max-age=3600');
    return reply.type('text/plain; charset=utf-8').send(adsTxt(config.adsense.client));
  });

  app.post(
    '/api/events',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!analytics.isEnabled) return reply.status(204).send();
      const raw = (request.body ?? {}) as { name?: unknown; props?: Record<string, unknown> };
      const body = parseInput(AnalyticsEventRequestSchema, {
        name: raw.name,
        props: AnalyticsService.sanitize(raw.props),
      });
      // Server-side events are counted where they happen, never on a client's word; a test page
      // event must name a test page and a known channel.
      if (!SERVER_ANALYTICS_EVENTS.has(body.name) && isValidConceptEvent(body.name, body.props)) {
        analytics.track(body.name, body.props, request.actor);
      }
      return reply.status(204).send();
    },
  );

  app.post('/api/billing/portal', async (request) => {
    const { actor } = request;
    if (!actor.userId) throw new AppError('UNAUTHENTICATED');
    return billing.createPortalSession({
      userId: actor.userId,
      returnUrl: `${config.publicSiteUrl}/konto`,
    });
  });

  // Stripe needs the raw body to verify the signature.
  app.register((scope, _options, done) => {
    scope.addContentTypeParser(
      'application/json',
      { parseAs: 'buffer', bodyLimit: 1024 * 1024 },
      (_request, body, parsed) => {
        parsed(null, body);
      },
    );
    scope.post('/api/billing/webhook', { config: { rateLimit: false } }, async (request, reply) => {
      const signature = request.headers['stripe-signature'];
      await billing.handleWebhook(
        request.body as Buffer,
        typeof signature === 'string' ? signature : undefined,
        contracts,
      );
      return reply.status(200).send({ received: true });
    });
    done();
  });
}

function realAiProvider(
  provider: AppConfig['ai']['provider'],
  isMock: boolean,
): 'anthropic' | 'openai' | null {
  return !isMock && (provider === 'anthropic' || provider === 'openai') ? provider : null;
}
