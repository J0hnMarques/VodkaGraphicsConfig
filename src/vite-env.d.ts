/// <reference types="vite/client" />
/// <reference types="@tauri-apps/api" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
