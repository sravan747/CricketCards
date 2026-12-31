import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiClientError, RestApiClient } from '../src/services/apiClient.ts';
import { StatCategory } from '../src/types/api.ts';

test('RestApiClient sends typed POST body to same-origin /api/matches/{id}/rounds', async () => {
  let capturedUrl = '';
  let capturedMethod = '';
  let capturedBody = '';

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedMethod = init?.method ?? 'GET';
    capturedBody = String(init?.body ?? '');
    return new Response(
      JSON.stringify({
        matchId: 'm-1',
        roundNumber: 1,
        selectedCategory: StatCategory.RUNS,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  const client = new RestApiClient('', mockFetch);
  const res = await client.playRound('m-1', StatCategory.RUNS);

  assert.equal(capturedUrl, '/api/matches/m-1/rounds');
  assert.equal(capturedMethod, 'POST');
  assert.deepEqual(JSON.parse(capturedBody), { category: 'RUNS' });
  assert.equal(res.matchId, 'm-1');
});

test('RestApiClient builds query parameters for /api/players', async () => {
  let capturedUrl = '';
  const mockFetch = (async (input: RequestInfo | URL) => {
    capturedUrl = String(input);
    return new Response(
      JSON.stringify({ players: [], countries: [], total: 0 }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  const client = new RestApiClient('', mockFetch);
  await client.getPlayers({ search: 'Kohli', country: 'India' });

  assert.equal(capturedUrl, '/api/players?search=Kohli&country=India');
});

test('RestApiClient surfaces server validation errors with fieldErrors', async () => {
  const mockFetch = (async () => {
    return new Response(
      JSON.stringify({
        error: 'VALIDATION_ERROR',
        message: 'Participant names must be unique.',
        status: 400,
        timestamp: '2026-12-31T00:00:00Z',
        path: '/api/matches',
        fieldErrors: { participantNames: 'Duplicate name.' },
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  const client = new RestApiClient('', mockFetch);

  await assert.rejects(
    () => client.createMatch({ participantNames: ['Maya', 'Maya'] }),
    (err: unknown) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.status, 400);
      assert.equal(err.errorCode, 'VALIDATION_ERROR');
      assert.equal(err.message, 'Participant names must be unique.');
      assert.equal(err.fieldErrors?.participantNames, 'Duplicate name.');
      assert.equal(err.isNetworkError, false);
      return true;
    },
  );
});

test('RestApiClient surfaces network errors cleanly', async () => {
  const mockFetch = (async () => {
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;

  const client = new RestApiClient('', mockFetch);

  await assert.rejects(
    () => client.getHealth(),
    (err: unknown) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.status, 0);
      assert.equal(err.errorCode, 'NETWORK_ERROR');
      assert.equal(err.isNetworkError, true);
      return true;
    },
  );
});
