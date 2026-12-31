import fs from 'node:fs';
import path from 'node:path';
import type {
  DatasetInfo,
  PlayerDatasetFile,
  PlayerImageDatasetFile,
  PlayerImageMetadata,
  PlayerPoolId,
  PlayerPoolInfo,
  PlayerRecord,
  PlayerSummary,
} from './types.ts';

const DATASET_BASE_DIR = path.resolve(process.cwd(), 'server', 'data');
const DATASET_PATH = path.resolve(DATASET_BASE_DIR, 'players.t20i.json');
const IMAGES_PATH = path.resolve(DATASET_BASE_DIR, 'player-images.json');
const POOLS_PATH = path.resolve(DATASET_BASE_DIR, 'player-pools.json');

if (!DATASET_PATH.startsWith(DATASET_BASE_DIR + path.sep)) {
  throw new Error('Dataset path resolved outside server/data.');
}
if (!IMAGES_PATH.startsWith(DATASET_BASE_DIR + path.sep)) {
  throw new Error('Image metadata path resolved outside server/data.');
}
if (!POOLS_PATH.startsWith(DATASET_BASE_DIR + path.sep)) {
  throw new Error('Pools metadata path resolved outside server/data.');
}

function isSafeHttpsUrl(value: unknown, requiredPrefix?: string): value is string {
  if (typeof value !== 'string' || !value.startsWith('https://')) {
    return false;
  }
  return requiredPrefix ? value.startsWith(requiredPrefix) : true;
}

const rawJson = fs.readFileSync(DATASET_PATH, 'utf8');
const parsed = JSON.parse(rawJson) as PlayerDatasetFile;

if (!Array.isArray(parsed.players) || parsed.players.length < 40) {
  throw new Error('Bundled T20I dataset must contain at least 40 unique players.');
}

const imagesById = new Map<string, PlayerImageMetadata>();
let imageDatasetSource = 'Wikimedia Commons via Wikidata P18';
let imageDatasetGeneratedAt = '';

if (fs.existsSync(IMAGES_PATH)) {
  try {
    const rawImages = fs.readFileSync(IMAGES_PATH, 'utf8');
    const parsedImages = JSON.parse(rawImages) as PlayerImageDatasetFile;
    if (typeof parsedImages.source === 'string') {
      imageDatasetSource = parsedImages.source;
    }
    if (typeof parsedImages.generatedAt === 'string') {
      imageDatasetGeneratedAt = parsedImages.generatedAt;
    }
    if (Array.isArray(parsedImages.images)) {
      for (const entry of parsedImages.images) {
        if (
          entry &&
          entry.verified === true &&
          typeof entry.playerId === 'string' &&
          isSafeHttpsUrl(entry.imageUrl, 'https://upload.wikimedia.org/') &&
          isSafeHttpsUrl(entry.sourcePageUrl, 'https://commons.wikimedia.org/')
        ) {
          const safeLicenseUrl = isSafeHttpsUrl(entry.licenseUrl) ? entry.licenseUrl : null;
          imagesById.set(
            entry.playerId,
            Object.freeze({
              ...entry,
              licenseUrl: safeLicenseUrl,
            }),
          );
        }
      }
    }
  } catch (err) {
    console.warn('Could not load player-images.json; falling back to initials.', err);
  }
}

const playersList: readonly PlayerRecord[] = Object.freeze(
  parsed.players.map((player) =>
    Object.freeze({
      ...player,
      image: imagesById.get(player.id) ?? null,
    }),
  ),
);

const playersById = new Map<string, PlayerRecord>();
for (const player of playersList) {
  playersById.set(player.id, player);
}

interface RawPoolEntry {
  id: PlayerPoolId;
  label: string;
  shortLabel: string;
  description: string;
  playerIds: string[];
}

interface RawPoolsFile {
  note: string;
  pools: Record<PlayerPoolId, RawPoolEntry>;
}

const POOL_ORDER: readonly PlayerPoolId[] = ['ALL', 'ALL_MIX', 'IPL', 'WORLD_CUP', 'INDIA'];
const poolPlayerIds = new Map<PlayerPoolId, Set<string>>();
const poolInfoMap = new Map<PlayerPoolId, PlayerPoolInfo>();

function computePoolFormat(count: number): {
  maxPlayers: number;
  cardsPerPlayer: number;
  regulationRounds: number;
  suddenDeathRounds: number;
} {
  if (count >= 40) {
    return { maxPlayers: 4, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2 };
  }
  if (count >= 30) {
    return { maxPlayers: 3, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2 };
  }
  if (count >= 20) {
    return { maxPlayers: 2, cardsPerPlayer: 10, regulationRounds: 8, suddenDeathRounds: 2 };
  }
  const perPlayer = Math.max(3, Math.floor(count / 2));
  const suddenDeathRounds = perPlayer >= 6 ? 2 : 1;
  return {
    maxPlayers: 2,
    cardsPerPlayer: perPlayer,
    regulationRounds: perPlayer - suddenDeathRounds,
    suddenDeathRounds,
  };
}

