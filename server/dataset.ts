import fs from 'node:fs';
import path from 'node:path';
import type {
  CricketGender,
  DatasetInfo,
  InternationalTeamEntry,
  IplTeamEntry2026,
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
const MEN_FULL_PATH = path.resolve(DATASET_BASE_DIR, 'players-men-t20i.json');
const WOMEN_FULL_PATH = path.resolve(DATASET_BASE_DIR, 'players-women-t20i.json');
const IMAGES_META_PATH = path.resolve(DATASET_BASE_DIR, 'player-image-metadata.json');
const IMAGES_PATH = path.resolve(DATASET_BASE_DIR, 'player-images.json');
const POOLS_PATH = path.resolve(DATASET_BASE_DIR, 'player-pools.json');
const TEAMS_INTL_PATH = path.resolve(DATASET_BASE_DIR, 'teams-international.json');
const TEAMS_IPL_PATH = path.resolve(DATASET_BASE_DIR, 'teams-ipl-2026.json');

for (const candidate of [
  DATASET_PATH,
  MEN_FULL_PATH,
  WOMEN_FULL_PATH,
  IMAGES_META_PATH,
  IMAGES_PATH,
  POOLS_PATH,
  TEAMS_INTL_PATH,
  TEAMS_IPL_PATH,
]) {
  if (!candidate.startsWith(DATASET_BASE_DIR + path.sep)) {
    throw new Error('Dataset path resolved outside server/data.');
  }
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

const chosenImagesPath = fs.existsSync(IMAGES_META_PATH) ? IMAGES_META_PATH : IMAGES_PATH;
if (fs.existsSync(chosenImagesPath)) {
  try {
    const rawImages = fs.readFileSync(chosenImagesPath, 'utf8');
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
    console.warn('Could not load player image metadata; falling back to initials.', err);
  }
}

function attachImages(list: readonly PlayerRecord[]): readonly PlayerRecord[] {
  return Object.freeze(
    list.map((player) =>
      Object.freeze({
        ...player,
        image: imagesById.get(player.id) ?? null,
      }),
    ),
  );
}

// Curated game-ready Men's T20I deck (backward-compatible default)
const playersList: readonly PlayerRecord[] = attachImages(parsed.players);

// Full separate Men's and Women's T20I datasets (never mixed!)
let menAllPlayers: readonly PlayerRecord[] = playersList;
let menLatestMatchDate = parsed.latestMatchDate;
if (fs.existsSync(MEN_FULL_PATH)) {
  try {
    const menFullParsed = JSON.parse(fs.readFileSync(MEN_FULL_PATH, 'utf8')) as PlayerDatasetFile;
    if (Array.isArray(menFullParsed.players) && menFullParsed.players.length > 0) {
      menAllPlayers = attachImages(menFullParsed.players);
      menLatestMatchDate = menFullParsed.latestMatchDate || menLatestMatchDate;
    }
  } catch (err) {
    console.warn('Could not load players-men-t20i.json; using curated Men deck.', err);
  }
}

let womenAllPlayers: readonly PlayerRecord[] = Object.freeze([]);
let womenLatestMatchDate = '';
if (fs.existsSync(WOMEN_FULL_PATH)) {
  try {
    const womenFullParsed = JSON.parse(
      fs.readFileSync(WOMEN_FULL_PATH, 'utf8'),
    ) as PlayerDatasetFile;
    if (Array.isArray(womenFullParsed.players) && womenFullParsed.players.length > 0) {
      womenAllPlayers = attachImages(womenFullParsed.players);
      womenLatestMatchDate = womenFullParsed.latestMatchDate || '';
    }
  } catch (err) {
    console.warn('Could not load players-women-t20i.json.', err);
  }
}

// Lookup maps strictly keyed by unique prefixed player ID (t20i-* vs wt20i-*)
const playersById = new Map<string, PlayerRecord>();
for (const player of menAllPlayers) {
  playersById.set(player.id, player);
}
for (const player of womenAllPlayers) {
  playersById.set(player.id, player);
}
for (const player of playersList) {
  if (!playersById.has(player.id)) {
    playersById.set(player.id, player);
  }
}

interface RawPoolEntry {
  id: PlayerPoolId;
  label: string;
  shortLabel: string;
  description: string;
  gender?: CricketGender;
  playerIds: string[];
}

interface RawPoolsFile {
  note: string;
  pools: Record<PlayerPoolId, RawPoolEntry>;
}

const POOL_ORDER: readonly PlayerPoolId[] = [
  'ALL',
  'WORLD_CUP',
  'ALL_MIX',
  'IPL',
  'INDIA',
  'WOMEN_T20I',
];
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
      if (validIds.size < 6) continue;
      poolPlayerIds.set(poolId, validIds);
      const format = computePoolFormat(validIds.size);
      poolInfoMap.set(
        poolId,
        Object.freeze({
          id: poolId,
          label: entry.label,
          shortLabel: entry.shortLabel,
          description: entry.description,
          gender: entry.gender ?? (poolId === 'WOMEN_T20I' ? 'WOMEN' : 'MEN'),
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
      label: "Men's T20I Legends",
      shortLabel: "Men's All",
      description: 'Full international T20I deck.',
      gender: 'MEN',
      playerCount: playersList.length,
      ...computePoolFormat(playersList.length),
    }),
  );
}

const poolsList: readonly PlayerPoolInfo[] = Object.freeze(
  POOL_ORDER.map((id) => poolInfoMap.get(id)).filter((x): x is PlayerPoolInfo => Boolean(x)),
);

const menCountries: readonly string[] = Object.freeze(
  Array.from(new Set(menAllPlayers.map((p) => p.country))).sort((a, b) => a.localeCompare(b)),
);
const womenCountries: readonly string[] = Object.freeze(
  Array.from(new Set(womenAllPlayers.map((p) => p.country))).sort((a, b) => a.localeCompare(b)),
);

// International teams & separate IPL 2026 franchises
let internationalTeams: {
  men: InternationalTeamEntry[];
  women: InternationalTeamEntry[];
  menLatestMatchDate: string;
  womenLatestMatchDate: string;
} = {
  men: [],
  women: [],
  menLatestMatchDate,
  womenLatestMatchDate,
};
if (fs.existsSync(TEAMS_INTL_PATH)) {
  try {
    const rawIntl = JSON.parse(fs.readFileSync(TEAMS_INTL_PATH, 'utf8'));
    internationalTeams = {
      men: Array.isArray(rawIntl.men) ? rawIntl.men : [],
      women: Array.isArray(rawIntl.women) ? rawIntl.women : [],
      menLatestMatchDate: rawIntl.menLatestMatchDate ?? menLatestMatchDate,
      womenLatestMatchDate: rawIntl.womenLatestMatchDate ?? womenLatestMatchDate,
    };
  } catch (err) {
    console.warn('Could not load teams-international.json.', err);
  }
}

let ipl2026Data: {
  source: string;
  sourceUrl: string;
  note: string;
  teams: IplTeamEntry2026[];
} = {
  source: 'openIPL 2026',
  sourceUrl: 'https://github.com/sachin-dul/openIPL/tree/main/data/2026',
  note: 'IPL 2026 franchise data is kept strictly separate from T20I career records.',
  teams: [],
};
if (fs.existsSync(TEAMS_IPL_PATH)) {
  try {
    const rawIpl = JSON.parse(fs.readFileSync(TEAMS_IPL_PATH, 'utf8'));
    ipl2026Data = {
      source: rawIpl.source ?? ipl2026Data.source,
      sourceUrl: rawIpl.sourceUrl ?? ipl2026Data.sourceUrl,
      note: rawIpl.note ?? ipl2026Data.note,
      teams: Array.isArray(rawIpl.teams) ? rawIpl.teams : [],
    };
  } catch (err) {
    console.warn('Could not load teams-ipl-2026.json.', err);
  }
}

const datasetInfo: DatasetInfo = Object.freeze({
  datasetName: parsed.datasetName,
  source: parsed.source,
  sourceUrl: parsed.sourceUrl,
  repositoryUrl: parsed.repositoryUrl,
  upstreamLicense: parsed.upstreamLicense,
  latestMatchDate: menLatestMatchDate,
  playerCount: menAllPlayers.length + womenAllPlayers.length,
  menTotalPlayers: menAllPlayers.length,
  womenTotalPlayers: womenAllPlayers.length,
  verifiedImagesCount: imagesById.size,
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
  const sourceList = poolId === 'WOMEN_T20I' ? womenAllPlayers : menAllPlayers;
  return sourceList.filter((p) => idSet.has(p.id));
}

export function getPlayerById(id: string): PlayerRecord | null {
  return playersById.get(id) ?? null;
}

export function getPlayerImage(id: string): PlayerImageMetadata | null {
  return imagesById.get(id) ?? null;
}

export function getTeamsOverview() {
  return {
    men: internationalTeams.men,
    women: internationalTeams.women,
    menLatestMatchDate: internationalTeams.menLatestMatchDate,
    womenLatestMatchDate: internationalTeams.womenLatestMatchDate,
    ipl2026: ipl2026Data,
  };
}

export function getPlayerImageCredits(): {
  source: string;
  generatedAt: string;
  totalPlayers: number;
  verifiedImagesCount: number;
  credits: Array<PlayerImageMetadata & { playerName: string; country: string }>;
} {
  const credits: Array<PlayerImageMetadata & { playerName: string; country: string }> = [];
  for (const player of playersById.values()) {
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
    totalPlayers: menAllPlayers.length + womenAllPlayers.length,
    verifiedImagesCount: credits.length,
    credits,
  };
}

export function listPlayers(query?: {
  search?: string;
  country?: string;
  pool?: string;
  gender?: string;
}): {
  players: PlayerSummary[];
  countries: string[];
  pools: PlayerPoolInfo[];
  total: number;
  gender: CricketGender;
  dataset: DatasetInfo;
} {
  const searchTerm = (query?.search ?? '').trim().toLowerCase().slice(0, 80);
  const countryFilter = (query?.country ?? '').trim().toLowerCase().slice(0, 60);
  const poolParam = (query?.pool ?? 'ALL').trim().toUpperCase();
  const genderParam = (query?.gender ?? '').trim().toUpperCase();

  // Strictly keep Men's and Women's T20I records separated
  const activeGender: CricketGender =
    poolParam === 'WOMEN_T20I' || genderParam === 'WOMEN' ? 'WOMEN' : 'MEN';
  const baseList = activeGender === 'WOMEN' ? womenAllPlayers : menAllPlayers;
  const activeCountries = activeGender === 'WOMEN' ? womenCountries : menCountries;

  const activePoolId: PlayerPoolId = isValidPoolId(poolParam) ? poolParam : 'ALL';
  const applyPoolFilter =
    activePoolId !== 'ALL' &&
    !(activeGender === 'WOMEN' && activePoolId === 'WOMEN_T20I' && !query?.pool);
  const poolIds = applyPoolFilter ? poolPlayerIds.get(activePoolId) : null;

  const filtered = baseList.filter((player) => {
    if (poolIds && !poolIds.has(player.id)) {
      return false;
    }
    if (countryFilter && countryFilter !== 'all' && player.country.toLowerCase() !== countryFilter) {
      return false;
    }
    if (searchTerm) {
      const haystack = `${player.name} ${player.fullName ?? ''} ${player.country} ${player.countryCode}`.toLowerCase();
      if (!haystack.includes(searchTerm)) {
        return false;
      }
    }
    return true;
  });

  const summaries: PlayerSummary[] = filtered.map((p) => ({
    id: p.id,
    name: p.name,
    gender: p.gender ?? activeGender,
    country: p.country,
    countryCode: p.countryCode,
    flag: p.flag,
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
    countries: [...activeCountries],
    pools: [...poolsList],
    total: summaries.length,
    gender: activeGender,
    dataset: datasetInfo,
  };
}
