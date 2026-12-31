import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  getAllPlayers,
  getDatasetInfo,
  getPlayerImageCredits,
  getPlayerPools,
  getPlayersByPool,
  listPlayers,
} from '../server/dataset.ts';
import { CricketMatchEngine, GameEngineError } from '../server/gameEngine.ts';
import { RoomManager } from '../server/roomManager.ts';
import type { PlayerRecord } from '../server/types.ts';

test('bundled CricStats T20I dataset contains real players with attribution and null missing stats', () => {
  const info = getDatasetInfo();
  const players = getAllPlayers();
  assert.ok(players.length >= 40, 'Dataset must have at least 40 unique players');
  assert.match(info.sourceUrl, /github\.com\/patilamay\/cricstats/);
  assert.ok(players.some((p) => p.name === 'Virat Kohli' && p.country === 'India'));
  assert.ok(players.some((p) => p.name === 'Babar Azam' && p.country === 'Pakistan'));
  assert.ok(players.some((p) => p.name === 'Jos Buttler' && p.country === 'England'));

  // Missing bowling stats must stay null (never silently converted to 0)
  const babar = players.find((p) => p.name === 'Babar Azam')!;
  assert.equal(babar.stats.bowlingAverage, null);
  assert.equal(babar.stats.stumpings, null);

  const filtered = listPlayers({ country: 'India' });
  assert.ok(filtered.players.length >= 5);
  assert.ok(filtered.players.every((p) => p.country === 'India'));
});

test('server engine validates names, deals 10 unique cards per player, and hides opponent cards', () => {
  const engine = new CricketMatchEngine();

  assert.throws(
    () => engine.createMatch(['Solo']),
    (err: unknown) => err instanceof GameEngineError && err.status === 400,
  );
  assert.throws(
    () => engine.createMatch(['Maya', 'maya']),
    (err: unknown) => err instanceof GameEngineError && err.status === 400,
  );

  const match = engine.createMatch(['Aarav', 'Maya', 'Liam', 'Nadia']);
  assert.equal(match.standings.length, 4);
  for (const p of match.standings) {
    assert.equal(p.remainingCards, 10);
  }

  const handA = engine.getDealtHand(match.matchId, 'p-1');
  const handB = engine.getDealtHand(match.matchId, 'p-2');
  assert.equal(handA.cards.length, 10);
  assert.equal(handB.cards.length, 10);
  assert.equal(
    handA.cards.some((c) => handB.cards.some((b) => b.id === c.id)),
    false,
    'Hands must not share duplicate cards',
  );

  const turn = engine.getTurn(match.matchId);
  assert.equal(turn.opponents.length, 3);
  for (const opponent of turn.opponents) {
    assert.equal('card' in opponent, false);
    assert.equal('stats' in opponent, false);
    assert.equal(opponent.remainingCards, 10);
  }

  const enabled = turn.availableCategories.find((c) => c.enabled);
  assert.ok(enabled);
  const round = engine.playRound(match.matchId, enabled.category);
  const ids = new Set(round.revealedCards.map((c) => c.card.id));
  assert.equal(ids.size, 4, 'All revealed cards must be unique');

  // After Round 1 is played, peeking at dealt hands is rejected
  assert.throws(
    () => engine.getDealtHand(match.matchId, 'p-1'),
    (err: unknown) => err instanceof GameEngineError && err.status === 409,
  );
});

test('server engine completes full match lifecycle through regulation rounds', () => {
  const engine = new CricketMatchEngine();
  let snapshot = engine.createMatch(['Player A', 'Player B']);
  let safety = 0;

  while (snapshot.status !== 'COMPLETED' && safety < 12) {
    safety += 1;
    const turn = engine.getTurn(snapshot.matchId);
    const chosen = turn.availableCategories.find((c) => c.enabled);
    assert.ok(chosen);
    engine.playRound(snapshot.matchId, chosen.category);
    snapshot = engine.continueMatch(snapshot.matchId);
  }

  assert.equal(snapshot.status, 'COMPLETED');
  const result = engine.getResult(snapshot.matchId);
  assert.equal(result.totalRegulationRoundsPlayed, 8);
  assert.ok(result.winners.length >= 1);
});

