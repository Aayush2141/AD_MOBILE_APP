/// <reference types="jest" />
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearDraft, loadDraft, saveDraft, VerificationDraft } from '../draftStorage';

const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore.get(key) ?? null)),
  setItem: jest.fn((key: string, val: string) => {
    mockStore.set(key, val);
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    mockStore.delete(key);
    return Promise.resolve();
  }),
}));

describe('draftStorage', () => {
  beforeEach(() => {
    mockStore.clear();
    jest.clearAllMocks();
  });

  it('saves and loads a draft round-trip', async () => {
    const draft: VerificationDraft = {
      biodata: {
        fullName: 'Rahul Sharma',
        dateOfBirth: '15/08/2000',
        fatherName: 'Suresh Sharma',
        documentReference: '7.8',
      },
      selectedDocumentType: 'marksheet',
    };

    await saveDraft(draft);
    const loaded = await loadDraft();
    expect(loaded).toEqual(draft);
  });

  it('returns null when no draft exists', async () => {
    expect(await loadDraft()).toBeNull();
  });

  it('returns null safely when stored JSON is corrupt', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce('{corrupt-json');

    expect(await loadDraft()).toBeNull();
    warnSpy.mockRestore();
  });

  it('clears the saved draft', async () => {
    await saveDraft({
      biodata: {
        fullName: 'Rahul Sharma',
        dateOfBirth: '15/08/2000',
        fatherName: 'Suresh Sharma',
        documentReference: '712',
      },
      selectedDocumentType: 'gate',
    });

    await clearDraft();
    expect(await loadDraft()).toBeNull();
  });
});
