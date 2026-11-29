# Release & Preview Build Guide (EAS)

## Prerequisites

1. Install EAS CLI globally (or invoke via `npx eas-cli@latest`):
   ```bash
   npm install -g eas-cli
   ```
2. Log in to your Expo account:
   ```bash
   eas login
   ```
3. Configure environment variables:
   ```bash
   cp .env.example .env  # fill in values
   ```

## Build Commands

- **Android APK (preview / sideloading)**:
  ```bash
  eas build -p android --profile preview
  ```
- **Android App Bundle (Play Store production)**:
  ```bash
  eas build -p android --profile production
  ```
