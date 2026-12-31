import { Image as ImageIcon, Search, Send, SmilePlus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RoomChatMessageDto } from '../../types/api.ts';
import { ApiClientError, apiClient } from '../../services/apiClient.ts';

export interface CuratedGifItem {
  id: string;
  title: string;
  tags: string[];
  url: string;
}

export const CURATED_GIFS: CuratedGifItem[] = [
  { id: 'six', title: 'SIX!', tags: ['six', 'maximum', 'hit', 'bat', 'hype'], url: '/gifs/six.gif' },
  { id: 'wicket', title: 'OUT!', tags: ['wicket', 'out', 'bowled', 'stumps', 'timber'], url: '/gifs/wicket.gif' },
  { id: 'boom', title: 'BOOM!', tags: ['boom', 'massive', 'stat', 'win', 'call'], url: '/gifs/boom.gif' },
  { id: 'clutch', title: 'CLUTCH!', tags: ['clutch', 'cold', 'nerve', 'save', 'ice'], url: '/gifs/clutch.gif' },
  { id: 'fire', title: 'ON FIRE', tags: ['fire', 'hot', 'streak', 'heat', 'unstoppable'], url: '/gifs/fire.gif' },
  { id: 'oops', title: 'OOPS!', tags: ['oops', 'unlucky', 'fail', 'miss', 'close'], url: '/gifs/oops.gif' },
  { id: 'gg', title: 'GG!', tags: ['gg', 'good game', 'fair', 'respect', 'nice'], url: '/gifs/gg.gif' },
  { id: 'trophy', title: 'CHAMP!', tags: ['champ', 'trophy', 'winner', 'sudden death', 'crown'], url: '/gifs/trophy.gif' },
];

