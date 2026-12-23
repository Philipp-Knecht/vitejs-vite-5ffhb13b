import { describe, expect, it } from 'vitest';
import { createAiProvider } from '../infrastructure/ai/create-provider';
import { ConfigError, describeConfig, loadConfig } from './env';

const BASE = { DATABASE_URL: 'postgresql://user:pass@localhost:5432/db' };
const PRODUCTION = {
  ...BASE,
  NODE_ENV: 'production',
  PUBLIC_SITE_URL: 'https://kaufcheck.example',
  COOKIE_SECRET: 'x'.repeat(40),
};
/** Everything a paid contract needs besides the Stripe keys. */
const PAYMENT_READY = {
  EMAIL_TRANSPORT: 'smtp',
  SMTP_URL: 'smtps://user:pass@smtp.example:465',
  EMAIL_FROM: 'KaufCheck <noreply@kaufcheck.example>',
  VAT_MODE: 'small_business',
  VITE_IMPRINT_NAME: 'Erika Musterfrau',
  VITE_IMPRINT_ADDRESS: 'Musterstraße 1|12345 Musterstadt',
  VITE_CONTACT_EMAIL: 'kontakt@kaufcheck.example',
  VITE_CONTACT_PHONE: '+49 30 1234567',
};
const STRIPE = {
  STRIPE_SECRET_KEY: 'sk_live_secret',
  STRIPE_WEBHOOK_SECRET: 'whsec_secret',
  STRIPE_PRICE_ID_PRO: 'price_123',
};

