import { useCallback, useEffect, useState } from 'react';
import type {
  CelebrationPayloadDto,
  MatchSnapshotDto,
  PlayerPoolId,
  RoomChatMessageDto,
  RoomSessionDto,
  RoomSnapshotDto,
} from './types/api.ts';
import type { AppPage } from './types/game.ts';
import { CelebrationBanner } from './components/celebration/CelebrationBanner.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { useCelebration } from './hooks/useCelebration.ts';
import { useMatchController } from './hooks/useMatchController.ts';
import { CreateRoomPage } from './pages/CreateRoomPage.tsx';
import { FinalResultPage } from './pages/FinalResultPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { HowToPlayPage } from './pages/HowToPlayPage.tsx';
import { JoinRoomPage } from './pages/JoinRoomPage.tsx';
import { MatchPage } from './pages/MatchPage.tsx';
import { MatchSetupPage } from './pages/MatchSetupPage.tsx';
import { PlayerStatsPage } from './pages/PlayerStatsPage.tsx';
import { RoomLobbyPage } from './pages/RoomLobbyPage.tsx';

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('home');
  const [initialPoolId, setInitialPoolId] = useState<PlayerPoolId>('ALL');
  const [initialJoinCode, setInitialJoinCode] = useState('');
  const [roomSession, setRoomSession] = useState<RoomSessionDto | null>(null);
  const [roomSessions, setRoomSessions] = useState<RoomSessionDto[]>([]);
  const [chatMessages, setChatMessages] = useState<RoomChatMessageDto[]>([]);
  const [roomNotice, setRoomNotice] = useState<string | null>(null);

  const controller = useMatchController();
  const celebration = useCelebration();
  const hasActiveMatch = Boolean(controller.match && controller.match.status !== 'COMPLETED');

  // Support direct shareable invite links like ?room=K7P4M2
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      const cleaned = roomParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (cleaned) {
        setInitialJoinCode(cleaned);
        setCurrentPage('join-room');
      }
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [currentPage]);

  const appendChatMessage = useCallback((message: RoomChatMessageDto) => {
    setChatMessages((prev) =>
      prev.some((m) => m.id === message.id) ? prev : [...prev, message].slice(-100),
    );
  }, []);

  const replaceChatMessages = useCallback((messages: RoomChatMessageDto[]) => {
    setChatMessages((prev) => {
      const merged = [...prev];
      for (const msg of messages) {
        if (!merged.some((existing) => existing.id === msg.id)) {
          merged.push(msg);
        }
      }
      return merged.slice(-100);
    });
  }, []);

  // Keep a single room-scoped SSE stream alive across Lobby and Match
  const activeRoomCode = roomSession?.room.code ?? null;
  const handleRoomUpdated = useCallback((room: RoomSnapshotDto) => {
    setRoomSession((prev) => (prev && prev.room.code === room.code ? { ...prev, room } : prev));
    setRoomSessions((prev) =>
      prev.map((s) => (s.room.code === room.code ? { ...s, room } : s)),
    );
  }, []);

  const handleRoomMatchStarted = useCallback(
    (snapshot: MatchSnapshotDto) => {
      controller.attachMatch(snapshot);
      setCurrentPage('match');
    },
    [controller],
  );

  const handleMemberKicked = useCallback(
    (kickedParticipantId: string, roomCode: string) => {
      setRoomSessions((prev) =>
        prev.filter(
          (s) => !(s.room.code === roomCode && s.participantId === kickedParticipantId),
        ),
      );
      setRoomSession((prev) => {
        if (prev && prev.room.code === roomCode && prev.participantId === kickedParticipantId) {
          setRoomNotice('You were removed from the room by the host.');
          setChatMessages([]);
          setCurrentPage('home');
          return null;
        }
        return prev;
      });
    },
    [],
  );

  useEffect(() => {
    if (!activeRoomCode) return;
    const source = new EventSource(`/api/rooms/${encodeURIComponent(activeRoomCode)}/events`);
    source.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as {
          type?: string;
          room?: RoomSnapshotDto;
          message?: RoomChatMessageDto;
          messages?: RoomChatMessageDto[];
          participantId?: string;
          celebration?: CelebrationPayloadDto;
        };
        if (parsed.type === 'room:updated' && parsed.room) {
          handleRoomUpdated(parsed.room);
        } else if (parsed.type === 'room:chat:init' && Array.isArray(parsed.messages)) {
          replaceChatMessages(parsed.messages);
        } else if (parsed.type === 'room:chat' && parsed.message) {
          appendChatMessage(parsed.message);
        } else if (parsed.type === 'room:kicked' && parsed.participantId) {
          handleMemberKicked(parsed.participantId, activeRoomCode);
        } else if (parsed.type === 'room:celebration' && parsed.celebration) {
          celebration.handleServerEvent(parsed.celebration, {
            isTableWideEvent: true,
          });
        }
      } catch {
        // Ignore malformed SSE event
      }
    };
    return () => {
      source.close();
    };
  }, [
    activeRoomCode,
    handleRoomUpdated,
    appendChatMessage,
    replaceChatMessages,
    handleMemberKicked,
    celebration.handleServerEvent,
  ]);

  const handleStartMatch = async (names: string[], poolId: PlayerPoolId) => {
    const started = await controller.startMatch(names, poolId);
    if (started) {
      setRoomSession(null);
      setRoomSessions([]);
      setChatMessages([]);
      setCurrentPage('match');
    }
  };

  const handleCreateRoomWithPool = (poolId: PlayerPoolId) => {
    setInitialPoolId(poolId);
    setCurrentPage('create-room');
  };

  const handleRoomCreated = (session: RoomSessionDto) => {
    setRoomSession(session);
    setRoomSessions([session]);
    setChatMessages([]);
    setInitialJoinCode(session.room.code);
    setCurrentPage('room-lobby');
  };

  const handleRoomJoined = (session: RoomSessionDto) => {
    if (roomSession?.room.code !== session.room.code) {
      setChatMessages([]);
    }
    setRoomSession(session);
    setRoomSessions((prev) => {
      const sameRoom = prev.filter((s) => s.room.code === session.room.code);
      const exists = sameRoom.some((s) => s.participantId === session.participantId);
      if (exists) {
        return sameRoom.map((s) => (s.participantId === session.participantId ? session : s));
      }
      return [...sameRoom, session];
    });
    setCurrentPage('room-lobby');
  };

  const handleRegisterExtraSession = useCallback((session: RoomSessionDto) => {
    setRoomSessions((prev) => {
      const sameRoom = prev.filter((s) => s.room.code === session.room.code);
      if (sameRoom.some((s) => s.participantId === session.participantId)) {
        return sameRoom.map((s) =>
          s.participantId === session.participantId ? session : { ...s, room: session.room },
        );
      }
      return [...sameRoom.map((s) => ({ ...s, room: session.room })), session];
    });
    setRoomSession((prev) =>
      prev && prev.room.code === session.room.code ? { ...prev, room: session.room } : prev,
    );
  }, []);

  const handleSwitchSession = useCallback((participantId: string) => {
    setRoomSessions((prev) => {
      const target = prev.find((s) => s.participantId === participantId);
      if (target) setRoomSession(target);
      return prev;
    });
  }, []);

  const handleOpenJoinWithCode = useCallback((code: string) => {
    setInitialJoinCode(code);
    setCurrentPage('join-room');
  }, []);

  const handleLeaveRoom = () => {
    setRoomSession(null);
    setRoomSessions([]);
    setChatMessages([]);
    setCurrentPage('home');
  };

  const handleContinue = async () => {
    const destination = await controller.continueAfterReveal();
    if (destination === 'result') {
      setCurrentPage('result');
    } else if (destination === 'match') {
      setCurrentPage('match');
    }
  };

  const handleAbandonMatch = () => {
    controller.resetMatch();
    setRoomSession(null);
    setRoomSessions([]);
    setChatMessages([]);
    setCurrentPage('home');
  };

  const handlePlayAgain = () => {
    controller.resetMatch();
    setRoomSession(null);
    setRoomSessions([]);
    setChatMessages([]);
    setCurrentPage('create-room');
  };

  return (
    <AppShell
      currentPage={currentPage}
      onNavigate={setCurrentPage}
      hasActiveMatch={hasActiveMatch}
    >
      <CelebrationBanner
        celebration={celebration.activeCelebration}
        onDismiss={celebration.dismiss}
      />

      {roomNotice && (
        <div
          role="alert"
          className="mx-auto mb-5 flex max-w-xl items-center justify-between gap-3 rounded-xl border border-white/14 bg-[#0C0D10] px-4 py-3 text-sm text-[#E2E8F0]"
        >
          <span>{roomNotice}</span>
          <button
            type="button"
            onClick={() => setRoomNotice(null)}
            className="text-xs font-semibold text-[#38BDF8] hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {currentPage === 'home' && (
        <HomePage
          onNavigate={setCurrentPage}
          onCreateRoomWithPool={handleCreateRoomWithPool}
          hasActiveMatch={hasActiveMatch}
        />
      )}

      {currentPage === 'create-room' && (
        <CreateRoomPage
          initialPoolId={initialPoolId}
          onRoomCreated={handleRoomCreated}
          onSwitchToJoin={() => setCurrentPage('join-room')}
        />
      )}

      {currentPage === 'join-room' && (
        <JoinRoomPage
          initialCode={initialJoinCode}
          onRoomJoined={handleRoomJoined}
          onSwitchToCreate={() => setCurrentPage('create-room')}
        />
      )}

      {currentPage === 'room-lobby' && roomSession && (
        <RoomLobbyPage
          session={roomSession}
          availableSessions={roomSessions.filter((s) => s.room.code === roomSession.room.code)}
          chatMessages={chatMessages}
          onChatMessage={appendChatMessage}
          onSwitchSession={handleSwitchSession}
          onExtraSessionJoined={handleRegisterExtraSession}
          onOpenJoinWithCode={handleOpenJoinWithCode}
          onRoomUpdated={handleRoomUpdated}
          onMatchStarted={handleRoomMatchStarted}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {currentPage === 'setup' && (
        <MatchSetupPage
          onStartMatch={handleStartMatch}
          isLoading={controller.isLoading}
          apiError={controller.error}
          onClearError={controller.clearError}
        />
      )}

      {currentPage === 'match' && (
        <MatchPage
          match={controller.match}
          isDealPreview={controller.isDealPreview}
          inspectedIds={controller.inspectedIds}
          activeHand={controller.activeHand}
          turn={controller.turn}
          roundResult={controller.roundResult}
          isChooserReady={controller.isChooserReady}
          selectedCategory={controller.selectedCategory}
          isLoading={controller.isLoading}
          error={controller.error}
          roomSession={roomSession}
          chatMessages={chatMessages}
          onChatMessage={appendChatMessage}
          onRequestHand={controller.openDealtHand}
          onCloseHand={controller.closeDealtHand}
          onBeginRoundOne={controller.beginRoundOne}
          onCallCategory={controller.submitCategory}
          onConfirmPassDevice={controller.revealChooserTurn}
          onHideTurn={controller.hideChooserTurn}
          onContinueAfterReveal={handleContinue}
          onGoToSetup={() => setCurrentPage('create-room')}
          onAbandonMatch={handleAbandonMatch}
        />
      )}

      {currentPage === 'result' && (
        <FinalResultPage
          result={controller.finalResult}
          reduceMotion={celebration.preferences.reduceMotion}
          onPlayAgain={handlePlayAgain}
          onNavigate={setCurrentPage}
        />
      )}

      {currentPage === 'players' && <PlayerStatsPage />}

      {currentPage === 'how-to-play' && <HowToPlayPage onNavigate={setCurrentPage} />}
    </AppShell>
  );
}
