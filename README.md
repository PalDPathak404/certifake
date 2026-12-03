# CertiCraft / CertiCrafter

**AI-Powered Certificate Generator, Batch Studio & Google Drive Sync**

CertiCraft is a full-stack credential generation platform featuring a **React + Vite web studio**, a **Vercel/Express Gemini AI backend**, and a companion **Expo + React Native mobile app** (`CertiCrafterApp`).

Live Web App: [https://certifake.vercel.app](https://certifake.vercel.app)

---

## Features

- **AI Layout & Placeholder Detection**: Uses **Gemini 2.5 Flash** (`POST /api/detect-placeholder`) to detect recipient name coordinates, font style, size, weight, color, and alignment from uploaded certificate templates.
- **Interactive Certificate Studio**: Create single certificates or bulk batches from recipient lists with live canvas preview, drag-and-drop positioning, and curated serif/script/sans typography.
- **Authority Signatures**: Draw handwritten signatures directly or import transparent PNG signatures and position/resize them on the template.
- **Multi-Format Exports**: Export individual high-resolution **PNG**s, print-ready **PDF**s (`jsPDF` / `expo-print`), or bundled **ZIP** archives (`JSZip`).
- **Google Drive Direct Sync**: Authenticate with Google (`drive.file` scope), switch accounts, automatically create or reuse named Drive folders, and upload entire rendered PNG batches directly to Google Drive.
- **Mobile Credential Studio (`CertiCrafterApp`)**: Native iOS & Android experience built with Expo SDK 58, native Google Sign-In + Firebase Auth, touch signature pad, gallery saving, and EAS Build support.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend** | React 19, Vite 8, Tailwind CSS v4, TypeScript, Firebase Auth, `jspdf`, `jszip`, `lucide-react`, `motion` |
| **Backend / Serverless API** | Node.js, Express 4 (`server.ts`), Vercel Serverless (`api/detect-placeholder.ts`), `@google/genai` |
| **Mobile App (`CertiCrafterApp`)** | Expo SDK 58, Expo Router, React Native 0.88, `@react-native-google-signin/google-signin`, Firebase Auth, `expo-media-library`, `expo-print`, `expo-sharing` |

---

## Project Structure

```text
certifake/
├── api/
│   └── detect-placeholder.ts    # Vercel serverless endpoint for Gemini AI placeholder detection
├── src/
│   ├── App.tsx                  # Main web application (Studio, Workspace, Account, Contact)
│   ├── driveService.ts          # Firebase Google OAuth & Google Drive REST API helpers
│   ├── MobileAuthBridge.tsx     # Web OAuth bridge for Expo Go fallback (?mobile_auth=1)
│   ├── db.ts                    # Client-side persistence helpers
│   └── main.tsx                 # App entry & mobile auth bridge router
├── CertiCrafterApp/             # Expo + React Native mobile application (see CertiCrafterApp/README.md)
├── server.ts                    # Local Express + Vite dev/production server
├── firebase-applet-config.json  # Firebase project configuration (certicrafter)
├── .env.example                 # Environment variable template
└── package.json                 # Web & backend scripts and dependencies
```

---

## Web & Backend Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and set your keys:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes (for AI detection) | Google Gemini API key used by `/api/detect-placeholder` |
| `APP_URL` | Optional | Hosted application URL (used for callbacks/links) |
| `PORT` | Optional | Local Express server port (defaults to `3000`) |

*(If `GEMINI_API_KEY` is omitted locally, `/api/detect-placeholder` returns safe center-aligned fallback coordinates.)*

### 3. Run Locally

```bash
npm run dev
```

This starts the Express server with Vite middleware at `http://localhost:3000`.

### 4. Production Build & Preview

```bash
npm run build
npm run preview
```

For Vercel deployment, `api/detect-placeholder.ts` is automatically deployed as a serverless function alongside the static Vite bundle (`dist/`). Set `GEMINI_API_KEY` in your Vercel project environment variables.

---

## Mobile App (`CertiCrafterApp`)

See [CertiCrafterApp/README.md](./CertiCrafterApp/README.md) for full mobile setup, EAS development build instructions, and native Google Sign-In configuration.

```bash
cd CertiCrafterApp
npm install
npx eas build --profile development --platform android
```