test('server engine awards joint champions after two tied sudden-death rounds and honors lower-is-better', () => {
  const makeIdenticalPlayer = (id: string, economy: number): PlayerRecord => ({
    id,
    name: `Test ${id}`,
    country: 'India',
    countryCode: 'IND',
    role: 'BOWLER',
    stats: {
      matches: 10,
      innings: 10,
      notOuts: 2,
      runs: 100,
      highestScore: 20,
      highestScoreDisplay: '20',
      battingAverage: 12.5,
      battingStrikeRate: 110,
      hundreds: 0,
      fifties: 0,
      fours: 10,
      sixes: 2,
      wickets: 15,
      bowlingAverage: 20,
      bowlingEconomy: economy,
      bowlingStrikeRate: 16,
      catches: 5,
      stumpings: null,
    },
    metadata: {
      source: 'Test fixture',
      sourceUrl: 'https://example.invalid',
      lastUpdated: '2026-12-21',
    },
  });

  // 20 identical players so every round ties across regulation + both sudden death rounds
  const pool = Array.from({ length: 20 }, (_, i) => makeIdenticalPlayer(`id-${i}`, 7.0));
  const tieEngine = new CricketMatchEngine(() => pool);

  let snap = tieEngine.createMatch(['A', 'B']);
  for (let i = 0; i < 10; i += 1) {
    const res = tieEngine.playRound(snap.matchId, 'BOWLING_ECONOMY');
    assert.equal(res.comparisonDirection, 'LOWER_BETTER');
    assert.equal(res.outcome, 'TIE');
    snap = tieEngine.continueMatch(snap.matchId);
  }

  assert.equal(snap.status, 'COMPLETED');
  const final = tieEngine.getResult(snap.matchId);
  assert.equal(final.isJointChampions, true);
  assert.equal(final.decidedInSuddenDeath, true);
  assert.equal(final.totalSuddenDeathRoundsPlayed, 2);
  assert.equal(final.winners.length, 2);
  assert.equal(final.winners[0].finalScore, 8);
});

test('verified player image metadata is stored separately from cricket stats with full attribution', () => {
  const statsRaw = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'server/data/players.t20i.json'), 'utf8'),
  ) as { players: Array<Record<string, unknown>> };
  assert.equal(
    statsRaw.players.some((p) => 'image' in p || 'imageUrl' in p),
    false,
    'players.t20i.json must remain strictly separate from image metadata',
  );

  const credits = getPlayerImageCredits();
  assert.ok(credits.verifiedImagesCount >= 60, 'Expected at least 60 verified player photos');
  assert.equal(credits.credits.length, credits.verifiedImagesCount);

  for (const item of credits.credits) {
    assert.ok(item.playerId);
    assert.ok(item.imageUrl.startsWith('https://upload.wikimedia.org/'));
    assert.equal(item.imageUrl.includes('?'), false);
    assert.ok(item.sourcePageUrl.startsWith('https://commons.wikimedia.org/'));
    assert.ok(item.photographer.length > 0);
    assert.ok(item.license.length > 0);
    assert.ok(item.attributionText.length > 0);
    assert.equal(item.verified, true);
    assert.ok(item.wikidataId.startsWith('Q'));
    if (item.licenseUrl !== null) {
      assert.ok(item.licenseUrl.startsWith('https://'));
    }
  }
});

test('player pools categorize players accurately and INDIA pool deals 5 unique cards each', () => {
  const pools = getPlayerPools();
  const ids = pools.map((p) => p.id);
  assert.deepEqual(ids, ['ALL', 'ALL_MIX', 'IPL', 'WORLD_CUP', 'INDIA']);

  const indiaPlayers = getPlayersByPool('INDIA');
  assert.equal(indiaPlayers.length, 10);
  assert.ok(indiaPlayers.every((p) => p.country === 'India'));

  const engine = new CricketMatchEngine();
  assert.throws(
    () => engine.createMatch(['A', 'B', 'C'], { poolId: 'INDIA' }),
    (err: unknown) => err instanceof GameEngineError && err.status === 400,
  );

  const match = engine.createMatch(['Aarav', 'Maya'], { poolId: 'INDIA' });
  assert.equal(match.poolId, 'INDIA');
  assert.equal(match.cardsPerPlayer, 5);
  assert.equal(match.maxRegulationRounds, 4);
  assert.equal(match.maxSuddenDeathRounds, 1);
  assert.equal(match.standings[0].remainingCards, 5);
  assert.equal(match.standings[1].remainingCards, 5);

  const filteredIpl = listPlayers({ pool: 'IPL' });
  assert.ok(filteredIpl.total >= 50);
  assert.ok(filteredIpl.players.some((p) => p.name === 'Virat Kohli'));
});

