# CertiCrafter Mobile (Expo + React Native)

Standalone native mobile application for **CertiCrafter**, built with Expo SDK 58 and Expo Router.

## Project Structure

```text
CertiCrafterApp/
├── app/
│   ├── _layout.tsx        # Root Stack, fonts, SafeArea, global Toast
│   ├── modal.tsx          # Native Signature Drawing Pad & Mobile Guide
│   └── (tabs)/
│       ├── _layout.tsx    # Bottom Tab Bar (Home, Studio, Batches, Account)
│       ├── index.tsx      # Home & Interactive Certificate Playground
│       ├── studio.tsx     # AI Layout Studio, Drag-Drop Canvas, Names, Typography, Signatures
│       ├── workspace.tsx  # Saved Batches, PNG/PDF/ZIP Export & Google Drive Sync
│       └── profile.tsx    # Google Drive OAuth, API Config, Theme, Developer Contact
├── assets/
│   └── images/
│       └── icon.png       # 1024x1024 App Icon
├── components/            # CertificateCanvas, SignaturePad, LiveDemoCard, Modals
├── constants/             # Light/Dark palettes, typography & built-in templates
├── context/               # AppContext (AsyncStorage persistence, drafts, Drive session)
├── services/              # AI detection, Google Drive REST API, PNG/PDF/ZIP export
└── types/                 # Shared TypeScript interfaces
```

## Run & Test on Your Phone (Expo Go)

1. Install **Expo Go** on your phone (App Store for iOS, Play Store for Android).
2. Open a terminal inside the `CertiCrafterApp` folder:
   ```bash
   cd CertiCrafterApp
   npm install
   npx expo start
   ```
   *(If your phone and computer are on different Wi-Fi networks, run `npx expo start --tunnel` instead.)*
3. Scan the QR code shown in your terminal:
   - **Android**: Scan directly inside the **Expo Go** app.
   - **iOS**: Scan with your default **Camera** app and tap the Expo Go banner.
4. **Google Drive Upload**: Open the **Account** tab (or tap **Upload Batch to Google Drive** inside any batch) and tap **Connect Google Account** — choose your Google account and you're ready to upload directly into named Drive folders.
