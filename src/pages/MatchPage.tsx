import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import {
  MatchPhase,
  MatchStatus,
  type MatchSnapshotDto,
  type ParticipantHandDto,
  type RoomChatMessageDto,
  type RoomSessionDto,
  type RoundResultDto,
  type StatCategory,
  type TurnStateDto,
} from '../types/api.ts';
import type { MatchErrorState } from '../hooks/useMatchController.ts';
import { formatRoundLabel } from '../utils/formatters.ts';
import { CompactStatPicker } from '../components/cards/CompactStatPicker.tsx';
import { PlayerCardBack } from '../components/cards/PlayerCardBack.tsx';
import { CelebrationControls } from '../components/celebration/CelebrationControls.tsx';
import { Button } from '../components/common/Button.tsx';
import { EmptyState } from '../components/common/EmptyState.tsx';
import { ErrorNotice } from '../components/common/ErrorNotice.tsx';
import { HandPreviewView } from '../components/game/HandPreviewView.tsx';
import { PassDeviceScreen } from '../components/game/PassDeviceScreen.tsx';
import { RoundResultView } from '../components/game/RoundResultView.tsx';
import { SuddenDeathBanner } from '../components/game/SuddenDeathBanner.tsx';
import { RoomChatPanel } from '../components/room/RoomChatPanel.tsx';

interface MatchPageProps {
  match: MatchSnapshotDto | null;
  isDealPreview: boolean;
  inspectedIds: string[];
  activeHand: ParticipantHandDto | null;
  turn: TurnStateDto | null;
  roundResult: RoundResultDto | null;
  isChooserReady: boolean;
  selectedCategory: StatCategory | null;
  isLoading: boolean;
  error: MatchErrorState | null;
  roomSession?: RoomSessionDto | null;
  chatMessages?: RoomChatMessageDto[];
  onChatMessage?: (message: RoomChatMessageDto) => void;
  onRequestHand: (participantId: string) => Promise<void>;
  onCloseHand: () => void;
  onBeginRoundOne: () => void;
  onCallCategory: (category: StatCategory) => Promise<void>;
  onConfirmPassDevice: () => Promise<void>;
  onHideTurn: () => void;
  onContinueAfterReveal: () => Promise<void>;
  onGoToSetup: () => void;
  onAbandonMatch: () => void;
}

/**
 * Compact semicircle fan of face-down SRAVAN cards for a player's stack.
 */
