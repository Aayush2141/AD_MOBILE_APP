/**
 * vacancyService.ts — Fetches DRDO RAC advertised vacancies from a remote JSON file,
 * caches them in AsyncStorage, and persists the last opened vacancy ID.
 *
 * Uses EXPO_PUBLIC_VACANCIES_URL as the source URL, with a 10-second timeout.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Vacancy } from '../types/vacancy';

const VACANCIES_URL = process.env.EXPO_PUBLIC_VACANCIES_URL ?? '';
const FETCH_TIMEOUT_MS = 10_000;

export const VACANCIES_CACHE_KEY = '@docverify/vacancies_cache';
export const LAST_VACANCY_ID_KEY = '@docverify/last_vacancy_id';

/** Custom error for vacancy fetch failures. */
export class VacancyFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VacancyFetchError';
  }
}

/**
 * Fetches the vacancies list from the configured remote JSON URL
 * and caches it in AsyncStorage on success.
 * Throws VacancyFetchError on network failure, timeout, or invalid data.
 */
export async function fetchVacancies(): Promise<Vacancy[]> {
  if (!VACANCIES_URL) {
    throw new VacancyFetchError(
      'EXPO_PUBLIC_VACANCIES_URL is not set. Add it to your .env file.',
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(VACANCIES_URL, { signal: controller.signal });

    if (!response.ok) {
      throw new VacancyFetchError(
        `Failed to fetch vacancies: HTTP ${response.status}`,
      );
    }

    const data = (await response.json()) as unknown;

    if (!Array.isArray(data)) {
      throw new VacancyFetchError('Invalid vacancies data: expected an array.');
    }

    const vacancies = data as Vacancy[];
    await cacheVacancies(vacancies);
    return vacancies;
  } catch (err) {
    if (err instanceof VacancyFetchError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new VacancyFetchError(
        'Fetching vacancies timed out. Check your network connection.',
      );
    }
    throw new VacancyFetchError(
      'Unable to fetch vacancies. Check your network connection.',
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Saves fetched vacancies into AsyncStorage. */
export async function cacheVacancies(vacancies: Vacancy[]): Promise<void> {
  try {
    await AsyncStorage.setItem(VACANCIES_CACHE_KEY, JSON.stringify(vacancies));
  } catch {
    // Non-fatal: cache write failure should not break the UI
  }
}

/** Loads cached vacancies from AsyncStorage, or null if none / corrupt. */
export async function loadCachedVacancies(): Promise<Vacancy[] | null> {
  try {
    const raw = await AsyncStorage.getItem(VACANCIES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Vacancy[]) : null;
  } catch {
    return null;
  }
}

/** Persists the ID of the last opened vacancy. */
export async function setLastOpenedVacancyId(id: string): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_VACANCY_ID_KEY, id);
  } catch {
    // Non-fatal
  }
}

/** Retrieves the ID of the last opened vacancy, or null if none. */
export async function getLastOpenedVacancyId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(LAST_VACANCY_ID_KEY);
  } catch {
    return null;
  }
}

/** Convenience helper: restores the last opened Vacancy object from cache. */
export async function loadLastOpenedVacancy(): Promise<Vacancy | null> {
  try {
    const lastId = await getLastOpenedVacancyId();
    if (!lastId) return null;
    const cached = await loadCachedVacancies();
    if (!cached) return null;
    return cached.find((v) => v.id === lastId) ?? null;
  } catch {
    return null;
  }
}
