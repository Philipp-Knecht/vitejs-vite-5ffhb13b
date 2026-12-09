import type { MeDto, ModelDemandResponse } from '@kaufcheck/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODEL_DEMAND_MAX_ROWS } from '../src/application/model-demand-service';
import type { BuiltApp } from '../src/app';
import { createTestApp, PASTED_LISTING, resetDatabase, TestClient } from './helpers';

describe('model wish list', () => {
  let built: BuiltApp;

  beforeAll(async () => {
    built = await createTestApp({ OPERATOR_EMAILS: ' Betreiber@Example.com , zweite@example.com' });
  });
  beforeEach(() => resetDatabase(built.services.db));
  afterAll(() => built.app.close());

  const operator = async () => {
    const client = new TestClient(built.app);
    await client.register('betreiber@example.com');
    return client;
  };
  const list = async (client: TestClient) =>
    (await client.get('/api/operator/model-demand')).json<ModelDemandResponse>().items;

  it('counts models without knowledge, and nothing about who asked', async () => {
    const demand = built.services.modelDemand;
    demand.record('VW', 'Arteon', 'asked');
    demand.record('Volkswagen', 'arteon', 'searched');
    demand.record('Dacia', 'Bigster', 'asked');
    // With knowledge, an unknown make, free text from a listing: not counted.
    demand.record('VW', 'Golf', 'asked');
    demand.record('Trabant', '601', 'asked');
    demand.record('Dacia', 'Bigster', 'analysed');
    await vi.waitFor(async () => {
      const rows = await built.services.db.modelDemand.findMany({ orderBy: { key: 'asc' } });
      expect(rows.map((row) => [row.key, row.asked, row.searched, row.analysed])).toEqual([
        ['dacia|~bigster', 1, 0, 0],
        ['vw|vw-arteon', 1, 1, 0],
      ]);
    });
    const row = await built.services.db.modelDemand.findUniqueOrThrow({
      where: { key: 'vw|vw-arteon' },
    });
    expect(Object.keys(row).sort()).toEqual([
      'analysed',
      'asked',
      'firstDay',
      'key',
      'lastDay',
      'makeId',
      'model',
      'modelId',
      'searched',
    ]);
    expect(row.firstDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('shows the list to the operator only, most requested first', async () => {
    const demand = built.services.modelDemand;
    await demand.count(
      { key: 'dacia|~bigster', makeId: 'dacia', modelId: null, model: 'Bigster' },
      'asked',
    );
    for (const source of ['asked', 'searched', 'analysed'] as const)
      await demand.count(
        { key: 'vw|vw-arteon', makeId: 'vw', modelId: 'vw-arteon', model: 'Arteon' },
        source,
      );
    // Asked for once, researched since.
    await demand.count(
      { key: 'vw|vw-golf', makeId: 'vw', modelId: 'vw-golf', model: 'Golf' },
      'asked',
    );

    const anonymous = new TestClient(built.app);
    expect((await anonymous.get('/api/operator/model-demand')).statusCode).toBe(404);
    expect((await anonymous.delete('/api/operator/model-demand/vw%7Cvw-arteon')).statusCode).toBe(
      404,
    );
    const visitor = new TestClient(built.app);
    await visitor.register();
    expect((await visitor.get('/api/operator/model-demand')).statusCode).toBe(404);
    expect((await visitor.get('/api/me')).json<MeDto>().operator).toBe(false);

    const client = await operator();
    expect((await client.get('/api/me')).json<MeDto>().operator).toBe(true);
    const response = await client.get('/api/operator/model-demand');
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.json<ModelDemandResponse>().maxRows).toBe(MODEL_DEMAND_MAX_ROWS);
    const items = response.json<ModelDemandResponse>().items;
    expect(items.map((item) => [item.make, item.model, item.total, item.knowledge])).toEqual([
      ['Volkswagen', 'Arteon', 3, false],
      ['Dacia', 'Bigster', 1, false],
      ['Volkswagen', 'Golf', 1, true],
    ]);
    expect(items[0]).toMatchObject({ asked: 1, searched: 1, analysed: 1 });

    expect((await client.delete('/api/operator/model-demand/vw%7Cvw-golf')).statusCode).toBe(204);
    expect((await client.delete('/api/operator/model-demand/vw%7Cvw-golf')).statusCode).toBe(404);
    expect((await list(client)).map((item) => item.key)).toEqual([
      'vw|vw-arteon',
      'dacia|~bigster',
    ]);
  });

  it('adds no models once the list is full; those listed count on', async () => {
    await built.services.db.modelDemand.createMany({
      data: Array.from({ length: MODEL_DEMAND_MAX_ROWS }, (_, index) => ({
        key: `vw|~test ${index}`,
        makeId: 'vw',
        model: `Test ${index}`,
        firstDay: '2026-12-01',
        lastDay: '2026-12-01',
      })),
    });
    const demand = built.services.modelDemand;
    await demand.count(
      { key: 'vw|vw-arteon', makeId: 'vw', modelId: 'vw-arteon', model: 'Arteon' },
      'asked',
    );
    await demand.count(
      { key: 'vw|~test 7', makeId: 'vw', modelId: null, model: 'Test 7' },
      'asked',
    );
    expect(await built.services.db.modelDemand.count()).toBe(MODEL_DEMAND_MAX_ROWS);
    expect(
      await built.services.db.modelDemand.findUnique({ where: { key: 'vw|~test 7' } }),
    ).toMatchObject({ asked: 1 });
  });

  it('counts the model of a checked listing, not of the example', async () => {
    const client = new TestClient(built.app);
    const text = PASTED_LISTING.replaceAll('Golf', 'Arteon');
    expect((await client.post('/api/listings/analyze-text', { text })).statusCode).toBe(201);
    await vi.waitFor(async () =>
      expect(
        await built.services.db.modelDemand.findUnique({ where: { key: 'vw|vw-arteon' } }),
      ).toMatchObject({ analysed: 1, asked: 0 }),
    );
    await client.post('/api/listings/analyze-example', {});
    expect(await built.services.db.modelDemand.count()).toBe(1);
  });
});