function SemicircleCardFan({
  count,
  ownerName,
  position,
  highlightTop = false,
}: {
  count: number;
  ownerName: string;
  position: 'top' | 'bottom';
  highlightTop?: boolean;
}) {
  const visible = Math.min(7, Math.max(0, count));
  if (visible === 0) return null;
  const center = (visible - 1) / 2;

  return (
    <div
      aria-label={`${ownerName} ${count} cards`}
      className="flex items-end justify-center"
      style={{ height: position === 'bottom' ? 76 : 62 }}
    >
      {Array.from({ length: visible }, (_, i) => {
        const offset = i - center;
        const rot = position === 'bottom' ? offset * 6.5 : -offset * 5.5;
        const arcY = Math.abs(offset) * Math.abs(offset) * (position === 'bottom' ? 2.6 : 1.8);
        const isTop = i === visible - 1 && highlightTop;

        return (
          <div
            key={i}
            style={{
              marginLeft: i === 0 ? 0 : -34,
              transform: `translate3d(0, ${position === 'bottom' ? arcY - (isTop ? 6 : 0) : -arcY}px, 0) rotate(${rot}deg)`,
              zIndex: isTop ? 20 : i + 1,
            }}
            className="transition-transform duration-200 hover:-translate-y-2 hover:scale-[1.06]"
          >
            <div className="animate-fan-breathe" style={{ animationDelay: `${i * 120}ms` }}>
              <PlayerCardBack
                ownerName={ownerName}
                mini
                isChooser={isTop}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function MatchPage({
  match,
  isDealPreview,
  inspectedIds,
  activeHand,
  turn,
  roundResult,
  isChooserReady,
  selectedCategory,
  isLoading,
  error,
  roomSession = null,
  chatMessages = [],
  onChatMessage,
  onRequestHand,
  onCloseHand,
  onBeginRoundOne,
  onCallCategory,
  onConfirmPassDevice,
  onHideTurn,
  onContinueAfterReveal,
  onGoToSetup,
  onAbandonMatch,
}: MatchPageProps) {
  const [chatOpen, setChatOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true,
  );
  const [localMessages, setLocalMessages] = useState<RoomChatMessageDto[]>([]);

  if (!match) {
    return (
      <EmptyState
        title="No active match"
        description="Create a room or start a quick match with 2 to 4 players to deal cards."
        action={<Button onClick={onGoToSetup}>Create Room</Button>}
      />
    );
  }

  const isOnlineRoom = Boolean(roomSession && onChatMessage);
  const activeMessages = isOnlineRoom ? chatMessages : localMessages;
  const handleChatSent = (msg: RoomChatMessageDto) => {
    if (isOnlineRoom && onChatMessage) {
      onChatMessage(msg);
    } else {
      setLocalMessages((prev) => [...prev, msg].slice(-80));
    }
  };

  const isSuddenDeath = match.phase === MatchPhase.SUDDEN_DEATH;
  const roundLabel = formatRoundLabel(
    match.phase,
    match.regulationRound,
    match.maxRegulationRounds,
    match.suddenDeathRound,
    match.maxSuddenDeathRounds,
    match.gameMode,
  );
  const isLastStanding = match.gameMode === 'LAST_STANDING';
  const tiePotCount = match.tiePotCount ?? 0;
  const contenderNames = match.standings
    .filter((p) => p.inSuddenDeath)
    .map((p) => p.displayName);
  const chooserStanding = match.standings.find(
    (p) => p.participantId === match.chooserParticipantId,
  );
  const orderedStandings = [...match.standings].sort((a, b) => a.seatIndex - b.seatIndex);
  const opponentsList = orderedStandings.filter(
    (s) => s.participantId !== match.chooserParticipantId && !s.isEliminated,
  );
  const isRevealed = match.status === MatchStatus.ROUND_REVEALED && Boolean(roundResult);
  const nextChooserName = roundResult?.nextChooserParticipantId
    ? (roundResult.updatedStandings.find(
        (s) => s.participantId === roundResult.nextChooserParticipantId,
      )?.displayName ?? null)
    : null;
  const currentMember = roomSession?.room.members.find(
    (m) => m.participantId === roomSession.participantId,
  );
  const activeChatName = isOnlineRoom
    ? (currentMember?.displayName ?? 'Player')
    : match.chooserDisplayName;

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      {/* Minimal Monochrome Score & Always-Visible Chat Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span
            className={`font-display uppercase tracking-[0.06em] ${
              isSuddenDeath ? 'text-[#d4a84f]' : 'text-[#f5f5f7]'
            }`}
          >
            {isDealPreview ? 'Live Deal' : roundLabel}
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          {orderedStandings.map((p, idx) => {
            const countVal = isLastStanding ? p.remainingCards : p.score;
            return (
              <span key={p.participantId} className="whitespace-nowrap">
                {idx > 0 && <span className="mx-1 text-white/20">·</span>}
                <span
                  className={
                    p.isEliminated
                      ? 'text-[#525864] line-through'
                      : p.participantId === match.chooserParticipantId
                        ? 'font-semibold text-white'
                        : 'text-[#8b929e]'
                  }
                >
                  {p.displayName}{' '}
                  <span
                    key={`${p.participantId}-${countVal}`}
                    className="animate-count-bump font-mono-stat text-[#d4a84f]"
                  >
                    {isLastStanding ? `${countVal}c` : countVal}
                  </span>
                </span>
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <CelebrationControls compact />
          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer ${
              chatOpen
                ? 'border-white/35 bg-[#181b21] text-white'
                : 'border-white/12 bg-[#0e1014] text-[#c8cdd6] hover:border-white/30'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Chat
            {activeMessages.length > 0 && (
              <span className="font-mono-stat text-[10px] text-[#d4a84f]">
                ({activeMessages.length})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onAbandonMatch}
            className="text-xs font-medium text-[#68707d] hover:text-white cursor-pointer whitespace-nowrap"
          >
            Exit
          </button>
        </div>
      </div>

      {error && (
        <ErrorNotice
          title="Could not complete action"
          message={error.message}
          errorCode={error.errorCode}
          fieldErrors={error.fieldErrors}
        />
      )}

      <div className={`grid gap-4 ${chatOpen ? 'lg:grid-cols-12' : ''}`}>
        <div className={chatOpen ? 'lg:col-span-8 space-y-3' : 'space-y-3'}>
          {isSuddenDeath && match.status === MatchStatus.AWAITING_CATEGORY && (
            <SuddenDeathBanner
              suddenDeathRound={match.suddenDeathRound}
              maxSuddenDeathRounds={match.maxSuddenDeathRounds}
              contenderNames={contenderNames}
            />
          )}

          {isDealPreview ? (
            <HandPreviewView
              standings={match.standings}
              inspectedIds={inspectedIds}
              activeHand={activeHand}
              isLoading={isLoading}
              onRequestHand={onRequestHand}
              onCloseHand={onCloseHand}
              onBeginMatch={onBeginRoundOne}
            />
          ) : (
            <>
              {/* Consistent-Height Semicircle Card Table (Minimal monochrome, never shrinks) */}
              <div className="ccb-table-rail">
                <div
                  className={`ccb-table-mat flex min-h-[396px] flex-col justify-center px-3 py-4 sm:min-h-[420px] sm:px-6 sm:py-5 ${
                    isRevealed ? 'ccb-table-mat-win' : ''
                  }`}
                >
                  <div aria-hidden="true" className="ccb-semicircle-arc" />
                  <div aria-hidden="true" className="ccb-table-ring" />

                  <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3">
                    {isRevealed && roundResult ? (
                      <RoundResultView
                        result={roundResult}
                        onContinue={() => void onContinueAfterReveal()}
                        isContinuing={isLoading}
                      />
                    ) : !isChooserReady || !turn ? (
                      /* Pass-device step seated directly inside the semicircle table */
                      <div className="flex w-full flex-col items-center justify-between gap-3">
                        <div className="flex flex-wrap items-start justify-center gap-6">
                          {opponentsList.map((opp) => (
                            <div key={opp.participantId} className="text-center">
                              <SemicircleCardFan
                                count={opp.remainingCards}
                                ownerName={opp.displayName}
                                position="top"
                              />
                              <p className="mt-1 text-[11px] font-medium text-[#8b929e]">
                                {opp.displayName}{' '}
                                <span className="font-mono-stat text-[#d4a84f]">
                                  {opp.remainingCards}c
                                </span>
                              </p>
                            </div>
                          ))}
                        </div>

                        <PassDeviceScreen
                          playerName={match.chooserDisplayName}
                          roundLabel={roundLabel}
                          remainingCards={chooserStanding?.remainingCards ?? 0}
                          score={chooserStanding?.score ?? 0}
                          isSuddenDeath={isSuddenDeath}
                          onConfirmReady={() => void onConfirmPassDevice()}
                          isLoading={isLoading}
                        />
                      </div>
                    ) : (
                      /* Active Semicircle Card-Slap Table */
                      <div className="flex w-full flex-1 flex-col items-center justify-between gap-3">
                        {/* TOP ARC: Opponent(s) across the table */}
                        <div className="flex w-full flex-wrap items-start justify-center gap-6">
                          {turn.opponents.map((opp) => (
                            <div key={opp.participantId} className="text-center">
                              <SemicircleCardFan
                                count={Math.max(0, opp.remainingCards - 1)}
                                ownerName={opp.displayName}
                                position="top"
                              />
                              <p className="mt-1 text-[11px] font-medium text-[#c8cdd6]">
                                {opp.displayName}{' '}
                                <span
                                  key={`${opp.participantId}-${opp.remainingCards}`}
                                  className="animate-count-bump font-mono-stat text-[#d4a84f]"
                                >
                                  {opp.remainingCards}c
                                </span>
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* CENTER SLAP ZONE: Opponent's first card dropped on table + your ready slot */}
                        <div className="flex w-full max-w-md items-center justify-center gap-4 py-1 sm:gap-6">
                          <div className="flex items-center gap-2">
                            {turn.opponents.map((opp, idx) => (
                              <div
                                key={`${match.currentRoundNumber}-${opp.participantId}`}
                                style={{
                                  ['--slap-rot' as string]: idx % 2 === 0 ? '-3deg' : '3deg',
                                  animationDelay: `${idx * 60}ms`,
                                }}
                                className="relative animate-slap-opp flex flex-col items-center gap-1"
                              >
                                <span
                                  aria-hidden="true"
                                  className="animate-slap-ripple pointer-events-none absolute left-1/2 top-[44%] h-16 w-16 rounded-full border border-white/35"
                                />
                                <PlayerCardBack ownerName={opp.displayName} mini />
                                <span className="font-mono-stat text-[9px] uppercase tracking-[0.06em] text-[#8b929e]">
                                  Dropped
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="relative flex flex-col items-center text-center">
                            <span
                              aria-hidden="true"
                              className="animate-table-pulse pointer-events-none absolute -inset-3 rounded-full border border-white/15"
                            />
                            <span className="font-display text-xs uppercase tracking-[0.16em] text-[#f5f5f7]">
                              VS
                            </span>
                            {tiePotCount > 0 && (
                              <span className="font-mono-stat mt-0.5 rounded border border-[#d4a84f]/40 bg-[#181611] px-1.5 py-0.5 text-[9px] text-[#d4a84f]">
                                +{tiePotCount} pot
                              </span>
                            )}
                          </div>

                          <div className="flex flex-col items-center gap-1">
                            <div className="ccb-slap-slot flex h-[90px] w-[64px] items-center justify-center px-1 text-center">
                              <span className="font-mono-stat text-[9px] uppercase leading-tight text-[#8b929e]">
                                {isLoading ? 'Slap!' : 'Pick stat'}
                              </span>
                            </div>
                            <span className="font-mono-stat text-[9px] uppercase tracking-[0.06em] text-[#f5f5f7]">
                              {turn.chooserDisplayName}
                            </span>
                          </div>
                        </div>

                        {/* BOTTOM ARC: Your semicircle fanned hand */}
                        <div className="text-center">
                          <SemicircleCardFan
                            count={chooserStanding?.remainingCards ?? 1}
                            ownerName={turn.chooserDisplayName}
                            position="bottom"
                            highlightTop
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* ALWAYS-VISIBLE Bottom Stat Dock (shows active stats, winner bump on reveal, then next player stats) */}
              <CompactStatPicker
                turn={turn}
                roundResult={isRevealed ? roundResult : null}
                chooserDisplayName={match.chooserDisplayName}
                remainingCards={chooserStanding?.remainingCards ?? 0}
                score={chooserStanding?.score ?? 0}
                isLastStanding={isLastStanding}
                isChooserReady={isChooserReady}
                selectedCategory={selectedCategory}
                onSelectCategory={(cat) => void onCallCategory(cat)}
                onRevealTurn={() => void onConfirmPassDevice()}
                onHideTurn={onHideTurn}
                disabled={isLoading}
                nextChooserName={nextChooserName}
              />
              {/* Minimal Scrolling Table Ticker Strip (GPU translate3d, pauses on hover) */}
              <div className="marquee-wrap overflow-hidden rounded-xl border border-white/[0.07] bg-[#0d0f12] py-1.5">
                <div className="animate-marquee flex items-center gap-8 text-[10px] font-mono-stat uppercase tracking-[0.12em] text-[#68707d]">
                  {Array.from({ length: 2 }, (_, dup) => (
                    <div key={dup} className="flex shrink-0 items-center gap-8 pr-8">
                      <span>SRAVAN DECK</span>
                      <span>·</span>
                      <span className="text-[#c8cdd6]">{roundLabel}</span>
                      <span>·</span>
                      <span>TURN: {match.chooserDisplayName}</span>
                      <span>·</span>
                      <span>LOWER WINS BOWL AVG / ECON / SR</span>
                      <span>·</span>
                      <span>{isLastStanding ? 'WINNER COLLECTS ALL SLAPPED CARDS' : 'BEST STAT TAKES THE POINT'}</span>
                      <span>·</span>
                      <span>LIVE CHAT ACTIVE</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Always-Available Chat Sidebar */}
        {chatOpen && (
          <aside className="self-start lg:col-span-4 lg:sticky lg:top-20">
            <RoomChatPanel
              roomCode={roomSession?.room.code ?? 'TABLE'}
              seatToken={roomSession?.seatToken ?? ''}
              currentParticipantId={roomSession?.participantId ?? match.chooserParticipantId}
              currentDisplayName={activeChatName}
              messages={activeMessages}
              onMessageSent={handleChatSent}
              localMode={!isOnlineRoom}
              compact
              onClose={() => setChatOpen(false)}
            />
          </aside>
        )}
      </div>

      {/* Floating Chat Pill when collapsed */}
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Open chat"
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#0e1014] px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-[#171a21] cursor-pointer"
        >
          <MessageSquare className="h-4 w-4 text-[#d4a84f]" aria-hidden="true" />
          Chat
          {activeMessages.length > 0 && (
            <span className="rounded-full bg-[#d4a84f] px-1.5 py-0.5 font-mono-stat text-[10px] font-bold text-[#0a0b0d]">
              {activeMessages.length}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
