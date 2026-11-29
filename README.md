# DocVerify

A React Native (Expo + TypeScript) mobile application for pre-verifying applicant documents against self-reported biodata for **DRDO Recruitment and Assessment Centre (RAC)**.

## Problem Statement

DRDO's Recruitment and Assessment Centre (RAC) verifies candidate documents (educational certificates, marksheets, GATE scorecards, experience, caste, EWS, and PwD certificates) manually. DocVerify lets an applicant browse advertised vacancies, enter their biodata, upload or scan a document (image or PDF), extract key fields using an Intelligent Document Processing (IDP) pipeline, compare them against their biodata, and immediately spot mismatches or low-confidence extractions before final submission. Target: Three Sigma accuracy and under 3 seconds per document.

## Features

- **Advertised Vacancies Feed**: Fetches DRDO RAC vacancies from a configurable remote JSON URL (`EXPO_PUBLIC_VACANCIES_URL`), caches them in `AsyncStorage` for offline resilience, and remembers the last opened vacancy on the Home screen.
- **Applicant Biodata & Draft Persistence**: Validated biodata form (`DD/MM/YYYY` DOB, required fields) with debounced auto-save and restore via `AsyncStorage`.
- **Document Capture & Preview**: Supports PDF picking (`expo-document-picker`), gallery picking, and camera capture (`expo-image-picker`) with explicit permission handling and a pre-verification preview step.
- **Verification Lifecycle & Recovery**: Step-by-step progress tracking (`uploading` → `extracting` → `verifying` → `done`), offline detection banner (`@react-native-community/netinfo`), retryable failed jobs, and local notifications (`expo-notifications`) with deep-linking to `ResultScreen`.
- **Field Comparison & Confidence Warnings**: Normalizes text, dates, and reference numbers, applies Levenshtein fuzzy name matching, and highlights matched (green), mismatched (red), and low-confidence (`< 80%`, amber) fields.
- **Verification History**: Persistent history tab with `FlatList`, detail view, and single/bulk retry for failed runs.

## Screenshots

_Add screenshots of Home, Vacancies, Biodata, Upload/Preview, Processing, Result, and History screens here._

## Tech Stack

- **Framework**: React Native + Expo SDK 58 (Managed Workflow) + TypeScript (strict)
- **Navigation**: `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`
- **Storage & Device APIs**: `@react-native-async-storage/async-storage`, `expo-document-picker`, `expo-image-picker`, `expo-file-system`, `expo-notifications`, `@react-native-community/netinfo`
- **Testing**: Jest (`jest-expo`)

## Setup & Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Start the Expo dev server
npx expo start

# 4. Run typecheck and unit tests
npx tsc --noEmit
npm test -- --watchAll=false
```

## Environment Variables

| Variable | Description | Example |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | Base URL of the IDP extraction backend | `http://localhost:8000` |
| `EXPO_PUBLIC_VACANCIES_URL` | Raw JSON URL for advertised DRDO RAC vacancies | `https://raw.githubusercontent.com/<user>/<repo>/main/data/vacancies.json` |

## API Contract

`POST ${EXPO_PUBLIC_API_URL}/api/v1/verify` (`multipart/form-data`)

- **Request**: `file` (image or PDF), `documentType` (`marksheet | certificate | gate | experience | caste | ews | pwd`)
- **Response** (`200 OK`, `application/json`):
  ```json
  {
    "fields": [
      { "key": "candidate_name", "value": "Rahul Sharma", "confidence": 0.97 }
    ],
    "processingTimeMs": 1240
  }
  ```

## Project Structure

```
├── App.tsx                     # Root entry, SafeAreaProvider, ErrorBoundary, AppState & notifications
├── data/vacancies.json         # Sample DRDO RAC vacancies dataset
└── src/
    ├── components/             # Button, DocumentTypeCard, ErrorBoundary, OfflineBanner, TextField
    ├── constants/              # theme.ts (colors, spacing, typography), config.ts
    ├── navigation/             # AppNavigator.tsx (Bottom tabs + native stacks + deep-link ref)
    ├── screens/                # Home, Vacancies, Biodata, Upload, Preview, Processing, Result, History, HistoryDetail
    ├── services/               # apiClient, verificationService, vacancyService, draftStorage, historyStorage, filePicker, permissions, notifications
    ├── types/                  # api.ts, biodata.ts, document.ts, vacancy.ts
    └── utils/                  # compareFields.ts, validation.ts, useAppState.ts, useNetworkStatus.ts
```

## Course Topics Mapping

| Topic | Implementation |
| --- | --- |
| Native Components | `src/components/Button.tsx`, `TextField.tsx`, `DocumentTypeCard.tsx`, `OfflineBanner.tsx` (`View`, `Text`, `Pressable`, `TextInput`, `FlatList`, `SafeAreaView`, `KeyboardAvoidingView`) |
| Navigation & Params | `src/navigation/AppNavigator.tsx` (Bottom tabs + native stacks, typed `RootStackParamList` & `HistoryStackParamList`, `route.params` across `Vacancies` → `Biodata` → `Upload` → `Preview` → `Processing` → `Result` and `HistoryDetail`) |
| AsyncStorage Persistence | `src/services/draftStorage.ts`, `src/services/historyStorage.ts`, `src/services/vacancyService.ts` |
| Remote Fetch with Loading & Error States | `src/services/vacancyService.ts`, `src/screens/VacanciesScreen.tsx` (`FlatList`, spinner, error + Retry, pull-to-refresh, offline cache fallback) |
| Permissions & Media Preview | `src/services/permissions.ts`, `src/services/filePicker.ts`, `src/screens/UploadScreen.tsx`, `src/screens/PreviewScreen.tsx` |
| Notifications with Deep Link | `src/services/notifications.ts`, `App.tsx`, `navigateToVerificationResult()` in `src/navigation/AppNavigator.tsx` |
| App-State & Failure Handling | `src/utils/useAppState.ts`, `App.tsx`, `src/utils/useNetworkStatus.ts`, `src/components/ErrorBoundary.tsx`, `src/screens/ProcessingScreen.tsx` (retry + Android `BackHandler`), `src/screens/HistoryScreen.tsx` (failed-item recovery) |