test('RoomManager enforces host auth, unique names, pool changes, and starts real matches', () => {
  const manager = new RoomManager();
  const created = manager.createRoom({ hostName: 'Aarav', poolId: 'IPL', maxPlayers: 4 });
  assert.equal(created.room.code.length, 6);
  assert.equal(created.room.poolId, 'IPL');
  assert.equal(created.room.members.length, 1);

  assert.throws(
    () => manager.joinRoom(created.room.code, 'aarav'),
    (err: unknown) => err instanceof GameEngineError && err.status === 409,
  );

  const joined = manager.joinRoom(created.room.code, 'Maya');
  assert.equal(joined.room.members.length, 2);

  // Non-host cannot switch pool or start match
  assert.throws(
    () => manager.updateRoomPool(created.room.code, joined.seatToken, 'INDIA'),
    (err: unknown) => err instanceof GameEngineError && err.status === 403,
  );
  assert.throws(
    () => manager.startMatch(created.room.code, joined.seatToken),
    (err: unknown) => err instanceof GameEngineError && err.status === 403,
  );

  const updated = manager.updateRoomPool(created.room.code, created.seatToken, 'INDIA');
  assert.equal(updated.poolId, 'INDIA');
  assert.equal(updated.maxPlayers, 2);
  assert.equal(updated.cardsPerPlayer, 5);

  const started = manager.startMatch(created.room.code, created.seatToken);
  assert.equal(started.room.status, 'IN_GAME');
  assert.ok(started.room.matchId);
  assert.equal(started.match.poolId, 'INDIA');
  assert.equal(started.match.standings.length, 2);
});

test('RoomManager supports authenticated live chat with safe GIF validation and broadcast', () => {
  const manager = new RoomManager();
  const created = manager.createRoom({ hostName: 'Aarav', poolId: 'ALL' });
  const joined = manager.joinRoom(created.room.code, 'Maya');

  const received: string[] = [];
  const unsubscribe = manager.subscribe(created.room.code, (event) => {
    if (event.type === 'room:chat') {
      received.push(event.message.id);
    }
  });

  // Unauthenticated token rejected
  assert.throws(
    () => manager.postChatMessage(created.room.code, 'bad-token', { text: 'Hello' }),
    (err: unknown) => err instanceof GameEngineError && err.status === 403,
  );

  // Unsafe javascript: GIF URL rejected
  assert.throws(
    () => manager.postChatMessage(created.room.code, created.seatToken, { gifUrl: 'javascript:alert(1)' }),
    (err: unknown) => err instanceof GameEngineError && err.status === 400,
  );

  // Empty message rejected
  assert.throws(
    () => manager.postChatMessage(created.room.code, created.seatToken, { text: '   ' }),
    (err: unknown) => err instanceof GameEngineError && err.status === 400,
  );

  const msg1 = manager.postChatMessage(created.room.code, created.seatToken, { text: 'Ready to deal!' });
  const msg2 = manager.postChatMessage(created.room.code, joined.seatToken, {
    gifUrl: '/gifs/six.gif',
    gifTitle: 'SIX!',
  });

  unsubscribe();

  assert.equal(msg1.displayName, 'Aarav');
  assert.equal(msg2.displayName, 'Maya');
  assert.equal(msg2.gifUrl, '/gifs/six.gif');
  assert.deepEqual(received, [msg1.id, msg2.id]);
  assert.equal(manager.getChatMessages(created.room.code).length, 2);
});

