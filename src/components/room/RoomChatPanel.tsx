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
      aria-label="Live room chat"
      className={`flex flex-col rounded-2xl border border-white/10 bg-[#0C0D10] overflow-hidden ${
        compact ? 'h-[430px]' : 'h-[420px]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#08090C] px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-live-ping absolute inline-flex h-full w-full rounded-full bg-[#38BDF8] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#38BDF8]" />
          </span>
          <h2 className="font-display truncate text-sm uppercase tracking-[0.06em] text-white">
            Live Chat · <span className="font-mono-stat text-[#94A3B8]">{roomCode}</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-medium text-[#64748B] truncate max-w-[110px]">
            as {currentDisplayName}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center px-4">
            <SmilePlus className="h-6 w-6 text-[#38BDF8]/70" aria-hidden="true" />
            <p className="text-xs font-semibold text-[#CBD5E1]">No messages yet</p>
            <p className="text-[11px] text-[#64748B]">
              Drop a message or tap <span className="text-white font-semibold">GIF</span> to hype the match.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.participantId === currentParticipantId;
            return (
              <div
                key={msg.id}
                className={`animate-fade-in flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] text-[#64748B]">
                  <span className={isMine ? 'font-semibold text-[#38BDF8]' : 'font-semibold text-[#CBD5E1]'}>
                    {msg.displayName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-stat">{formatMessageTime(msg.timestamp)}</span>
                </div>
                <div
                  className={`max-w-[85%] overflow-hidden rounded-xl border ${
                    isMine
                      ? 'border-[#38BDF8]/35 bg-[#111B27] text-white'
                      : 'border-white/10 bg-[#14161C] text-[#E2E8F0]'
                  }`}
                >
                  {msg.gifUrl && (
                    <img
                      src={msg.gifUrl}
                      alt={msg.gifTitle || 'Reaction GIF'}
                      className="block max-h-[140px] w-full object-cover bg-[#050507]"
                    />
                  )}
                  {msg.text && (
                    <p className="px-3 py-2 text-xs leading-relaxed break-words">{msg.text}</p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* GIF Picker Tray */}
      {gifOpen && (
        <div className="animate-fade-in border-t border-white/10 bg-[#08090C] p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
              <input
                type="text"
                value={gifQuery}
                onChange={(e) => setGifQuery(e.target.value)}
                placeholder="Filter reactions (six, wicket, boom...)"
                aria-label="Filter GIF reactions"
                className="h-8 w-full rounded-lg border border-white/10 bg-[#111318] pl-8 pr-2.5 text-xs text-white placeholder-[#64748B] focus:border-[#38BDF8]"
              />
            </div>
            <button
              type="button"
              onClick={() => setGifOpen(false)}
              className="h-8 px-2 text-xs font-semibold text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid max-h-[148px] grid-cols-4 gap-1.5 overflow-y-auto pr-0.5">
            {filteredGifs.map((gif) => (
              <button
                key={gif.id}
                type="button"
                disabled={sending}
                onClick={() => void sendPayload({ gifUrl: gif.url, gifTitle: gif.title })}
                aria-label={`Send ${gif.title} GIF`}
                className="group relative overflow-hidden rounded-lg border border-white/10 bg-[#050507] transition-all hover:border-[#38BDF8] hover:scale-[1.03] cursor-pointer"
              >
                <img
                  src={gif.url}
                  alt={gif.title}
                  className="aspect-[16/10] w-full object-cover"
                />
              </button>
            ))}
          </div>

          <form onSubmit={handleSendCustomGif} className="flex gap-1.5">
            <input
              type="url"
              value={customGifUrl}
              onChange={(e) => setCustomGifUrl(e.target.value)}
              placeholder="Or paste https://... GIF URL"
              aria-label="Custom HTTPS GIF URL"
              className="h-8 flex-1 rounded-lg border border-white/10 bg-[#111318] px-2.5 text-[11px] text-white placeholder-[#64748B] focus:border-[#38BDF8]"
            />
            <button
              type="submit"
              disabled={sending || !customGifUrl.trim()}
              className="h-8 rounded-lg bg-white px-2.5 text-[11px] font-bold text-[#050507] disabled:opacity-40 hover:bg-[#E2E8F0] cursor-pointer"
            >
              Send GIF
            </button>
          </form>
        </div>
      )}

      {/* Error */}
      {error && (
        <p className="border-t border-[#F43F5E]/30 bg-[#1B0A10] px-3 py-1.5 text-[11px] text-[#FDA4AF]">
          {error}
        </p>
      )}

      {/* Input Composer */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-white/10 bg-[#08090C] p-2.5">
        <button
          type="button"
          onClick={() => setGifOpen((v) => !v)}
          aria-pressed={gifOpen}
          aria-label="Open GIF picker"
          className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors cursor-pointer ${
            gifOpen
              ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]'
              : 'border-white/12 bg-[#13151B] text-[#CBD5E1] hover:border-white/30 hover:text-white'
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
          placeholder="Message the room..."
          aria-label="Chat message"
          className="h-9 flex-1 rounded-lg border border-white/10 bg-[#13151B] px-3 text-xs text-white placeholder-[#64748B] focus:border-[#38BDF8]"
        />

        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send message"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#050507] transition-all hover:bg-[#E2E8F0] disabled:opacity-35 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
