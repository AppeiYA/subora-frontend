/// <reference types="vite/client" />

declare const __DEMO_MODE__: boolean;

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_DEMO_MODE?: string;
  readonly VITE_MOCK_CARDS?: string;
  readonly VITE_MOCK_FALLBACK?: string;
  readonly VITE_STAGING?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