if (fs.existsSync(POOLS_PATH)) {
  try {
    const rawPools = fs.readFileSync(POOLS_PATH, 'utf8');
    const parsedPools = JSON.parse(rawPools) as RawPoolsFile;
    for (const poolId of POOL_ORDER) {
      const entry = parsedPools.pools?.[poolId];
      if (!entry) continue;
      const validIds = new Set(entry.playerIds.filter((id) => playersById.has(id)));
      poolPlayerIds.set(poolId, validIds);
      const format = computePoolFormat(validIds.size);
      poolInfoMap.set(
        poolId,
        Object.freeze({
          id: poolId,
          label: entry.label,
          shortLabel: entry.shortLabel,
          description: entry.description,
          playerCount: validIds.size,
          ...format,
        }),
      );
    }
  } catch (err) {
    console.warn('Could not load player-pools.json; falling back to ALL pool only.', err);
  }
}

if (!poolInfoMap.has('ALL')) {
  poolPlayerIds.set('ALL', new Set(playersList.map((p) => p.id)));
  poolInfoMap.set(
    'ALL',
    Object.freeze({
      id: 'ALL',
      label: 'All Players',
      shortLabel: 'All',
      description: 'Full international T20I deck.',
      playerCount: playersList.length,
      ...computePoolFormat(playersList.length),
    }),
  );
}

const poolsList: readonly PlayerPoolInfo[] = Object.freeze(
  POOL_ORDER.map((id) => poolInfoMap.get(id)).filter((x): x is PlayerPoolInfo => Boolean(x)),
);

const availableCountries: readonly string[] = Object.freeze(
  Array.from(new Set(playersList.map((p) => p.country))).sort((a, b) => a.localeCompare(b)),
);

const datasetInfo: DatasetInfo = Object.freeze({
  datasetName: parsed.datasetName,
  source: parsed.source,
  sourceUrl: parsed.sourceUrl,
  repositoryUrl: parsed.repositoryUrl,
  upstreamLicense: parsed.upstreamLicense,
  latestMatchDate: parsed.latestMatchDate,
  playerCount: playersList.length,
});

export function getDatasetInfo(): DatasetInfo {
  return datasetInfo;
}

export function getAllPlayers(): readonly PlayerRecord[] {
  return playersList;
}

export function getPlayerPools(): readonly PlayerPoolInfo[] {
  return poolsList;
}

export function isValidPoolId(raw: unknown): raw is PlayerPoolId {
  return typeof raw === 'string' && poolInfoMap.has(raw as PlayerPoolId);
}

export function getPoolInfo(poolId: PlayerPoolId): PlayerPoolInfo {
  return poolInfoMap.get(poolId) ?? poolInfoMap.get('ALL')!;
}

export function getPlayersByPool(poolId: PlayerPoolId): readonly PlayerRecord[] {
  const idSet = poolPlayerIds.get(poolId);
  if (!idSet || poolId === 'ALL') {
    return playersList;
  }
  return playersList.filter((p) => idSet.has(p.id));
}

export function getPlayerById(id: string): PlayerRecord | null {
  return playersById.get(id) ?? null;
}

export function getPlayerImage(id: string): PlayerImageMetadata | null {
  return imagesById.get(id) ?? null;
}

export function getPlayerImageCredits(): {
  source: string;
  generatedAt: string;
  totalPlayers: number;
  verifiedImagesCount: number;
  credits: Array<PlayerImageMetadata & { playerName: string; country: string }>;
} {
  const credits: Array<PlayerImageMetadata & { playerName: string; country: string }> = [];
  for (const player of playersList) {
    const img = imagesById.get(player.id);
    if (img) {
      credits.push({
        ...img,
        playerName: player.name,
        country: player.country,
      });
    }
  }
  return {
    source: imageDatasetSource,
    generatedAt: imageDatasetGeneratedAt,
    totalPlayers: playersList.length,
    verifiedImagesCount: credits.length,
    credits,
  };
}

export function listPlayers(query?: { search?: string; country?: string; pool?: string }): {
  players: PlayerSummary[];
  countries: string[];
  pools: PlayerPoolInfo[];
  total: number;
  dataset: DatasetInfo;
} {
  const searchTerm = (query?.search ?? '').trim().toLowerCase().slice(0, 80);
  const countryFilter = (query?.country ?? '').trim().toLowerCase().slice(0, 60);
  const poolParam = (query?.pool ?? 'ALL').trim().toUpperCase();
  const activePoolId: PlayerPoolId = isValidPoolId(poolParam) ? poolParam : 'ALL';
  const poolIds = poolPlayerIds.get(activePoolId);

  const filtered = playersList.filter((player) => {
    if (activePoolId !== 'ALL' && poolIds && !poolIds.has(player.id)) {
      return false;
    }
    if (countryFilter && countryFilter !== 'all' && player.country.toLowerCase() !== countryFilter) {
      return false;
    }
    if (searchTerm) {
      const haystack = `${player.name} ${player.country} ${player.countryCode}`.toLowerCase();
      if (!haystack.includes(searchTerm)) {
        return false;
      }
    }
    return true;
  });

  const summaries: PlayerSummary[] = filtered.map((p) => ({
    id: p.id,
    name: p.name,
    country: p.country,
    countryCode: p.countryCode,
    role: p.role,
    matches: p.stats.matches,
    runs: p.stats.runs,
    wickets: p.stats.wickets,
    battingAverage: p.stats.battingAverage,
    bowlingEconomy: p.stats.bowlingEconomy,
    metadata: p.metadata,
    image: p.image ?? null,
  }));

  return {
    players: summaries,
    countries: [...availableCountries],
    pools: [...poolsList],
    total: summaries.length,
    dataset: datasetInfo,
  };
}
