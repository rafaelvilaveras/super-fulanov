// Preenchidos pelo Vite (define em vite.config.ts): versão do package.json e commit do build
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;

export const VERSION = __APP_VERSION__;
/** Ex.: "v0.9.0 · a1b2c3d" */
export const VERSION_LABEL = `v${__APP_VERSION__}${__APP_COMMIT__ ? ` · ${__APP_COMMIT__}` : ''}`;
