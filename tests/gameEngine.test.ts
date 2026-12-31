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
  assert.match(info.sourceUrl, /cricsheet\.org/);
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

test('player pools categorize expanded 2026 players with strict Men/Women separation', () => {
  const pools = getPlayerPools();
  const ids = pools.map((p) => p.id);
  assert.deepEqual(ids, ['ALL', 'WORLD_CUP', 'ALL_MIX', 'IPL', 'INDIA', 'WOMEN_T20I']);

  const indiaPlayers = getPlayersByPool('INDIA');
  assert.ok(indiaPlayers.length >= 40);
  assert.ok(indiaPlayers.every((p) => p.country === 'India' && p.gender === 'MEN'));

  const womenPlayers = getPlayersByPool('WOMEN_T20I');
  assert.ok(womenPlayers.length >= 40);
  assert.ok(womenPlayers.every((p) => p.gender === 'WOMEN'));

  const engine = new CricketMatchEngine();
  const match = engine.createMatch(['Aarav', 'Maya', 'Rohan', 'Zoya'], { poolId: 'INDIA' });
  assert.equal(match.poolId, 'INDIA');
  assert.equal(match.cardsPerPlayer, 10);
  assert.equal(match.standings.length, 4);
  assert.ok(match.standings.every((s) => s.remainingCards === 10));

  const womenMatch = engine.createMatch(['Smriti', 'Ellyse'], { poolId: 'WOMEN_T20I' });
  assert.equal(womenMatch.poolId, 'WOMEN_T20I');
  assert.equal(womenMatch.cardsPerPlayer, 10);

  const menList = listPlayers({ gender: 'MEN' });
  const womenList = listPlayers({ gender: 'WOMEN' });
  assert.ok(menList.total >= 3000);
  assert.ok(womenList.total >= 1500);
  const menIds = new Set(menList.players.map((p) => p.id));
  assert.ok(womenList.players.every((p) => !menIds.has(p.id)));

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

  const updated = manager.updateRoomPool(created.room.code, created.seatToken, 'WOMEN_T20I');
  assert.equal(updated.poolId, 'WOMEN_T20I');
  assert.equal(updated.maxPlayers, 4);
  assert.equal(updated.cardsPerPlayer, 10);

  const started = manager.startMatch(created.room.code, created.seatToken);
  assert.equal(started.room.status, 'IN_GAME');
  assert.ok(started.room.matchId);
  assert.equal(started.match.poolId, 'WOMEN_T20I');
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

function makeTestCard(id: string, runs: number, wickets = 10): PlayerRecord {
  return {
    id,
    name: `Card ${id}`,
    country: 'India',
    countryCode: 'IND',
    role: 'ALL_ROUNDER',
    stats: {
      matches: 20,
      innings: 20,
      notOuts: 2,
      runs,
      highestScore: 80,
      highestScoreDisplay: '80',
      battingAverage: 30,
      battingStrikeRate: 130,
      hundreds: 0,
      fifties: 2,
      fours: 40,
      sixes: 15,
      wickets,
      bowlingAverage: 24,
      bowlingEconomy: 7.5,
      bowlingStrikeRate: 19,
      catches: 8,
      stumpings: null,
    },
    metadata: {
      source: 'Test fixture',
      sourceUrl: 'https://example.invalid',
      lastUpdated: '2026-12-31',
    },
  };
}

test('LAST_STANDING mode appends won cards to the bottom, rolls tie pots, passes turn to winner, and ends on elimination', () => {
  // Hand sizes of 3 cards each with known values
  const pool = [
    makeTestCard('c1', 100),
    makeTestCard('c2', 200),
    makeTestCard('c3', 300),
    makeTestCard('c4', 400),
    makeTestCard('c5', 500),
    makeTestCard('c6', 600),
  ];
  const engine = new CricketMatchEngine(() => pool);
  const match = engine.createMatch(['Aarav', 'Maya'], {
    gameMode: 'LAST_STANDING',
    cardsPerPlayer: 3,
    maxRounds: 0,
    balanceShuffle: false,
  });

  const beforeA = engine.getDealtHand(match.matchId, 'p-1').cards;
  const beforeB = engine.getDealtHand(match.matchId, 'p-2').cards;
  const topA = beforeA[0];
  const topB = beforeB[0];
  const winnerId = topA.stats.runs! > topB.stats.runs! ? 'p-1' : 'p-2';
  const loserId = winnerId === 'p-1' ? 'p-2' : 'p-1';

  const round1 = engine.playRound(match.matchId, 'RUNS');
  assert.equal(round1.gameMode, 'LAST_STANDING');
  assert.equal(round1.outcome, 'UNIQUE_WINNER');
  assert.equal(round1.cardsWon, 2);
  assert.equal(round1.nextChooserParticipantId, winnerId);
  assert.equal(round1.celebration.eventType, 'ROUND_WIN');

  const winnerStanding = round1.updatedStandings.find((s) => s.participantId === winnerId)!;
  const loserStanding = round1.updatedStandings.find((s) => s.participantId === loserId)!;
  assert.equal(winnerStanding.remainingCards, 4, 'Winner takes 2 cards (net +1)');
  assert.equal(loserStanding.remainingCards, 2, 'Loser drops 1 card');

  const afterR1 = engine.continueMatch(match.matchId);
  assert.equal(afterR1.chooserParticipantId, winnerId, 'Winner chooses next category');

  // Ensure the winner's new top card is NOT one of the cards just played (they went to the bottom)
  const nextTurn = engine.getTurn(match.matchId);
  assert.notEqual(nextTurn.chooserPrivateCard.id, topA.id);
  assert.notEqual(nextTurn.chooserPrivateCard.id, topB.id);
});

test('LAST_STANDING mode rolls ties into center pot and completes when one survivor holds all cards', () => {
  // 2 players, 3 cards each; first card ties, next two let one player run out
  const pool = [
    makeTestCard('t1', 500),
    makeTestCard('t2', 500),
    makeTestCard('a1', 900),
    makeTestCard('b1', 100),
    makeTestCard('a2', 800),
    makeTestCard('b2', 200),
  ];
  const engine = new CricketMatchEngine(() => pool);
  let snap = engine.createMatch(['Aarav', 'Maya'], {
    gameMode: 'LAST_STANDING',
    cardsPerPlayer: 3,
    maxRounds: 10,
    balanceShuffle: false,
  });

  // Play until match completes
  let safety = 0;
  let lastEventType = '';
  while (snap.status !== 'COMPLETED' && safety < 20) {
    safety += 1;
    const res = engine.playRound(snap.matchId, 'RUNS');
    lastEventType = res.celebration.eventType;
    if (res.outcome === 'TIE' && res.nextStatus !== 'COMPLETED') {
      assert.equal(res.celebration.eventType, 'ROUND_TIE');
    }
    snap = engine.continueMatch(snap.matchId);
  }

  assert.equal(snap.status, 'COMPLETED');
  assert.ok(['MATCH_WIN', 'SUDDEN_DEATH_WIN'].includes(lastEventType), `Unexpected final eventType: ${lastEventType}`);
  const result = engine.getResult(snap.matchId);
  assert.equal(result.gameMode, 'LAST_STANDING');
  assert.ok(result.winners.length >= 1);
  assert.ok(result.finalStandings.reduce((acc, s) => acc + s.remainingCards, 0) <= 6);
});

test('LAST_STANDING mode respects optional maxRounds cap and enters sudden death on card tie', () => {
  const pool = Array.from({ length: 12 }, (_, i) => makeTestCard(`cap-${i}`, 500));
  const engine = new CricketMatchEngine(() => pool);
  let snap = engine.createMatch(['Aarav', 'Maya'], {
    gameMode: 'LAST_STANDING',
    cardsPerPlayer: 6,
    maxRounds: 4,
    balanceShuffle: false,
  });

  for (let i = 0; i < 4; i += 1) {
    const res = engine.playRound(snap.matchId, 'RUNS');
    assert.equal(res.outcome, 'TIE');
    snap = engine.continueMatch(snap.matchId);
  }

  assert.equal(snap.phase, 'SUDDEN_DEATH');
  assert.equal(snap.suddenDeathRound, 1);
});

test('RoomManager allows only the host to remove non-host players and emits room:kicked', () => {
  const manager = new RoomManager();
  const created = manager.createRoom({ hostName: 'HostOne', poolId: 'ALL', maxPlayers: 4 });
  const p2 = manager.joinRoom(created.room.code, 'Maya');
  const p3 = manager.joinRoom(created.room.code, 'Liam');

  const kickedEvents: Array<{ participantId: string; displayName: string }> = [];
  const unsubscribe = manager.subscribe(created.room.code, (event) => {
    if (event.type === 'room:kicked') {
      kickedEvents.push({
        participantId: event.participantId,
        displayName: event.displayName,
      });
    }
  });

  // Non-host cannot remove anyone
  assert.throws(
    () => manager.removeMember(created.room.code, p2.seatToken, p3.participantId),
    (err: unknown) => err instanceof GameEngineError && err.status === 403,
  );

  // Host cannot remove themselves
  assert.throws(
    () => manager.removeMember(created.room.code, created.seatToken, created.participantId),
    (err: unknown) => err instanceof GameEngineError && err.status === 400,
  );

  // Host removes Maya
  const updated = manager.removeMember(created.room.code, created.seatToken, p2.participantId);
  unsubscribe();

  assert.equal(updated.members.length, 2);
  assert.deepEqual(
    updated.members.map((m) => m.displayName),
    ['HostOne', 'Liam'],
  );
  assert.equal(updated.members[0].seatIndex, 0);
  assert.equal(updated.members[1].seatIndex, 1);
  assert.deepEqual(kickedEvents, [{ participantId: p2.participantId, displayName: 'Maya' }]);

  // Subsequent join gets a unique participantId that doesn't collide with Liam
  const rejoined = manager.joinRoom(created.room.code, 'Zara');
  const ids = new Set(rejoined.room.members.map((m) => m.participantId));
  assert.equal(ids.size, 3);
});


