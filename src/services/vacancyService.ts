/**
 * vacancyService.ts — Fetches DRDO RAC advertised vacancies from a remote JSON file.
 *
 * Uses EXPO_PUBLIC_VACANCIES_URL as the source URL, with a 10-second timeout.
 * Caching (commit 20) will be layered on top of these base functions.
 */

import { Vacancy } from '../types/vacancy';

const VACANCIES_URL = process.env.EXPO_PUBLIC_VACANCIES_URL ?? '';
const FETCH_TIMEOUT_MS = 10_000;

/** Custom error for vacancy fetch failures. */
export class VacancyFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VacancyFetchError';
  }
}

/**
 * Fetches the vacancies list from the configured remote JSON URL.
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

    return data as Vacancy[];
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
