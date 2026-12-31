import { useCallback, useEffect, useState } from 'react';
import type {
  CricketGender,
  DatasetInfoDto,
  PlayerDto,
  PlayerPoolId,
  PlayerPoolInfoDto,
  PlayerSummaryDto,
} from '../types/api.ts';
import { ApiClientError, apiClient } from '../services/apiClient.ts';

export function usePlayers(
  search: string,
  country: string,
  pool: PlayerPoolId = 'ALL',
  gender: CricketGender = 'MEN',
) {
  const [players, setPlayers] = useState<PlayerSummaryDto[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [pools, setPools] = useState<PlayerPoolInfoDto[]>([]);
  const [dataset, setDataset] = useState<DatasetInfoDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<{ message: string; errorCode?: string } | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerDto | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<{ message: string; errorCode?: string } | null>(null);

  const loadPlayers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiClient.getPlayers({ search, country, pool, gender });
      setPlayers(response.players);
      setCountries(response.countries);
      if (response.pools) {
        setPools(response.pools);
      }
      if (response.dataset) {
        setDataset(response.dataset);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, errorCode: err.errorCode });
      } else {
        setError({ message: 'Unable to load player statistics.', errorCode: 'UNKNOWN_ERROR' });
      }
      setPlayers([]);
    } finally {
      setIsLoading(false);
    }
  }, [search, country, pool, gender]);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  const selectPlayer = useCallback(async (id: string) => {
    setIsDetailLoading(true);
    setDetailError(null);
    try {
      const detail = await apiClient.getPlayerById(id);
      setSelectedPlayer(detail);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setDetailError({ message: err.message, errorCode: err.errorCode });
      } else {
        setDetailError({ message: 'Unable to load player details.', errorCode: 'UNKNOWN_ERROR' });
      }
    } finally {
      setIsDetailLoading(false);
    }
  }, []);

  const clearSelectedPlayer = useCallback(() => {
    setSelectedPlayer(null);
    setDetailError(null);
  }, []);

  return {
    players,
    countries,
    pools,
    dataset,
    isLoading,
    error,
    reload: loadPlayers,
    selectedPlayer,
    isDetailLoading,
    detailError,
    selectPlayer,
    clearSelectedPlayer,
  };
}
