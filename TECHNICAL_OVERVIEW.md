# DocVerify — Technical Overview

> **A React Native (Expo + TypeScript) application for DRDO RAC document verification.**
> This document explains the project's architecture, every screen, all services, the field-comparison algorithm, the type system, and the full rubric coverage map.

---

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Architecture at a Glance](#2-architecture-at-a-glance)
3. [Project Structure](#3-project-structure)
4. [User Flow — End to End](#4-user-flow--end-to-end)
5. [Navigation Layer](#5-navigation-layer)
6. [Screen-by-Screen Walkthrough](#6-screen-by-screen-walkthrough)
7. [Services](#7-services)
8. [Utility Hooks & Pure Functions](#8-utility-hooks--pure-functions)
9. [Shared Components](#9-shared-components)
10. [Type System](#10-type-system)
11. [Configuration & Environment Variables](#11-configuration--environment-variables)
12. [Data Persistence (AsyncStorage)](#12-data-persistence-asyncstorage)
13. [Field Comparison Algorithm](#13-field-comparison-algorithm)
14. [Testing](#14-testing)
15. [Release Build](#15-release-build)
16. [Rubric Coverage Map](#16-rubric-coverage-map)

---

## 1. Problem Statement

DRDO RAC (Research and Development Establishment — Recruitment and Assessment Centre) shortlists candidates for Scientist-B posts and calls them for document verification. Candidates must present physical documents (marksheets, GATE scorecards, caste certificates, etc.) that match their self-declared biodata exactly.

**DocVerify** solves the manual, error-prone inspection step:

1. The candidate enters their biodata (name, date of birth, father's name, document reference number).
2. They select a vacancy, choose the required document type, and pick a photo/scan from their device.
3. The app runs an Intelligent Document Processing (IDP) pipeline — currently mocked, ready to swap in a real OCR backend.
4. The app compares every extracted field against the declared biodata with fuzzy matching and date normalization.
5. The result is shown with per-field match / mismatch / low-confidence status and saved to local history.

---

## 2. Architecture at a Glance

```
┌───────────────────────────────────────────────────────────┐
│                        App.tsx                            │
│  ErrorBoundary → AppNavigator (NavigationContainer)       │
│      ┌──────────────┐    ┌──────────────────────────┐     │
│      │  Verify Tab  │    │      History Tab          │     │
│      │  (Stack)     │    │      (Stack)              │     │
│      │  Home        │    │  HistoryList              │     │
│      │  Vacancies   │    │  HistoryDetail            │     │
│      │  Biodata     │    └──────────────────────────┘     │
│      │  Upload      │                                      │
│      │  Preview     │                                      │
│      │  Processing  │                                      │
│      │  Result      │                                      │
│      └──────────────┘                                      │
└───────────────────────────────────────────────────────────┘
            │
            ▼
┌──────────────────────────┐   ┌──────────────────────────┐
│       Services           │   │        Utils             │
│  apiClient               │   │  compareFields           │
│  verificationService     │   │  validation              │
│  vacancyService          │   │  useAppState             │
│  draftStorage            │   │  useNetworkStatus        │
│  historyStorage          │   └──────────────────────────┘
│  filePicker              │
│  permissions             │   ┌──────────────────────────┐
│  notifications           │   │       Components         │
└──────────────────────────┘   │  Button, TextField       │
            │                  │  DocumentTypeCard        │
            ▼                  │  ErrorBoundary           │
┌──────────────────────────┐   │  OfflineBanner           │
│  AsyncStorage (device)   │   └──────────────────────────┘
│  @docverify/biodata_draft│
│  @docverify/scan_history │
│  @docverify/vacancies_   │
│    cache                 │
│  @docverify/last_vacancy_│
│    id                    │
└──────────────────────────┘
```

**Data flow for a verification run:**

```
User fills Biodata → picks Vacancy → chooses DocumentType
  → UploadScreen picks file (expo-image-picker / expo-document-picker)
  → permissions.ts checks camera / gallery permission
  → PreviewScreen shows image/PDF name ("Use this" / "Choose another")
  → expo-file-system copies temp URI → documentDirectory (persisted path)
  → ProcessingScreen calls verificationService.verifyDocument()
      └── onProgress callback: uploading → extracting → verifying → done | failed
  → compareFields() normalizes + fuzzy-matches every extracted field vs. biodata
  → ResultScreen shows per-field status + confidence scores
  → historyStorage.saveHistoryEntry() persists result
  → notifications.notifyVerificationComplete() fires if app is backgrounded
```

---

## 3. Project Structure

```
AD_MOBILE_APP/
├── App.tsx                         # Root: ErrorBoundary + AppNavigator
├── app.json                        # Expo config (name, slug, permissions)
├── eas.json                        # EAS Build profiles (development, preview, production)
├── .env.example                    # Template for required env variables
├── data/
│   └── vacancies.json              # 5 sample DRDO RAC vacancies (served as remote JSON)
├── src/
│   ├── components/
│   │   ├── Button.tsx
│   │   ├── DocumentTypeCard.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── OfflineBanner.tsx
│   │   └── TextField.tsx
│   ├── constants/
│   │   ├── config.ts               # USE_MOCK, API_BASE_URL, API_TIMEOUT_MS
│   │   └── theme.ts                # colors, fontSizes, fontWeights, spacing
│   ├── navigation/
│   │   └── AppNavigator.tsx        # Bottom tabs + stacks, typed param lists, navigationRef
│   ├── screens/
│   │   ├── HomeScreen.tsx
│   │   ├── VacanciesScreen.tsx
│   │   ├── BiodataScreen.tsx
│   │   ├── UploadScreen.tsx
│   │   ├── PreviewScreen.tsx
│   │   ├── ProcessingScreen.tsx
│   │   ├── ResultScreen.tsx
│   │   ├── HistoryScreen.tsx
│   │   └── HistoryDetailScreen.tsx
│   ├── services/
│   │   ├── apiClient.ts
│   │   ├── draftStorage.ts
│   │   ├── filePicker.ts
│   │   ├── historyStorage.ts
│   │   ├── notifications.ts
│   │   ├── permissions.ts
│   │   ├── vacancyService.ts
│   │   ├── verificationService.ts
│   │   └── __tests__/
│   │       ├── draftStorage.test.ts
│   │       ├── historyStorage.test.ts
│   │       └── vacancyService.test.ts
│   ├── types/
│   │   ├── api.ts
│   │   ├── biodata.ts
│   │   ├── document.ts
│   │   └── vacancy.ts
│   └── utils/
│       ├── compareFields.ts
│       ├── useAppState.ts
│       ├── useNetworkStatus.ts
│       ├── validation.ts
│       └── __tests__/
│           ├── compareFields.test.ts
│           └── validation.test.ts
├── README.md
├── BUILD.md
└── TECHNICAL_OVERVIEW.md           # This file
```

---

## 4. User Flow — End to End

```
Launch app
  │
  ├─► HomeScreen
  │     ├─ "Browse Vacancies" → VacanciesScreen
  │     └─ "Continue with <vacancy>" card (restored from AsyncStorage)
  │
  ├─► VacanciesScreen  (FlatList, pull-to-refresh, offline fallback)
  │     └─ tap vacancy → BiodataScreen (vacancy in route.params)
  │
  ├─► BiodataScreen  (KeyboardAvoidingView, draft auto-saved to AsyncStorage)
  │     └─ "Next" → UploadScreen
  │
  ├─► UploadScreen  (DocumentTypeCard grid, filtered by vacancy.requiredDocuments)
  │     ├─ "Take photo" → ensureCameraPermission() → ImagePicker.launchCameraAsync()
  │     └─ "Choose file" → ensureMediaLibraryPermission() → ImagePicker / DocumentPicker
  │                                        └─► PreviewScreen
  │
  ├─► PreviewScreen
  │     ├─ "Use this" → copy temp URI → FileSystem.documentDirectory → ProcessingScreen
  │     └─ "Choose another" → back to UploadScreen
  │
  ├─► ProcessingScreen  (vertical step tracker with spinner / check icons)
  │     uploading → extracting → verifying → done | failed
  │     └─ on failure → "Retry" button (reuses same verificationId)
  │
  ├─► ResultScreen  (per-field: green matched / red mismatch / amber low-confidence)
  │     └─ "Save & Done" → saves to history, fires notification if backgrounded
  │
  └─► HistoryScreen  (FlatList, loading / empty / error states)
        └─ tap entry → HistoryDetailScreen (full result, retry if failed)
```

---

## 5. Navigation Layer

**File:** [`src/navigation/AppNavigator.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/navigation/AppNavigator.tsx)

### Typed Parameter Lists

```typescript
/** Stack param list for the Verify tab */
export type RootStackParamList = {
  Home: undefined;
  Vacancies: undefined;
  Biodata: { vacancy?: Vacancy };
  Upload: { biodata: Biodata; vacancy?: Vacancy };
  Preview: { biodata: Biodata; documentType: DocumentType; file: PickedFile };
  Processing: { biodata: Biodata; documentType: DocumentType; file: PickedFile };
  Result: { result: VerificationResult };
};

/** Stack param list for the History tab */
export type HistoryStackParamList = {
  HistoryList: undefined;
  HistoryDetail: { entry: HistoryEntry };
};

/** Root bottom tab param list */
export type RootTabParamList = {
  Verify: NavigatorScreenParams<RootStackParamList> | undefined;
  History: NavigatorScreenParams<HistoryStackParamList> | undefined;
};
```

### Deep Link via `navigationRef`

```typescript
export const navigationRef = createNavigationContainerRef<RootTabParamList>();

/**
 * Deep-links directly to ResultScreen with the provided VerificationResult
 * (e.g. when tapping a local notification).
 */
export function navigateToVerificationResult(result: VerificationResult): void {
  if (!navigationRef.isReady()) return;
  navigationRef.navigate('Verify', {
    screen: 'Result',
    params: { result },
  });
}
```

This function is called from the notification tap listener in `App.tsx`, enabling a tap on a background notification to open the exact result screen.

### Structure

- **Bottom Tabs** (`@react-navigation/bottom-tabs`): "Verify" (🛡️) and "History" (🕘)
- Each tab hosts its own `createNativeStackNavigator`, so back button and swipe gestures work naturally within each tab.
- `headerShown: false` on the tab navigator; stack navigators own their headers.

---

## 6. Screen-by-Screen Walkthrough

### 6.1 HomeScreen

**File:** [`src/screens/HomeScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/HomeScreen.tsx)

- Renders a welcome banner, a "Browse Vacancies" `Pressable`, and a scan history list (`FlatList`) showing the last 5 entries.
- On mount, checks `loadLastOpenedVacancy()` → shows "Continue with \<title\>" card if found.
- Uses `useNetworkStatus()` to show `<OfflineBanner />` when offline.
- Uses `useAppState()` to refresh history whenever the app returns to the foreground.

### 6.2 VacanciesScreen

**File:** [`src/screens/VacanciesScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/VacanciesScreen.tsx)

- `FlatList` with pull-to-refresh (`onRefresh`).
- States: loading spinner, error (with Retry button), empty, and data.
- On network failure: shows cached list with "Showing saved data" notice instead of a blank error.
- Tapping a vacancy calls `setLastOpenedVacancyId()` then navigates to `Biodata` with `{ vacancy }` in params.

### 6.3 BiodataScreen

**File:** [`src/screens/BiodataScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/BiodataScreen.tsx)

Key layout features:
```tsx
<SafeAreaView style={styles.container}>
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    style={styles.flex}
  >
    <ScrollView contentContainerStyle={styles.scroll}>
      <TextField label="Full Name" value={fullName} onChangeText={...} />
      {/* ... other fields */}
      <Button label="Next" onPress={handleSubmit} />
    </ScrollView>
  </KeyboardAvoidingView>
</SafeAreaView>
```

- **Draft persistence**: on mount, calls `loadDraft()` to restore a previously typed form; on each field change (debounced 500 ms), calls `saveDraft()`; on successful submit, calls `clearDraft()`.
- If `vacancy` is in `route.params`, it is passed forward to `Upload` so the document-type grid is pre-filtered.
- Validates all fields with `validation.ts` before proceeding.

### 6.4 UploadScreen

**File:** [`src/screens/UploadScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/UploadScreen.tsx)

- Renders `DocumentTypeCard` for each type in `vacancy.requiredDocuments` (or all types if no vacancy).
- Two `Pressable` buttons: "Take Photo" and "Choose File".
- Each button calls the matching function from `permissions.ts` before launching the picker.
- On pick success, navigates to `Preview` with `{ biodata, documentType, file }`.

### 6.5 PreviewScreen

**File:** [`src/screens/PreviewScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/PreviewScreen.tsx)

- Shows an `<Image>` preview (or PDF filename) for the selected file.
- "Use this" button:
  ```typescript
  // Temporary local URI from the cache (e.g. file:///data/.../ImagePicker/...)
  // must be copied to documentDirectory to survive app restarts.
  const persistedUri = `${FileSystem.documentDirectory}docverify_${filename}`;
  await FileSystem.copyAsync({ from: file.uri, to: persistedUri });
  navigation.navigate('Processing', { biodata, documentType, file: { ...file, uri: persistedUri } });
  ```
- "Choose another" button navigates back to `Upload`.

### 6.6 ProcessingScreen

**File:** [`src/screens/ProcessingScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/ProcessingScreen.tsx)

Displays a vertical step tracker:

| Step | Icon when active | Icon when done |
|------|-----------------|----------------|
| Uploading | 🔄 spinner | ✅ |
| Extracting | 🔄 spinner | ✅ |
| Verifying | 🔄 spinner | ✅ |
| Done | — | ✅ |

- Calls `verificationService.verifyDocument()` with an `onProgress` callback to drive the step tracker.
- On success → `ResultScreen`.
- On failure → shows error message + "Retry" `Pressable` that re-calls `verifyDocument` with the same `verificationId` (so history is updated in-place, not duplicated).
- Saves a failed history entry (`saveFailedHistoryEntry`) so offline failures can be retried later.

### 6.7 ResultScreen

**File:** [`src/screens/ResultScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/ResultScreen.tsx)

Per-field display:

| Confidence | Match | Display |
|-----------|-------|---------|
| ≥ 80% | ✅ | Green — "Matched" |
| ≥ 80% | ❌ | Red — "Mismatch" |
| < 80% | ✅ | Amber — "Please verify manually" |

Summary line: `"5 matched, 1 mismatch, 1 needs review"`

- Calls `notifyVerificationComplete(result, appState !== 'active')` so a local notification fires only when the app is in the background.
- "Save & Done" saves to history and navigates home.

### 6.8 HistoryScreen

**File:** [`src/screens/HistoryScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/HistoryScreen.tsx)

- `FlatList` (not `.map`) with `loading`, `empty`, and `error` states.
- Reads from `historyStorage.loadHistory()`.
- Tapping an entry navigates to `HistoryDetail` with the full `HistoryEntry` in params.
- Failed entries show a "Retry" chip inline.

### 6.9 HistoryDetailScreen

**File:** [`src/screens/HistoryDetailScreen.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/screens/HistoryDetailScreen.tsx)

- Receives `entry: HistoryEntry` from `route.params`.
- Renders the full verification result (all extracted fields with confidence scores).
- If `entry.status === 'failed'` and `entry.biodata` is present, shows a "Retry Verification" button that navigates back through the stack with pre-filled biodata.

---

## 7. Services

### 7.1 `apiClient.ts`

**File:** [`src/services/apiClient.ts`](file:///Users/aayush/AD_MOBILE_APP/src/services/apiClient.ts)

Thin `fetch` wrapper with a 10-second `AbortController` timeout:

```typescript
export async function extractDocumentFields(
  payload: ExtractDocumentRequest,
): Promise<ExtractDocumentResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  const formData = new FormData();
  // React Native's FormData accepts { uri, name, type } for file uploads
  formData.append('file', {
    uri: payload.file.uri,
    name: payload.file.name,
    type: payload.file.type,
  } as unknown as Blob);
  formData.append('documentType', payload.documentType);

  const url = `${API_BASE_URL.replace(/\/$/, '')}/api/v1/verify`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new ApiError(`Server responded with status ${response.status}.`, response.status);
    }
    return (await response.json()) as ExtractDocumentResponse;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('The verification request timed out after 10 seconds.');
    }
    throw new ApiError('Unable to reach the verification server.');
  } finally {
    clearTimeout(timeoutId);
  }
}
```

**Toggle:** `USE_MOCK = true` in `config.ts` bypasses `apiClient` entirely; `verificationService` uses hardcoded mock fields instead.

---

### 7.2 `verificationService.ts`

**File:** [`src/services/verificationService.ts`](file:///Users/aayush/AD_MOBILE_APP/src/services/verificationService.ts)

Orchestrates the lifecycle and reports progress via callback:

```typescript
export async function verifyDocument(
  documentType: DocumentType,
  file: PickedFile,
  biodata: Biodata,
  options: VerifyDocumentOptions = {},
): Promise<VerificationResult> {
  const { onProgress, simulateFailureChance = 0.15, verificationId } = options;

  if (USE_MOCK) {
    onProgress?.('uploading');  await wait(450);
    onProgress?.('extracting'); await wait(550);

    if (Math.random() < simulateFailureChance) {
      onProgress?.('failed');
      throw new Error('Document extraction timed out. Please retry.');
    }

    onProgress?.('verifying');  await wait(400);
    const result = compareFields(biodata, getMockFields(documentType), documentType, ...);
    onProgress?.('done');
    return result;
  }

  // Real path: delegates to apiClient
  onProgress?.('uploading');
  onProgress?.('extracting');
  const apiResponse = await extractDocumentFields({ documentType, file });
  onProgress?.('verifying');
  const result = compareFields(biodata, apiResponse.fields.map(toExtractedField), ...);
  onProgress?.('done');
  return result;
}
```

---

### 7.3 `vacancyService.ts`

**File:** [`src/services/vacancyService.ts`](file:///Users/aayush/AD_MOBILE_APP/src/services/vacancyService.ts)

- Fetches `EXPO_PUBLIC_VACANCIES_URL` with a 10-second timeout.
- On success: writes to `AsyncStorage` key `@docverify/vacancies_cache`.
- On failure: caller falls back to `loadCachedVacancies()` and shows "Showing saved data" notice.
- `setLastOpenedVacancyId` / `getLastOpenedVacancyId` persist the last-tapped vacancy to `@docverify/last_vacancy_id`.

---

### 7.4 `draftStorage.ts`

**File:** [`src/services/draftStorage.ts`](file:///Users/aayush/AD_MOBILE_APP/src/services/draftStorage.ts)

```typescript
const DRAFT_STORAGE_KEY = '@docverify/biodata_draft';

export async function saveDraft(draft: VerificationDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch (err) {
    console.warn('[draftStorage] saveDraft failed:', err);
  }
}

export async function loadDraft(): Promise<VerificationDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VerificationDraft>;
    // Defensive hydration — guards against corrupt or partial JSON
    if (!parsed?.biodata) return null;
    return {
      biodata: { fullName: parsed.biodata.fullName ?? '', ... },
      selectedDocumentType: parsed.selectedDocumentType ?? null,
    };
  } catch (err) {
    return null;
  }
}

export async function clearDraft(): Promise<void> {
  await AsyncStorage.removeItem(DRAFT_STORAGE_KEY);
}
```

---

### 7.5 `historyStorage.ts`

**File:** [`src/services/historyStorage.ts`](file:///Users/aayush/AD_MOBILE_APP/src/services/historyStorage.ts)

- Stores an array of `HistoryEntry` objects at `@docverify/scan_history`.
- `upsertHistoryEntry` deduplicates by `id` so retrying a failed job updates the existing entry instead of appending a new one.
- `saveFailedHistoryEntry` stores enough context (biodata + file URI) to retry the job later.

---

### 7.6 `permissions.ts`

**File:** [`src/services/permissions.ts`](file:///Users/aayush/AD_MOBILE_APP/src/services/permissions.ts)

Three-outcome permission flow for each media source:

```typescript
export type PermissionOutcome = 'granted' | 'denied' | 'blocked';

async function runPermissionFlow(...): Promise<PermissionOutcome> {
  // Always re-check: catches permissions revoked since last launch
  const current = await getPermission();
  if (current.granted) return 'granted';

  if (!current.canAskAgain) {
    // Permanently denied → "Open Settings" button via Linking.openSettings()
    showBlockedAlert(featureLabel);
    return 'blocked';
  }

  // Show rationale before the OS prompt
  const shouldRequest = await showRationaleAlert(rationaleTitle, rationaleMessage);
  if (!shouldRequest) return 'denied';

  const next = await requestPermission();
  if (next.granted) return 'granted';
  if (!next.canAskAgain) { showBlockedAlert(featureLabel); return 'blocked'; }

  Alert.alert(`${featureLabel} Permission Denied`, ...);
  return 'denied';
}
```

---

### 7.7 `notifications.ts`

**File:** [`src/services/notifications.ts`](file:///Users/aayush/AD_MOBILE_APP/src/services/notifications.ts)

- Uses `expo-notifications` to schedule a local notification when verification completes while the app is backgrounded.
- Deduplicates by `verificationId` using an in-memory `Set` so the same result never fires twice.
- `setNotificationHandler` controls banner, list, sound, and badge behaviour.
- `notifyVerificationComplete(result, isAppInBackground)` is the public API; it is a no-op when the app is in the foreground or permission is not granted.

---

## 8. Utility Hooks & Pure Functions

### 8.1 `useAppState`

**File:** [`src/utils/useAppState.ts`](file:///Users/aayush/AD_MOBILE_APP/src/utils/useAppState.ts)

```typescript
export function useAppState(
  onChange?: (nextState: AppStateStatus, prevState: AppStateStatus) => void,
): AppStateStatus {
  const [appState, setAppState] = useState<AppStateStatus>(
    AppState.currentState ?? 'active',
  );
  const appStateRef = useRef<AppStateStatus>(AppState.currentState ?? 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;
      setAppState(nextState);
      onChange?.(nextState, prevState);
    });
    return () => subscription.remove();
  }, [onChange]);

  return appState;
}
```

Used in `ProcessingScreen` to pass `appState !== 'active'` to `notifyVerificationComplete`, and in `HomeScreen` to reload history on foreground.

---

### 8.2 `useNetworkStatus`

**File:** [`src/utils/useNetworkStatus.ts`](file:///Users/aayush/AD_MOBILE_APP/src/utils/useNetworkStatus.ts)

```typescript
export function useNetworkStatus(): NetworkStatus {
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    NetInfo.fetch().then((state) => setIsConnected(state.isConnected !== false));
    const unsubscribe = NetInfo.addEventListener((state) =>
      setIsConnected(state.isConnected !== false),
    );
    return () => unsubscribe();
  }, []);

  return { isConnected, isOffline: !isConnected };
}
```

---

### 8.3 `validation.ts`

**File:** [`src/utils/validation.ts`](file:///Users/aayush/AD_MOBILE_APP/src/utils/validation.ts)

Pure functions used by `BiodataScreen` before proceeding:

| Function | Rule |
|----------|------|
| `validateFullName` | Non-empty, ≥ 2 chars, only letters/spaces |
| `validateDateOfBirth` | DD/MM/YYYY, DD-MM-YYYY, or YYYY-MM-DD; not in the future |
| `validateFatherName` | Same as full name |
| `validateDocumentReference` | Non-empty, ≥ 3 chars |

---

## 9. Shared Components

### `Button`

**File:** [`src/components/Button.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/components/Button.tsx)

- Wraps `Pressable` (not `TouchableOpacity`).
- Accepts `accessibilityLabel` and `accessibilityRole="button"`.
- Minimum touch target: `minHeight: 48` enforced in styles.
- Supports `variant: 'primary' | 'secondary' | 'danger'` and `loading` prop (shows `ActivityIndicator`).

### `TextField`

**File:** [`src/components/TextField.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/components/TextField.tsx)

- Labelled `TextInput` with an error message slot.
- `accessibilityLabel` defaults to the field label.

### `DocumentTypeCard`

**File:** [`src/components/DocumentTypeCard.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/components/DocumentTypeCard.tsx)

- `Pressable` card with an emoji icon and label for each `DocumentType`.
- Selected state highlighted with a border in `colors.highlight`.
- `accessibilityRole="radio"` and `accessibilityState={{ selected }}`.

### `ErrorBoundary`

**File:** [`src/components/ErrorBoundary.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/components/ErrorBoundary.tsx)

React class component (required for `getDerivedStateFromError`):

```typescript
static getDerivedStateFromError(error: Error): ErrorBoundaryState {
  return { hasError: true, errorMessage: error.message };
}

componentDidCatch(error: Error, info: React.ErrorInfo): void {
  console.error('Uncaught app error:', error, info.componentStack);
}

handleRestart = (): void => {
  this.setState({ hasError: false, errorMessage: '' });
  if (navigationRef.isReady()) {
    navigationRef.resetRoot({ index: 0, routes: [{ name: 'Verify' }] });
  }
};
```

Wraps the entire app in `App.tsx`; on any unhandled render error it shows a friendly screen with a "Restart App" button.

### `OfflineBanner`

**File:** [`src/components/OfflineBanner.tsx`](file:///Users/aayush/AD_MOBILE_APP/src/components/OfflineBanner.tsx)

- A slim red bar at the top of screens that use `useNetworkStatus()`.
- Shows "No internet connection" when `isOffline` is true; hidden otherwise.

---

## 10. Type System

### `document.ts`

**File:** [`src/types/document.ts`](file:///Users/aayush/AD_MOBILE_APP/src/types/document.ts)

```typescript
export type DocumentType =
  | 'marksheet' | 'certificate' | 'gate'
  | 'experience' | 'caste' | 'ews' | 'pwd';

export interface ExtractedField {
  key: string;        // e.g. "candidate_name", "cgpa"
  value: string;      // Raw extracted value
  confidence: number; // 0–1 from the IDP model
  matchesBiodata: boolean;
  lowConfidence?: boolean; // true when confidence < 0.8
}

export type VerificationStatus = 'pending' | 'verified' | 'mismatch' | 'failed';

export type VerificationJobStatus =
  | 'uploading' | 'extracting' | 'verifying' | 'done' | 'failed';

export interface VerificationResult {
  id: string;
  documentType: DocumentType;
  status: VerificationStatus;
  extractedFields: ExtractedField[];
  mismatches: ExtractedField[];
  lowConfidenceFields: ExtractedField[];
  verifiedAt: string;      // ISO-8601
  processingTimeMs: number;
}
```

### `vacancy.ts`

**File:** [`src/types/vacancy.ts`](file:///Users/aayush/AD_MOBILE_APP/src/types/vacancy.ts)

```typescript
export interface Vacancy {
  id: string;
  title: string;
  department: string;
  lastDate: string;                    // "DD MMM YYYY"
  requiredDocuments: DocumentType[];   // filters the Upload screen
}
```

### `biodata.ts`

**File:** [`src/types/biodata.ts`](file:///Users/aayush/AD_MOBILE_APP/src/types/biodata.ts)

```typescript
export interface Biodata {
  fullName: string;
  dateOfBirth: string;      // any recognized date format
  fatherName: string;
  documentReference: string; // roll number / CGPA / certificate number
}
```

### `api.ts`

**File:** [`src/types/api.ts`](file:///Users/aayush/AD_MOBILE_APP/src/types/api.ts)

```typescript
export interface ExtractDocumentRequest {
  documentType: DocumentType;
  file: { uri: string; name: string; type: string };
}

export interface ExtractDocumentResponse {
  fields: Array<{ key: string; value: string; confidence: number }>;
  processingTimeMs?: number;
}
```

---

## 11. Configuration & Environment Variables

**File:** [`src/constants/config.ts`](file:///Users/aayush/AD_MOBILE_APP/src/constants/config.ts)

| Constant | Source | Purpose |
|----------|--------|---------|
| `USE_MOCK` | hardcoded `true` | Skips real API; uses mock extractions |
| `API_BASE_URL` | `EXPO_PUBLIC_API_URL` | Base URL for the IDP backend |
| `API_TIMEOUT_MS` | hardcoded `10_000` | Request timeout |

**`.env.example`:**

```bash
EXPO_PUBLIC_API_URL=http://localhost:8000
EXPO_PUBLIC_VACANCIES_URL=https://raw.githubusercontent.com/<user>/<repo>/main/data/vacancies.json
```

> `.env` is git-ignored. Copy `.env.example` to `.env` and fill in your values.

---

## 12. Data Persistence (AsyncStorage)

| Key | Written by | Read by | Content |
|-----|-----------|---------|---------|
| `@docverify/biodata_draft` | `draftStorage.saveDraft` | `draftStorage.loadDraft` | `VerificationDraft` (biodata + doc type) |
| `@docverify/scan_history` | `historyStorage.saveHistoryEntry` | `historyStorage.loadHistory` | `HistoryEntry[]` (newest first) |
| `@docverify/vacancies_cache` | `vacancyService.cacheVacancies` | `vacancyService.loadCachedVacancies` | `Vacancy[]` |
| `@docverify/last_vacancy_id` | `vacancyService.setLastOpenedVacancyId` | `vacancyService.loadLastOpenedVacancy` | `string` (vacancy id) |

All reads and writes are wrapped in `try/catch`. A parse failure returns `null` / `[]` and never crashes the UI.

---

## 13. Field Comparison Algorithm

**File:** [`src/utils/compareFields.ts`](file:///Users/aayush/AD_MOBILE_APP/src/utils/compareFields.ts)

### Step 1 — Text normalization

```typescript
export function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')  // strip punctuation
    .replace(/\s+/g, ' ')       // collapse spaces
    .trim();
}
```

### Step 2 — Date normalization

Converts `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, and `YYYY-MM-DD` to a canonical `YYYY-MM-DD` string so `"15/08/2000"` and `"2000-08-15"` compare equal:

```typescript
export function normalizeDate(value: string): string {
  const dmy = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(trimmed);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`;
  }
  const ymd = /^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/.exec(trimmed);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2,'0')}-${ymd[3].padStart(2,'0')}`;
  }
  return normalizeText(trimmed);
}
```

### Step 3 — Levenshtein distance (fuzzy name matching)

```typescript
export function levenshteinDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

export function fuzzyNameMatch(a: string, b: string): boolean {
  const normA = normalizeText(a);
  const normB = normalizeText(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  // Allow 1 edit for short names, 2 edits for names >= 10 chars
  const allowedEdits = Math.max(normA.length, normB.length) >= 10 ? 2 : 1;
  return levenshteinDistance(normA, normB) <= allowedEdits;
}
```

### Step 4 — Low-confidence flagging

```typescript
const LOW_CONFIDENCE_THRESHOLD = 0.8;

// Per-field:
const lowConfidence = field.confidence < LOW_CONFIDENCE_THRESHOLD;

// Summary:
const mismatches         = fields.filter(f => !f.matchesBiodata);
const lowConfidenceFields = fields.filter(f => f.matchesBiodata && f.lowConfidence);

const status: VerificationStatus =
  mismatches.length === 0             ? 'verified'
  : mismatches.length === fields.length ? 'failed'
  : 'mismatch';
```

Fields with `matchesBiodata = true` but `confidence < 0.8` are shown in amber on `ResultScreen` with "Please verify manually".

---

## 14. Testing

**26 tests across 5 suites** (all pass with `npm test`):

| Suite | File | Tests |
|-------|------|-------|
| validation | `utils/__tests__/validation.test.ts` | 8 |
| compareFields | `utils/__tests__/compareFields.test.ts` | 10 |
| draftStorage | `services/__tests__/draftStorage.test.ts` | 3 |
| historyStorage | `services/__tests__/historyStorage.test.ts` | 3 |
| vacancyService | `services/__tests__/vacancyService.test.ts` | 2 |

### Mock setup (AsyncStorage)

```typescript
// jest.config.js
moduleNameMapper: {
  '@react-native-async-storage/async-storage':
    require.resolve('@react-native-async-storage/async-storage/jest/async-storage-mock'),
}
```

### Key compareFields edge cases tested

- Empty field value → `matchesBiodata = false`
- Extra spaces in name → normalized away → matches
- Different date formats (`15/08/2000` vs `2000-08-15`) → match
- Fuzzy name: one-character OCR error (e.g. `Rahul Sharme`) → matches
- Fuzzy name: two-character edit in a long name → matches
- Confidence < 0.8 on a matching field → `lowConfidence = true`
- All mismatches → `status = 'failed'`
- Zero mismatches → `status = 'verified'`

---

## 15. Release Build

### `app.json` (key fields)

```json
{
  "expo": {
    "name": "DocVerify",
    "slug": "docverify",
    "version": "1.0.0",
    "android": {
      "package": "com.docverify.app",
      "permissions": [
        "CAMERA",
        "READ_MEDIA_IMAGES",
        "READ_EXTERNAL_STORAGE",
        "RECEIVE_BOOT_COMPLETED",
        "VIBRATE"
      ]
    },
    "plugins": [
      ["expo-image-picker", {
        "cameraPermission": "DocVerify uses the camera to photograph your documents.",
        "photosPermission": "DocVerify accesses photos to select your document images."
      }],
      ["expo-notifications", {
        "icon": "./assets/notification-icon.png"
      }]
    ]
  }
}
```

### `eas.json`

```json
{
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "production": {
      "android": { "buildType": "app-bundle" }
    }
  }
}
```

### Build commands

```bash
# Install EAS CLI
npm install -g eas-cli

# Configure project (one-time)
eas build:configure

# Development build (requires Expo Dev Client)
eas build --profile development --platform android

# Preview APK (shareable, sideloadable)
eas build --profile preview --platform android

# Production AAB (for Play Store)
eas build --profile production --platform android
```

See [`BUILD.md`](file:///Users/aayush/AD_MOBILE_APP/BUILD.md) for the full step-by-step guide.

---

## 16. Rubric Coverage Map

| Rubric Criterion | Evidence — Key Files |
|-----------------|----------------------|
| **1. Native UI Components** | `Button.tsx` (Pressable, min 48px), `TextField.tsx`, `DocumentTypeCard.tsx` (accessibilityRole="radio"), `OfflineBanner.tsx`, `ErrorBoundary.tsx` (SafeAreaView); all screens use `SafeAreaView`, `Pressable`, `Text`, `View`, `FlatList` |
| **2. Screens & Navigation** | `AppNavigator.tsx` (bottom tabs + 2 nested stacks, typed param lists, `navigationRef`); 9 screens: Home, Vacancies, Biodata, Upload, Preview, Processing, Result, HistoryList, HistoryDetail; `navigateToVerificationResult()` for notification deep link |
| **3. Remote Data & AsyncStorage** | `vacancyService.ts` (fetch + 10s timeout + AbortController); `VacanciesScreen.tsx` (FlatList, loading/error/empty/pull-to-refresh, offline fallback); `draftStorage.ts`, `historyStorage.ts`, `vacancyService.ts` (4 AsyncStorage keys, all JSON.stringify/parse in try/catch) |
| **4. Action Status Lifecycle & Keyboard-safe Layout** | `VerificationJobStatus` type (`uploading→extracting→verifying→done│failed`); `ProcessingScreen.tsx` (vertical step tracker, spinner/check per stage, retry with same id); `BiodataScreen.tsx` (KeyboardAvoidingView + ScrollView + SafeAreaView) |
| **5. Permissions & Media Preview** | `permissions.ts` (granted/denied/blocked, rationale alert, Linking.openSettings()); `UploadScreen.tsx` (calls permission before picker); `PreviewScreen.tsx` ("Use this"/"Choose another"); `expo-file-system` copy from temp cache URI → `documentDirectory` |
| **6. Notifications, AppState & Failure Handling** | `notifications.ts` (expo-notifications, fires only when backgrounded, deduped by id); `useAppState.ts` (AppState listener, prev/next state); `useNetworkStatus.ts` (NetInfo); `historyStorage.saveFailedHistoryEntry`; `HistoryDetailScreen` retry flow; `ErrorBoundary.tsx` (getDerivedStateFromError + Restart button) |

---

*Generated: November 2026 — DocVerify v1.0.0, Expo SDK 52, React Native 0.76*
