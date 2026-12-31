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
import { PlayerCardBack } from '../components/cards/PlayerCardBack.tsx';
import { PlayerCardFace } from '../components/cards/PlayerCardFace.tsx';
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
  onContinueAfterReveal: () => Promise<void>;
  onGoToSetup: () => void;
  onAbandonMatch: () => void;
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
  onContinueAfterReveal,
  onGoToSetup,
  onAbandonMatch,
}: MatchPageProps) {
  const [chatOpen, setChatOpen] = useState(false);

  if (!match) {
    return (
      <EmptyState
        title="No active match"
        description="Create a room or start a quick match with 2 to 4 players to deal cards."
        action={<Button onClick={onGoToSetup}>Create Room</Button>}
      />
    );
  }

  const isSuddenDeath = match.phase === MatchPhase.SUDDEN_DEATH;
  const roundLabel = formatRoundLabel(
    match.phase,
    match.regulationRound,
    match.maxRegulationRounds,
    match.suddenDeathRound,
    match.maxSuddenDeathRounds,
  );
  const contenderNames = match.standings
    .filter((p) => p.inSuddenDeath)
    .map((p) => p.displayName);
  const chooserStanding = match.standings.find(
    (p) => p.participantId === match.chooserParticipantId,
  );
  const orderedStandings = [...match.standings].sort((a, b) => a.seatIndex - b.seatIndex);
  const currentMember = roomSession?.room.members.find(
    (m) => m.participantId === roomSession.participantId,
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Clean single-row obsidian table bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          <span className={`font-bold ${isSuddenDeath ? 'text-[#FDA4AF]' : 'text-[#38BDF8]'}`}>
            {isDealPreview ? 'Live Deal' : roundLabel}
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span className="text-[#94A3B8]">
            {orderedStandings.map((p, idx) => (
              <span key={p.participantId}>
                {idx > 0 && <span className="mx-1.5 text-white/20">·</span>}
                <span className={p.participantId === match.chooserParticipantId ? 'font-bold text-white' : ''}>
                  {p.displayName}{' '}
                  <span className="font-mono-stat text-[#FCD34D]">{p.score}</span>
                </span>
              </span>
            ))}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {roomSession && onChatMessage && (
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                chatOpen
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]'
                  : 'border-white/12 bg-[#0C0D10] text-[#CBD5E1] hover:border-white/30 hover:text-white'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Chat
              {chatMessages.length > 0 && (
                <span className="font-mono-stat text-[10px] text-[#38BDF8]">
                  ({chatMessages.length})
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onAbandonMatch}
            className="text-xs font-medium text-[#64748B] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Exit match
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

      <div className={`grid gap-6 ${chatOpen && roomSession ? 'lg:grid-cols-12' : ''}`}>
        <div className={chatOpen && roomSession ? 'lg:col-span-8 space-y-6' : 'space-y-6'}>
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
          ) : match.status === MatchStatus.ROUND_REVEALED && roundResult ? (
            <RoundResultView
              result={roundResult}
              onContinue={() => void onContinueAfterReveal()}
              isContinuing={isLoading}
            />
          ) : !isChooserReady || !turn ? (
            <PassDeviceScreen
              playerName={match.chooserDisplayName}
              roundLabel={roundLabel}
              remainingCards={chooserStanding?.remainingCards ?? 0}
              score={chooserStanding?.score ?? 0}
              isSuddenDeath={isSuddenDeath}
              onConfirmReady={() => void onConfirmPassDevice()}
              isLoading={isLoading}
            />
          ) : (
            <section aria-label="Play your top card" className="space-y-6">
              <div className="animate-fade-in space-y-1 text-center">
                <h1 className="font-display text-4xl uppercase leading-none text-white sm:text-5xl">
                  {turn.chooserDisplayName}&apos;s <span className="text-[#38BDF8]">Top Card</span>
                </h1>
                <p className="text-xs text-[#94A3B8]">
                  {isLoading ? 'Revealing cards...' : 'Tap any stat to play immediately'}
                </p>
              </div>

              <div className="animate-card-draw">
                <PlayerCardFace
                  player={turn.chooserPrivateCard}
                  availableCategories={turn.availableCategories}
                  selectedCategory={selectedCategory}
                  onSelectCategory={(category) => void onCallCategory(category)}
                  disabled={isLoading}
                  stackCount={chooserStanding?.remainingCards ?? 1}
                  eyebrow={`Top card · ${chooserStanding?.remainingCards ?? 1} left`}
                />
              </div>

              <div className="pt-2">
                <div className="flex flex-wrap items-start justify-center gap-5 border-t border-white/10 pt-6">
                  {turn.opponents.map((opp, idx) => {
                    const oppStanding = match.standings.find((s) => s.participantId === opp.participantId);
                    return (
                      <div
                        key={opp.participantId}
                        style={{ animationDelay: `${120 + idx * 80}ms` }}
                        className="animate-card-draw"
                      >
                        <PlayerCardBack
                          ownerName={opp.displayName}
                          remainingCards={opp.remainingCards}
                          score={oppStanding?.score}
                          compact
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Toggleable Live Chat + GIF Side Panel during Match */}
        {chatOpen && roomSession && onChatMessage && (
          <aside className="lg:col-span-4">
            <RoomChatPanel
              roomCode={roomSession.room.code}
              seatToken={roomSession.seatToken}
              currentParticipantId={roomSession.participantId}
              currentDisplayName={currentMember?.displayName ?? 'Player'}
              messages={chatMessages}
              onMessageSent={onChatMessage}
              compact
              onClose={() => setChatOpen(false)}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
