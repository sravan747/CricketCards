import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { getAllPlayers } from '../server/dataset.ts';
import { PlayerAvatar } from '../src/components/cards/PlayerAvatar.tsx';
import { PlayerCardFace } from '../src/components/cards/PlayerCardFace.tsx';
import { ErrorNotice } from '../src/components/common/ErrorNotice.tsx';
import { HandPreviewView } from '../src/components/game/HandPreviewView.tsx';
import { RoundResultView } from '../src/components/game/RoundResultView.tsx';
import { Scoreboard } from '../src/components/game/Scoreboard.tsx';
import { SuddenDeathBanner } from '../src/components/game/SuddenDeathBanner.tsx';
import { FinalResultPage } from '../src/pages/FinalResultPage.tsx';
import { HomePage } from '../src/pages/HomePage.tsx';
import {
  ComparisonDirection,
  MatchPhase,
  MatchStatus,
  RoundOutcome,
  StatCategory,
  type PlayerDto,
} from '../src/types/api.ts';

const SAMPLE_PLAYERS = getAllPlayers() as unknown as PlayerDto[];

test('PlayerCardFace renders directly clickable stat rows and disabled unavailable rows', () => {
  const html = renderToStaticMarkup(
    <PlayerCardFace
      player={SAMPLE_PLAYERS[0]}
      availableCategories={[
        {
          category: StatCategory.RUNS,
          label: 'Runs',
          comparisonDirection: ComparisonDirection.HIGHER_BETTER,
          enabled: true,
          disabledReason: null,
        },
        {
          category: StatCategory.BOWLING_ECONOMY,
          label: 'Bowling Economy',
          comparisonDirection: ComparisonDirection.LOWER_BETTER,
          enabled: false,
          disabledReason: 'Unavailable on an active card.',
        },
      ]}
      selectedCategory={StatCategory.RUNS}
      onSelectCategory={() => {}}
      stackCount={10}
      eyebrow="Top card"
    />,
  );

  assert.match(html, /Runs/);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /Bowling Economy/);
  assert.match(html, /disabled=""/);
  assert.match(html, /Top card/);
});

test('HandPreviewView displays dealt face-down stacks before players peek', () => {
  const html = renderToStaticMarkup(
    <HandPreviewView
      standings={[
        { participantId: 'p-1', seatIndex: 0, displayName: 'Aarav', score: 0, remainingCards: 10, inSuddenDeath: false, isEliminated: false },
        { participantId: 'p-2', seatIndex: 1, displayName: 'Maya', score: 0, remainingCards: 10, inSuddenDeath: false, isEliminated: false },
      ]}
      inspectedIds={['p-1']}
      activeHand={null}
      isLoading={false}
      onRequestHand={async () => {}}
      onCloseHand={() => {}}
      onBeginMatch={() => {}}
    />,
  );

  assert.match(html, /Check your/);
  assert.match(html, /cards/);
  assert.match(html, /Aarav/);
  assert.match(html, /Maya/);
  assert.match(html, /Pass to Maya/);
});

test('HomePage renders About the Game, Create/Join Room actions, and player deck categories', () => {
  const html = renderToStaticMarkup(
    <HomePage
      onNavigate={() => {}}
      onCreateRoomWithPool={() => {}}
      hasActiveMatch={false}
    />,
  );
  assert.match(html, /Create Room/);
  assert.match(html, /Join Room/);
  assert.match(html, /About the Game/);
  assert.match(html, /All Mix/);
  assert.match(html, /IPL Stars/);
  assert.match(html, /World Cup Legends/);
  assert.match(html, /Indian Stars/);
});

test('Scoreboard renders scores, remaining cards, and chooser label', () => {
  const html = renderToStaticMarkup(
    <Scoreboard
      standings={[
        {
          participantId: 'p-1',
          seatIndex: 0,
          displayName: 'Maya',
          score: 9,
          remainingCards: 6,
          inSuddenDeath: false,
          isEliminated: false,
        },
        {
          participantId: 'p-2',
          seatIndex: 1,
          displayName: 'Aarav',
          score: 6,
          remainingCards: 6,
          inSuddenDeath: false,
          isEliminated: false,
        },
      ]}
      chooserParticipantId="p-1"
    />,
  );

  assert.match(html, /Maya/);
  assert.match(html, /Chooser/);
  assert.match(html, /9/);
  assert.match(html, /6 cards left/);
});

