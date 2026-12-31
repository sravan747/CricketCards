import type {
  ApiErrorResponse,
  CreateMatchRequestDto,
  FinalResultDto,
  HealthResponseDto,
  MatchMode,
  MatchSnapshotDto,
  ParticipantHandDto,
  PlayerDto,
  PlayerImagesResponseDto,
  PlayerPoolId,
  PlayerPoolInfoDto,
  PlayersListResponseDto,
  PlayRoundRequestDto,
  RoomChatMessageDto,
  RoomSessionDto,
  RoomSnapshotDto,
  RoundResultDto,
  StatCategory,
  TeamsOverviewResponseDto,
  TurnStateDto,
  CricketGender,
} from '../types/api.ts';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly errorCode: string;
  public readonly fieldErrors?: Record<string, string>;
  public readonly isNetworkError: boolean;

  constructor(options: {
    message: string;
    status: number;
    errorCode: string;
    fieldErrors?: Record<string, string>;
    isNetworkError?: boolean;
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.errorCode = options.errorCode;
    this.fieldErrors = options.fieldErrors;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

export interface PlayersQuery {
  search?: string;
  country?: string;
  pool?: PlayerPoolId | string;
  gender?: CricketGender;
}

export interface CricketCardBattleApi {
  getHealth(): Promise<HealthResponseDto>;
  getPools(): Promise<{ pools: PlayerPoolInfoDto[] }>;
  getPlayers(query?: PlayersQuery): Promise<PlayersListResponseDto>;
  getTeams(): Promise<TeamsOverviewResponseDto>;
  getPlayerById(id: string): Promise<PlayerDto>;
  getPlayerImages(): Promise<PlayerImagesResponseDto>;
  createRoom(input: {
    hostName: string;
    poolId: PlayerPoolId;
    maxPlayers?: number;
    gameMode?: MatchMode;
    cardsPerPlayer?: number;
    maxRounds?: number;
    balanceShuffle?: boolean;
  }): Promise<RoomSessionDto>;
  getRoom(code: string): Promise<RoomSnapshotDto>;
  joinRoom(code: string, displayName: string): Promise<RoomSessionDto>;
  addLocalRoomPlayer(code: string, seatToken: string, displayName: string): Promise<RoomSnapshotDto>;
  removeRoomMember(code: string, seatToken: string, participantId: string): Promise<RoomSnapshotDto>;
  updateRoomPool(
    code: string,
    seatToken: string,
    poolId: PlayerPoolId,
    maxPlayers?: number,
    settings?: {
      gameMode?: MatchMode;
      cardsPerPlayer?: number;
      maxRounds?: number;
      balanceShuffle?: boolean;
    },
  ): Promise<RoomSnapshotDto>;
  startRoomMatch(code: string, seatToken: string): Promise<{ room: RoomSnapshotDto; match: MatchSnapshotDto }>;
  getRoomChat(code: string): Promise<{ messages: RoomChatMessageDto[] }>;
  sendRoomChat(
    code: string,
    seatToken: string,
    payload: { text?: string; gifUrl?: string; gifTitle?: string },
  ): Promise<{ message: RoomChatMessageDto }>;
  createMatch(request: CreateMatchRequestDto): Promise<MatchSnapshotDto>;
  getMatch(matchId: string): Promise<MatchSnapshotDto>;
  getTurn(matchId: string): Promise<TurnStateDto>;
  playRound(matchId: string, category: StatCategory): Promise<RoundResultDto>;
  continueMatch(matchId: string): Promise<MatchSnapshotDto>;
  getResult(matchId: string): Promise<FinalResultDto>;
}

/**
 * Same-origin REST client calling the built-in Node.js game server under /api/*.
 */
export class RestApiClient implements CricketCardBattleApi {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(
    baseUrl = '',
    fetchImpl: typeof fetch = (input, init) => globalThis.fetch(input, init),
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    let response: Response;

    try {
      const fetchFn = this.fetchImpl;
      response = await fetchFn(url, {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
          ...(init?.headers ?? {}),
        },
      });
    } catch {
      throw new ApiClientError({
        message: 'Unable to reach the game server. Please check your connection and try again.',
        status: 0,
        errorCode: 'NETWORK_ERROR',
        isNetworkError: true,
      });
    }

    if (!response.ok) {
      let parsedError: Partial<ApiErrorResponse> | null = null;
      try {
        parsedError = (await response.json()) as Partial<ApiErrorResponse>;
      } catch {
        parsedError = null;
      }

      throw new ApiClientError({
        message:
          parsedError?.message ||
          `Request failed (${response.status} ${response.statusText || 'Error'}).`,
        status: response.status,
        errorCode: parsedError?.error || `HTTP_${response.status}`,
        fieldErrors: parsedError?.fieldErrors,
      });
    }

    return (await response.json()) as T;
  }

  getHealth(): Promise<HealthResponseDto> {
    return this.request<HealthResponseDto>('/api/health');
  }

  getPools(): Promise<{ pools: PlayerPoolInfoDto[] }> {
    return this.request<{ pools: PlayerPoolInfoDto[] }>('/api/pools');
  }

  getPlayers(query?: PlayersQuery): Promise<PlayersListResponseDto> {
    const params = new URLSearchParams();
    if (query?.search?.trim()) {
      params.set('search', query.search.trim());
    }
    if (query?.country?.trim() && query.country !== 'ALL') {
      params.set('country', query.country.trim());
    }
    if (query?.pool?.trim() && query.pool !== 'ALL') {
      params.set('pool', query.pool.trim());
    }
    if (query?.gender) {
      params.set('gender', query.gender);
    }
    const qs = params.toString();
    return this.request<PlayersListResponseDto>(`/api/players${qs ? `?${qs}` : ''}`);
  }

  getTeams(): Promise<TeamsOverviewResponseDto> {
    return this.request<TeamsOverviewResponseDto>('/api/teams');
  }

  getPlayerById(id: string): Promise<PlayerDto> {
    return this.request<PlayerDto>(`/api/players/${encodeURIComponent(id)}`);
  }

  getPlayerImages(): Promise<PlayerImagesResponseDto> {
    return this.request<PlayerImagesResponseDto>('/api/player-images');
  }

  createRoom(input: {
    hostName: string;
    poolId: PlayerPoolId;
    maxPlayers?: number;
    gameMode?: MatchMode;
    cardsPerPlayer?: number;
    maxRounds?: number;
    balanceShuffle?: boolean;
  }): Promise<RoomSessionDto> {
    return this.request<RoomSessionDto>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  getRoom(code: string): Promise<RoomSnapshotDto> {
    return this.request<RoomSnapshotDto>(`/api/rooms/${encodeURIComponent(code)}`);
  }

  joinRoom(code: string, displayName: string): Promise<RoomSessionDto> {
    return this.request<RoomSessionDto>(`/api/rooms/${encodeURIComponent(code)}/join`, {
      method: 'POST',
      body: JSON.stringify({ displayName }),
    });
  }

  addLocalRoomPlayer(
    code: string,
    seatToken: string,
    displayName: string,
  ): Promise<RoomSnapshotDto> {
    return this.request<RoomSnapshotDto>(`/api/rooms/${encodeURIComponent(code)}/local-players`, {
      method: 'POST',
      headers: { 'X-Player-Token': seatToken },
      body: JSON.stringify({ displayName }),
    });
  }

  removeRoomMember(
    code: string,
    seatToken: string,
    participantId: string,
  ): Promise<RoomSnapshotDto> {
    return this.request<RoomSnapshotDto>(
      `/api/rooms/${encodeURIComponent(code)}/members/${encodeURIComponent(participantId)}`,
      {
        method: 'DELETE',
        headers: { 'X-Player-Token': seatToken },
      },
    );
  }

  updateRoomPool(
    code: string,
    seatToken: string,
    poolId: PlayerPoolId,
    maxPlayers?: number,
    settings?: {
      gameMode?: MatchMode;
      cardsPerPlayer?: number;
      maxRounds?: number;
      balanceShuffle?: boolean;
    },
  ): Promise<RoomSnapshotDto> {
    return this.request<RoomSnapshotDto>(`/api/rooms/${encodeURIComponent(code)}/pool`, {
      method: 'PATCH',
      headers: { 'X-Player-Token': seatToken },
      body: JSON.stringify({ poolId, maxPlayers, ...settings }),
    });
  }

  startRoomMatch(
    code: string,
    seatToken: string,
  ): Promise<{ room: RoomSnapshotDto; match: MatchSnapshotDto }> {
    return this.request<{ room: RoomSnapshotDto; match: MatchSnapshotDto }>(
      `/api/rooms/${encodeURIComponent(code)}/start`,
      {
        method: 'POST',
        headers: { 'X-Player-Token': seatToken },
      },
    );
  }

  getRoomChat(code: string): Promise<{ messages: RoomChatMessageDto[] }> {
    return this.request<{ messages: RoomChatMessageDto[] }>(
      `/api/rooms/${encodeURIComponent(code)}/chat`,
    );
  }

  sendRoomChat(
    code: string,
    seatToken: string,
    payload: { text?: string; gifUrl?: string; gifTitle?: string },
  ): Promise<{ message: RoomChatMessageDto }> {
    return this.request<{ message: RoomChatMessageDto }>(
      `/api/rooms/${encodeURIComponent(code)}/chat`,
      {
        method: 'POST',
        headers: { 'X-Player-Token': seatToken },
        body: JSON.stringify(payload),
      },
    );
  }

  createMatch(request: CreateMatchRequestDto): Promise<MatchSnapshotDto> {
    return this.request<MatchSnapshotDto>('/api/matches', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  getMatch(matchId: string): Promise<MatchSnapshotDto> {
    return this.request<MatchSnapshotDto>(`/api/matches/${encodeURIComponent(matchId)}`);
  }

  getDealtHand(matchId: string, participantId: string): Promise<ParticipantHandDto> {
    return this.request<ParticipantHandDto>(
      `/api/matches/${encodeURIComponent(matchId)}/players/${encodeURIComponent(participantId)}/hand`,
    );
  }

  getTurn(matchId: string): Promise<TurnStateDto> {
    return this.request<TurnStateDto>(`/api/matches/${encodeURIComponent(matchId)}/turn`);
  }

  playRound(matchId: string, category: StatCategory): Promise<RoundResultDto> {
    const body: PlayRoundRequestDto = { category };
    return this.request<RoundResultDto>(
      `/api/matches/${encodeURIComponent(matchId)}/rounds`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  continueMatch(matchId: string): Promise<MatchSnapshotDto> {
    return this.request<MatchSnapshotDto>(
      `/api/matches/${encodeURIComponent(matchId)}/continue`,
      {
        method: 'POST',
      },
    );
  }

  getResult(matchId: string): Promise<FinalResultDto> {
    return this.request<FinalResultDto>(`/api/matches/${encodeURIComponent(matchId)}/result`);
  }
}

export const apiClient = new RestApiClient();