describe('loadConfig', () => {
  it('reads ads sold directly from SPONSOR_ADS', () => {
    expect(loadConfig(BASE).sponsorAds).toEqual([]);
    const ad = {
      id: 'autohaus-muster-2026-11',
      advertiser: 'Autohaus Muster GmbH',
      title: 'Gebrauchtwagen in Musterstadt',
      url: 'https://autohaus-muster.example/gebrauchtwagen',
      image: '/sponsors/autohaus-muster.webp',
      imageAlt: 'Autohaus Muster: Hof mit Gebrauchtwagen',
      placements: ['guide_bottom'],
      from: '2026-11-01',
      until: '2026-11-30',
    };
    const config = loadConfig({ ...BASE, SPONSOR_ADS: JSON.stringify([ad]) });
    expect(config.sponsorAds).toEqual([{ ...ad, text: '' }]);
    expect(describeConfig(config).sponsorAds).toBe(1);
    const broken = [
      'not json',
      '{}',
      JSON.stringify([{ ...ad, url: 'http://autohaus-muster.example' }]),
      JSON.stringify([{ ...ad, image: 'https://cdn.example/ad.png' }]),
      JSON.stringify([{ ...ad, imageAlt: undefined }]),
      JSON.stringify([{ ...ad, placements: [] }]),
      JSON.stringify([{ ...ad, placements: ['header'] }]),
      JSON.stringify([{ ...ad, from: '2026-12-01' }]),
      JSON.stringify([{ ...ad, until: '2026-02-30x' }]),
      JSON.stringify([{ ...ad, from: '2026-02-30' }]),
      JSON.stringify([{ ...ad, id: 'Autohaus Muster' }]),
      JSON.stringify([{ ...ad, id: '-muster' }]),
      JSON.stringify([{ ...ad, image: '/sponsors/Muster.PNG' }]),
      JSON.stringify([{ ...ad, extra: true }]),
      JSON.stringify([ad, ad]),
    ];
    for (const value of broken)
      expect(() => loadConfig({ ...BASE, SPONSOR_ADS: value }), value).toThrow(ConfigError);
  });

  it('takes the vehicle history link the same way', () => {
    expect(loadConfig(BASE).affiliateVehicleHistory).toBeNull();
    const config = loadConfig({
      ...BASE,
      AFFILIATE_VEHICLE_HISTORY_URL: 'https://partner.example/history?a=1',
      AFFILIATE_VEHICLE_HISTORY_NAME: 'carVertical',
    });
    expect(config.affiliateVehicleHistory).toEqual({
      url: 'https://partner.example/history?a=1',
      name: 'carVertical',
      vinUrl: null,
    });
    // With a link for listings that name a FIN.
    const withVin = {
      ...BASE,
      AFFILIATE_VEHICLE_HISTORY_URL: 'https://partner.example/history?a=1',
      AFFILIATE_VEHICLE_HISTORY_NAME: 'carVertical',
    };
    expect(
      loadConfig({
        ...withVin,
        AFFILIATE_VEHICLE_HISTORY_VIN_URL: 'https://partner.example/history?a=1&sub3={vin}',
      }).affiliateVehicleHistory?.vinUrl,
    ).toBe('https://partner.example/history?a=1&sub3={vin}');
    for (const vinUrl of [
      'https://partner.example/history?a=1',
      'https://partner.example/history?a={vin}&b={vin}',
      'https://partner.example/{vin}/history',
      'http://partner.example/history?sub3={vin}',
    ])
      expect(
        () => loadConfig({ ...withVin, AFFILIATE_VEHICLE_HISTORY_VIN_URL: vinUrl }),
        vinUrl,
      ).toThrow(/AFFILIATE_VEHICLE_HISTORY_VIN_URL.*\{vin\} exactly once in its query/);
    expect(() =>
      loadConfig({
        ...BASE,
        AFFILIATE_VEHICLE_HISTORY_VIN_URL: 'https://partner.example/history?sub3={vin}',
      }),
    ).toThrow(/needs AFFILIATE_VEHICLE_HISTORY_URL and AFFILIATE_VEHICLE_HISTORY_NAME/);
    expect(describeConfig(config).affiliateVehicleHistory).toBe(true);
    for (const env of [
      { AFFILIATE_VEHICLE_HISTORY_URL: 'https://partner.example/' },
      { AFFILIATE_VEHICLE_HISTORY_NAME: 'carVertical' },
    ])
      expect(() => loadConfig({ ...BASE, ...env })).toThrow(
        'AFFILIATE_VEHICLE_HISTORY_URL and AFFILIATE_VEHICLE_HISTORY_NAME must be set together',
      );
    expect(() =>
      loadConfig({
        ...BASE,
        AFFILIATE_VEHICLE_HISTORY_URL: 'http://partner.example/',
        AFFILIATE_VEHICLE_HISTORY_NAME: 'X',
      }),
    ).toThrow(/AFFILIATE_VEHICLE_HISTORY_URL.*must be an https:\/\/ link without user name/);
    for (const name of ['x'.repeat(101), 'Bericht\u202E'])
      expect(() =>
        loadConfig({
          ...BASE,
          AFFILIATE_VEHICLE_HISTORY_URL: 'https://partner.example/',
          AFFILIATE_VEHICLE_HISTORY_NAME: name,
        }),
      ).toThrow(
        /AFFILIATE_VEHICLE_HISTORY_NAME.*at most 100 characters without control characters/,
      );
    // The insurance link keeps its messages.
    expect(() =>
      loadConfig({ ...BASE, AFFILIATE_CAR_INSURANCE_URL: 'https://partner.example/' }),
    ).toThrow('AFFILIATE_CAR_INSURANCE_URL and AFFILIATE_CAR_INSURANCE_NAME must be set together');
  });

  it('takes an affiliate link only as a plain https link with a name', () => {
    expect(loadConfig(BASE).affiliateCarInsurance).toBeNull();
    const config = loadConfig({
      ...BASE,
      AFFILIATE_CAR_INSURANCE_URL: ' https://partner.example/kfz?pid=123 ',
      AFFILIATE_CAR_INSURANCE_NAME: 'Vergleichsportal (Beispiel GmbH)',
    });
    expect(config.affiliateCarInsurance).toEqual({
      url: 'https://partner.example/kfz?pid=123',
      name: 'Vergleichsportal (Beispiel GmbH)',
    });
    expect(describeConfig(config).affiliateCarInsurance).toBe(true);
    for (const url of [
      'http://partner.example/kfz',
      'javascript:alert(1)',
      'https://user:pass@partner.example/',
      'partner.example/kfz',
      'https://partner.example/k fz',
      'https://partner.example/\u202Ekfz',
    ])
      expect(() =>
        loadConfig({
          ...BASE,
          AFFILIATE_CAR_INSURANCE_URL: url,
          AFFILIATE_CAR_INSURANCE_NAME: 'X',
        }),
      ).toThrow(ConfigError);
    expect(() =>
      loadConfig({ ...BASE, AFFILIATE_CAR_INSURANCE_URL: 'https://partner.example/' }),
    ).toThrow(ConfigError);
    expect(() =>
      loadConfig({
        ...BASE,
        AFFILIATE_CAR_INSURANCE_URL: 'https://partner.example/',
        AFFILIATE_CAR_INSURANCE_NAME: 'x'.repeat(101),
      }),
    ).toThrow(ConfigError);
    expect(() =>
      loadConfig({
        ...BASE,
        AFFILIATE_CAR_INSURANCE_URL: 'https://partner.example/',
        AFFILIATE_CAR_INSURANCE_NAME: 'Portal\u202E',
      }),
    ).toThrow(ConfigError);
    // Kept exactly as given: partner programs forbid changing their links.
    expect(
      loadConfig({
        ...BASE,
        AFFILIATE_CAR_INSURANCE_URL: 'https://partner.example?pid={id}',
        AFFILIATE_CAR_INSURANCE_NAME: 'Portal',
      }).affiliateCarInsurance?.url,
    ).toBe('https://partner.example?pid={id}');
  });

  it('uses safe development defaults', () => {
    const config = loadConfig({ ...BASE, NODE_ENV: 'development' });
    expect(config.fetch.mode).toBe('live');
    expect(config.ai.provider).toBe('none');
    expect(config.stripe).toBeNull();
    expect(config.cookieSecret).toHaveLength(64);
    expect(config.secureCookies).toBe(false);
    expect(config.fetch.userAgent).toBe('KaufCheckBot/1.0 (+http://localhost:5173/bot)');
    expect(config.ai.anthropic.model).toBe('claude-opus-5-5');
    expect(config.ai.anthropic.effort).toBe('medium');
  });

  it('uses fixtures and silent logs in tests', () => {
    const config = loadConfig({ ...BASE, NODE_ENV: 'test' });
    expect(config.fetch.mode).toBe('fixtures');
    expect(config.logLevel).toBe('silent');
  });

  it('disables automatic retrieval by default in production (operator opt-in)', () => {
    const config = loadConfig(PRODUCTION);
    expect(config.fetch.mode).toBe('off');
    expect(config.secureCookies).toBe(true);
    expect(config.serveWeb).toBe(true);
    expect(config.fetch.userAgent).toBe('KaufCheckBot/1.0 (+https://kaufcheck.example/bot)');
  });

  it('keeps the Privatkauf-Begleiter off in production until the operator switches it on', () => {
    expect(loadConfig(PRODUCTION).privateSaleEnabled).toBe(false);
    expect(loadConfig({ ...PRODUCTION, PRIVATE_SALE_ENABLED: 'true' }).privateSaleEnabled).toBe(
      true,
    );
    expect(loadConfig(BASE).privateSaleEnabled).toBe(true);
    expect(loadConfig({ ...BASE, PRIVATE_SALE_ENABLED: 'false' }).privateSaleEnabled).toBe(false);
    expect(describeConfig(loadConfig(PRODUCTION)).privateSale).toBe(false);
  });

  it.each([
    [{ PUBLIC_SITE_URL: undefined }, 'PUBLIC_SITE_URL'],
    [{ COOKIE_SECRET: 'short' }, 'COOKIE_SECRET'],
    [{ AI_PROVIDER: 'mock' }, 'AI_PROVIDER'],
    [{ LISTING_FETCH_MODE: 'fixtures' }, 'LISTING_FETCH_MODE'],
    [{ EMAIL_TRANSPORT: 'console' }, 'EMAIL_TRANSPORT'],
  ])('rejects unsafe production settings (%o)', (override, field) => {
    expect(() => loadConfig({ ...PRODUCTION, ...override })).toThrow(ConfigError);
    expect(() => loadConfig({ ...PRODUCTION, ...override })).toThrow(field);
  });

  it('requires credentials for configured integrations', () => {
    expect(() => loadConfig({ ...BASE, AI_PROVIDER: 'anthropic' })).toThrow('ANTHROPIC_API_KEY');
    expect(() => loadConfig({ ...BASE, AI_PROVIDER: 'openai', OPENAI_API_KEY: 'sk' })).toThrow(
      'OPENAI_MODEL',
    );
    expect(() => loadConfig({ ...BASE, EMAIL_TRANSPORT: 'smtp' })).toThrow('SMTP_URL');
    expect(() => loadConfig({ ...BASE, STRIPE_SECRET_KEY: 'sk_test_x' })).toThrow(
      'must be set together',
    );
    expect(() => loadConfig({})).toThrow('DATABASE_URL');
  });

  it('detects the hosting provider for the privacy policy', () => {
    expect(loadConfig(BASE).hostingProvider).toBeNull();
    expect(loadConfig({ ...BASE, RENDER: 'true' }).hostingProvider).toBe('render');
    expect(loadConfig({ ...BASE, HOSTING_PROVIDER: 'render' }).hostingProvider).toBe('render');
    expect(() => loadConfig({ ...BASE, HOSTING_PROVIDER: 'elsewhere' })).toThrow(ConfigError);
  });

  it('uses the CDN client-address header on Render unless configured otherwise', () => {
    expect(loadConfig(BASE).clientIpHeader).toBeNull();
    expect(loadConfig({ ...BASE, RENDER: 'true' }).clientIpHeader).toBe('cf-connecting-ip');
    expect(loadConfig({ ...BASE, CLIENT_IP_HEADER: 'True-Client-IP' }).clientIpHeader).toBe(
      'true-client-ip',
    );
    expect(() => loadConfig({ ...BASE, CLIENT_IP_HEADER: 'x forwarded' })).toThrow(ConfigError);
  });

  it('parses TRUST_PROXY and allowed origins', () => {
    expect(loadConfig({ ...BASE, TRUST_PROXY: '1' }).trustProxy).toBe(1);
    expect(loadConfig({ ...BASE, TRUST_PROXY: 'true' }).trustProxy).toBe(true);
    expect(loadConfig({ ...BASE, TRUST_PROXY: 'nonsense' }).trustProxy).toBe(false);
    expect(
      loadConfig({ ...BASE, ALLOWED_ORIGINS: 'http://localhost:4173, http://127.0.0.1:5173' })
        .allowedOrigins,
    ).toEqual(['http://localhost:5173', 'http://localhost:4173', 'http://127.0.0.1:5173']);
  });

  it('enables payments only with e-mail, VAT mode and the full operator details', () => {
    const config = loadConfig({ ...PRODUCTION, ...PAYMENT_READY, ...STRIPE });
    expect(config.stripe).toMatchObject({ vatMode: 'small_business', paymentMethods: ['card'] });
    expect(config.operator).toEqual({
      name: 'Erika Musterfrau',
      addressLines: ['Musterstraße 1', '12345 Musterstadt'],
      email: 'kontakt@kaufcheck.example',
      phone: '+49 30 1234567',
    });
    for (const missing of [
      'EMAIL_TRANSPORT',
      'VAT_MODE',
      'VITE_IMPRINT_NAME',
      'VITE_IMPRINT_ADDRESS',
      'VITE_CONTACT_EMAIL',
      'VITE_CONTACT_PHONE',
    ]) {
      const env: Record<string, string> = { ...PRODUCTION, ...PAYMENT_READY, ...STRIPE };
      delete env[missing];
      expect(() => loadConfig(env), missing).toThrow(new RegExp(missing));
    }
    expect(() =>
      loadConfig({
        ...PRODUCTION,
        ...PAYMENT_READY,
        ...STRIPE,
        STRIPE_PAYMENT_METHODS: 'card,bitcoin',
      }),
    ).toThrow(/STRIPE_PAYMENT_METHODS/);
    expect(
      loadConfig({
        ...PRODUCTION,
        ...PAYMENT_READY,
        ...STRIPE,
        STRIPE_PAYMENT_METHODS: 'card, sepa_debit',
      }).stripe?.paymentMethods,
    ).toEqual(['card', 'sepa_debit']);
  });

  it('recognises the e-mail service named in the privacy policy', () => {
    const provider = (smtpUrl: string) =>
      loadConfig({
        ...BASE,
        EMAIL_TRANSPORT: 'smtp',
        SMTP_URL: smtpUrl,
        EMAIL_FROM: 'KaufCheck <noreply@kaufcheck.example>',
      }).email.provider;
    expect(provider('smtp://login:key@smtp-relay.brevo.com:587')).toBe('brevo');
    expect(provider('smtps://me%40gmail.com:app-password@smtp.gmail.com:465')).toBe('gmail');
    expect(provider('smtps://user:pass@smtp.example.com:465')).toBe('other');
    expect(loadConfig({ ...BASE }).email.provider).toBeNull();
  });

  it('never includes secrets in the startup summary', () => {
    const config = loadConfig({
      ...PRODUCTION,
      ...PAYMENT_READY,
      AI_PROVIDER: 'anthropic',
      ANTHROPIC_API_KEY: 'sk-ant-secret-value',
      ...STRIPE,
    });
    const summary = JSON.stringify(describeConfig(config));
    expect(summary).not.toMatch(/secret|sk-ant|whsec|pass@/);
    expect(summary).toContain('"billing":"stripe"');
  });
});

describe('createAiProvider', () => {
  it('creates the configured provider or none', () => {
    expect(createAiProvider(loadConfig({ ...BASE }))).toBeNull();
    expect(createAiProvider(loadConfig({ ...BASE, AI_PROVIDER: 'mock' }))?.isMock).toBe(true);
    const anthropic = createAiProvider(
      loadConfig({ ...BASE, AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-x' }),
    );
    expect(anthropic).toMatchObject({ name: 'anthropic', model: 'claude-opus-5-5', isMock: false });
    const openai = createAiProvider(
      loadConfig({
        ...BASE,
        AI_PROVIDER: 'openai',
        OPENAI_API_KEY: 'sk-x',
        OPENAI_MODEL: 'some-model',
      }),
    );
    expect(openai).toMatchObject({ name: 'openai', model: 'some-model' });
  });
});