test('RoundResultView renders side-by-side revealed cards, award, and Next Round CTA', () => {
  const html = renderToStaticMarkup(
    <RoundResultView
      result={{
        matchId: 'm-1',
        roundNumber: 1,
        phase: MatchPhase.REGULATION,
        gameMode: 'FIXED_ROUNDS',
        regulationRound: 1,
        suddenDeathRound: 0,
        chooserParticipantId: 'p-1',
        chooserDisplayName: 'Maya',
        selectedCategory: StatCategory.RUNS,
        categoryLabel: 'Runs',
        comparisonDirection: ComparisonDirection.HIGHER_BETTER,
        outcome: RoundOutcome.UNIQUE_WINNER,
        winnerParticipantIds: ['p-1'],
        bestValue: 4545,
        bestValueDisplay: '4,545',
        revealedCards: [
          {
            participantId: 'p-1',
            displayName: 'Maya',
            card: SAMPLE_PLAYERS[0],
            categoryValue: 4545,
            categoryValueDisplay: '4,545',
            isBestValue: true,
            pointsAwarded: 3,
            cardsDelta: -1,
            sentToBottomOfWinner: false,
          },
          {
            participantId: 'p-2',
            displayName: 'Liam',
            card: SAMPLE_PLAYERS[1],
            categoryValue: 4345,
            categoryValueDisplay: '4,345',
            isBestValue: false,
            pointsAwarded: 0,
            cardsDelta: -1,
            sentToBottomOfWinner: false,
          },
        ],
        updatedStandings: [
          { participantId: 'p-1', seatIndex: 0, displayName: 'Maya', score: 3, remainingCards: 9, inSuddenDeath: false, isEliminated: false },
          { participantId: 'p-2', seatIndex: 1, displayName: 'Liam', score: 0, remainingCards: 9, inSuddenDeath: false, isEliminated: false },
        ],
        cardsWon: 0,
        tiePotAfterRound: 0,
        eliminatedParticipantIds: [],
        nextChooserParticipantId: 'p-1',
        nextStatus: MatchStatus.ROUND_REVEALED,
        nextActionHint: 'CONTINUE_TO_NEXT_ROUND',
        summaryText: 'Maya wins Round 1 on Runs (4,545) and earns 3 points.',
        celebration: {
          eventId: 'm-1-r1-ROUND_WIN',
          eventType: 'ROUND_WIN',
          matchId: 'm-1',
          roundNumber: 1,
          winnerParticipantIds: ['p-1'],
          winnerDisplayNames: ['Maya'],
          pointsAwarded: 3,
          cardsWon: 0,
          categoryLabel: 'Runs',
          bestValueDisplay: '4,545',
          isSuddenDeath: false,
          isMatchWin: false,
          timestamp: '2026-12-31T00:00:00Z',
        },
      }}
      onContinue={() => {}}
      isContinuing={false}
    />,
  );

  assert.match(html, /Maya wins the round/);
  assert.match(html, /\+3 pts/);
  assert.match(html, /Higher is better/);
  assert.match(html, /5s/);
  assert.match(html, /Next Round/);
  assert.match(html, /Winner/);
  assert.match(html, /animate-winner-lift/);
});

test('SuddenDeathBanner displays contenders and tie-breaker rule', () => {
  const html = renderToStaticMarkup(
    <SuddenDeathBanner
      suddenDeathRound={1}
      maxSuddenDeathRounds={2}
      contenderNames={['Maya', 'Liam']}
    />,
  );

  assert.match(html, /Sudden Death · Round 1 of 2/);
  assert.match(html, /Maya, Liam/);
  assert.match(html, /joint champions/i);
});

test('FinalResultPage renders joint champions and final scores', () => {
  const html = renderToStaticMarkup(
    <FinalResultPage
      result={{
        matchId: 'm-1',
        gameMode: 'FIXED_ROUNDS',
        isJointChampions: true,
        decidedInSuddenDeath: true,
        totalRegulationRoundsPlayed: 8,
        totalSuddenDeathRoundsPlayed: 2,
        winnerParticipantIds: ['p-1', 'p-2'],
        winners: [
          { participantId: 'p-1', displayName: 'Maya', finalScore: 14, remainingCards: 0, roundWins: 4, roundTies: 2 },
          { participantId: 'p-2', displayName: 'Liam', finalScore: 14, remainingCards: 0, roundWins: 4, roundTies: 2 },
        ],
        finalStandings: [
          { participantId: 'p-1', seatIndex: 0, displayName: 'Maya', score: 14, remainingCards: 0, inSuddenDeath: true, isEliminated: false },
          { participantId: 'p-2', seatIndex: 1, displayName: 'Liam', score: 14, remainingCards: 0, inSuddenDeath: true, isEliminated: false },
        ],
        winningCategories: [],
        roundHistory: [],
        completedAt: '2026-12-31T00:00:00Z',
      }}
      onPlayAgain={() => {}}
      onNavigate={() => {}}
    />,
  );

  assert.match(html, /Joint Champions/);
  assert.match(html, /Maya &amp; Liam/);
  assert.match(html, /2 sudden-death rounds/);
});

test('ErrorNotice displays server error message and code', () => {
  const html = renderToStaticMarkup(
    <ErrorNotice
      title="Connection failed"
      message="Server is unreachable."
      errorCode="NETWORK_ERROR"
      fieldErrors={{ participantNames: 'Must contain 2 to 4 names.' }}
    />,
  );

  assert.match(html, /Connection failed/);
  assert.match(html, /Server is unreachable\./);
  assert.match(html, /NETWORK_ERROR/);
  assert.match(html, /Must contain 2 to 4 names\./);
});

test('PlayerAvatar renders verified Wikimedia Commons photo when available and initials fallback otherwise', () => {
  const withPhoto = SAMPLE_PLAYERS.find((p) => p.image?.verified);
  assert.ok(withPhoto && withPhoto.image);
  const photoHtml = renderToStaticMarkup(
    <PlayerAvatar name={withPhoto.name} image={withPhoto.image} size="lg" />,
  );
  assert.match(photoHtml, /<img /);
  assert.match(photoHtml, /upload\.wikimedia\.org/);
  assert.match(photoHtml, /referrerPolicy="no-referrer"/);

  const fallbackHtml = renderToStaticMarkup(
    <PlayerAvatar name="Pathum Nissanka" image={null} size="lg" />,
  );
  assert.doesNotMatch(fallbackHtml, /<img /);
  assert.match(fallbackHtml, />PN</);
});
