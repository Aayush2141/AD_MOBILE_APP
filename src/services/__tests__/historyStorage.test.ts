/// <reference types="jest" />
import {
  loadHistory,
  saveFailedHistoryEntry,
  saveHistoryEntry,
} from '../historyStorage';
import { VerificationResult } from '../../types/document';

const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore.get(key) ?? null)),
  setItem: jest.fn((key: string, val: string) => {
    mockStore.set(key, val);
    return Promise.resolve();
  }),
}));

describe('historyStorage', () => {
  beforeEach(() => {
    mockStore.clear();
    jest.clearAllMocks();
  });

  it('returns an empty array when no history is stored', async () => {
    expect(await loadHistory()).toEqual([]);
  });

  it('saves and loads completed verification history entries', async () => {
    const result: VerificationResult = {
      id: 'ver-1',
      documentType: 'marksheet',
      status: 'verified',
      extractedFields: [
        { key: 'candidate_name', value: 'Rahul Sharma', confidence: 0.96, matchesBiodata: true },
        { key: 'cgpa', value: '7.8', confidence: 0.92, matchesBiodata: true },
      ],
      mismatches: [],
      lowConfidenceFields: [],
      verifiedAt: '2026-11-30T00:00:00.000Z',
      processingTimeMs: 1100,
    };

    await saveHistoryEntry(result, 'marksheet.pdf', 'file:///marksheet.pdf', 'application/pdf');
    const history = await loadHistory();

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      id: 'ver-1',
      documentType: 'marksheet',
      fileName: 'marksheet.pdf',
      matchedFields: 2,
      totalFields: 2,
      status: 'verified',
    });
  });

  it('deduplicates failed and retried entries by id', async () => {
    await saveFailedHistoryEntry({
      id: 'ver-retry-1',
      documentType: 'gate',
      fileName: 'gate.jpg',
      fileUri: 'file:///gate.jpg',
      fileMimeType: 'image/jpeg',
      biodata: {
        fullName: 'Rahul Sharma',
        dateOfBirth: '15/08/2000',
        fatherName: 'Suresh Sharma',
        documentReference: '712',
      },
      errorMessage: 'Network timeout',
    });

    const succeeded: VerificationResult = {
      id: 'ver-retry-1',
      documentType: 'gate',
      status: 'verified',
      extractedFields: [
        { key: 'gate_score', value: '712', confidence: 0.99, matchesBiodata: true },
      ],
      mismatches: [],
      lowConfidenceFields: [],
      verifiedAt: '2026-11-30T00:05:00.000Z',
      processingTimeMs: 900,
    };

    await saveHistoryEntry(succeeded, 'gate.jpg', 'file:///gate.jpg', 'image/jpeg');
    const history = await loadHistory();

    expect(history).toHaveLength(1);
    expect(history[0].status).toBe('verified');
    expect(history[0].matchedFields).toBe(1);
  });
});
