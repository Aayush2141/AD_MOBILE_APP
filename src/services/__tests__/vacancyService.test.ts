/// <reference types="jest" />
import { Vacancy } from '../../types/vacancy';

const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore.get(key) ?? null)),
  setItem: jest.fn((key: string, val: string) => {
    mockStore.set(key, val);
    return Promise.resolve();
  }),
}));

describe('vacancyService', () => {
  const originalEnv = process.env;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.resetModules();
    mockStore.clear();
    process.env = {
      ...originalEnv,
      EXPO_PUBLIC_VACANCIES_URL: 'https://example.com/vacancies.json',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    globalThis.fetch = originalFetch;
    jest.useRealTimers();
  });

  it('fetches, returns, and caches parsed vacancies on success', async () => {
    const sample: Vacancy[] = [
      {
        id: 'v1',
        title: 'Scientist-B (ECE)',
        department: 'DRDO ARDE',
        lastDate: '2026-12-31',
        requiredDocuments: ['marksheet', 'gate'],
      },
    ];

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => sample,
    } as Response);

    const { fetchVacancies, loadCachedVacancies } = require('../vacancyService');
    const result = await fetchVacancies();

    expect(result).toEqual(sample);
    expect(await loadCachedVacancies()).toEqual(sample);
  });

  it('throws VacancyFetchError on HTTP error or network failure', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    } as Response);

    const { fetchVacancies, VacancyFetchError } = require('../vacancyService');
    await expect(fetchVacancies()).rejects.toThrow(VacancyFetchError);

    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Network down'));
    await expect(fetchVacancies()).rejects.toThrow('Unable to fetch vacancies');
  });

  it('throws timeout error when AbortController aborts fetch', async () => {
    const abortError = new Error('The operation was aborted');
    abortError.name = 'AbortError';

    globalThis.fetch = jest.fn().mockRejectedValue(abortError);

    const { fetchVacancies } = require('../vacancyService');
    await expect(fetchVacancies()).rejects.toThrow('timed out');
  });
});