interface RoomChatPanelProps {
  roomCode: string;
  seatToken: string;
  currentParticipantId: string;
  currentDisplayName: string;
  messages: RoomChatMessageDto[];
  onMessageSent: (message: RoomChatMessageDto) => void;
  compact?: boolean;
  localMode?: boolean;
  onClose?: () => void;
}

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function RoomChatPanel({
  roomCode,
  seatToken,
  currentParticipantId,
  currentDisplayName,
  messages,
  onMessageSent,
  compact = false,
  localMode = false,
  onClose,
}: RoomChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [gifOpen, setGifOpen] = useState(false);
  const [gifQuery, setGifQuery] = useState('');
  const [customGifUrl, setCustomGifUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const filteredGifs = useMemo(() => {
    const q = gifQuery.trim().toLowerCase();
    if (!q) return CURATED_GIFS;
    return CURATED_GIFS.filter(
      (g) => g.title.toLowerCase().includes(q) || g.tags.some((t) => t.includes(q)),
    );
  }, [gifQuery]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  const sendPayload = async (payload: { text?: string; gifUrl?: string; gifTitle?: string }) => {
    if (localMode) {
      const localMsg: RoomChatMessageDto = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        roomCode: roomCode || 'TABLE',
        participantId: currentParticipantId,
        displayName: currentDisplayName,
        text: payload.text ?? null,
        gifUrl: payload.gifUrl ?? null,
        gifTitle: payload.gifTitle ?? null,
        timestamp: new Date().toISOString(),
      };
      onMessageSent(localMsg);
      setDraft('');
      setCustomGifUrl('');
      setGifOpen(false);
      return;
    }

    setSending(true);
    setError(null);
    try {
      const res = await apiClient.sendRoomChat(roomCode, seatToken, payload);
      onMessageSent(res.message);
      setDraft('');
      setCustomGifUrl('');
      setGifOpen(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not send message.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    void sendPayload({ text });
  };

  const handleSendCustomGif = (e: FormEvent) => {
    e.preventDefault();
    const url = customGifUrl.trim();
    if (!url || sending) return;
    void sendPayload({ gifUrl: url, gifTitle: 'Custom GIF' });
  };

  return (
    <section
      aria-label="Table chat"
      className={`flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f12] ${
        compact ? 'h-[432px]' : 'h-[430px]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#090a0d] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#d4a84f]" aria-hidden="true" />
          <h2 className="font-display truncate text-xs uppercase tracking-[0.08em] text-[#f5f5f7]">
            {localMode ? 'Table Chat' : `Room Chat · ${roomCode}`}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="max-w-[96px] truncate text-[11px] font-medium text-[#8b929e]">
            {currentDisplayName}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat"
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/14 text-[#8b929e] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto px-3 py-2.5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center px-4">
            <SmilePlus className="h-5 w-5 text-[#8b929e]" aria-hidden="true" />
            <p className="text-xs font-semibold text-[#e2e5ea]">No messages yet</p>
            <p className="text-[11px] text-[#8b929e]">
              Send a message or tap <span className="font-semibold text-[#f5f5f7]">GIF</span> to react.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.participantId === currentParticipantId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-0.5 flex items-center gap-1 px-1 text-[10px] text-[#8b929e]">
                  <span className={isMine ? 'font-semibold text-[#d4a84f]' : 'font-semibold text-[#c8cdd6]'}>
                    {msg.displayName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-stat text-[9px]">{formatMessageTime(msg.timestamp)}</span>
                </div>
                <div
                  className={`max-w-[85%] overflow-hidden rounded-xl border ${
                    isMine
                      ? 'border-white/20 bg-[#1a1c21] text-[#f5f5f7]'
                      : 'border-white/10 bg-[#121419] text-[#dce0e6]'
                  }`}
                >
                  {msg.gifUrl && (
                    <img
                      src={msg.gifUrl}
                      alt={msg.gifTitle || 'Reaction GIF'}
                      className="block max-h-[120px] w-full bg-[#07080a] object-cover"
                    />
                  )}
                  {msg.text && (
                    <p className="px-2.5 py-1.5 text-xs leading-relaxed break-words">{msg.text}</p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* GIF Picker Tray */}
      {gifOpen && (
        <div className="border-t border-white/10 bg-[#090a0d] p-2.5 space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#68707d]" aria-hidden="true" />
              <input
                type="text"
                value={gifQuery}
                onChange={(e) => setGifQuery(e.target.value)}
                placeholder="Filter (six, wicket, boom...)"
                aria-label="Filter GIF reactions"
                className="h-8 w-full rounded-lg border border-white/10 bg-[#121419] pl-7 pr-2 text-xs text-white placeholder-[#68707d] focus:border-white/40"
              />
            </div>
            <button
              type="button"
              onClick={() => setGifOpen(false)}
              className="h-8 px-1.5 text-[11px] font-semibold text-[#8b929e] hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid max-h-[132px] grid-cols-4 gap-1.5 overflow-y-auto">
            {filteredGifs.map((gif) => (
              <button
                key={gif.id}
                type="button"
                disabled={sending}
                onClick={() => void sendPayload({ gifUrl: gif.url, gifTitle: gif.title })}
                aria-label={`Send ${gif.title} GIF`}
                className="overflow-hidden rounded-md border border-white/10 bg-[#07080a] hover:border-white/50 cursor-pointer"
              >
                <img
                  src={gif.url}
                  alt={gif.title}
                  className="aspect-[16/10] w-full object-cover"
                />
              </button>
            ))}
          </div>

          {!localMode && (
            <form onSubmit={handleSendCustomGif} className="flex gap-1.5">
              <input
                type="url"
                value={customGifUrl}
                onChange={(e) => setCustomGifUrl(e.target.value)}
                placeholder="Or paste https://... GIF URL"
                aria-label="Custom HTTPS GIF URL"
                className="h-7 flex-1 rounded-md border border-white/10 bg-[#121419] px-2 text-[11px] text-white placeholder-[#68707d] focus:border-white/40"
              />
              <button
                type="submit"
                disabled={sending || !customGifUrl.trim()}
                className="h-7 rounded-md bg-[#f5f5f7] px-2.5 text-[11px] font-bold text-[#0a0b0d] disabled:opacity-40 cursor-pointer"
              >
                Send
              </button>
            </form>
          )}
        </div>
      )}

      {error && (
        <p className="border-t border-white/15 bg-[#1b1414] px-3 py-1.5 text-[11px] text-[#e5a3a3]">
          {error}
        </p>
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 border-t border-white/10 bg-[#090a0d] p-2">
        <button
          type="button"
          onClick={() => setGifOpen((v) => !v)}
          aria-pressed={gifOpen}
          aria-label="Open GIF picker"
          className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold cursor-pointer ${
            gifOpen
              ? 'border-white/40 bg-[#1b1e24] text-white'
              : 'border-white/12 bg-[#121419] text-[#c8cdd6] hover:border-white/30'
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          GIF
        </button>

        <input
          type="text"
          value={draft}
          maxLength={240}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Say something..."
          aria-label="Chat message"
          className="h-8 flex-1 rounded-lg border border-white/10 bg-[#121419] px-2.5 text-xs text-white placeholder-[#68707d] focus:border-white/40"
        />

        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send message"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f5f5f7] text-[#0a0b0d] hover:bg-white disabled:opacity-35 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
