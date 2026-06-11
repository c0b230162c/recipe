declare namespace NodeJS {
  interface ProcessEnv {
    readonly NODE_ENV: "development" | "production" | "test";
    readonly RAKUTEN_APP_ID?: string;
    readonly RAKUTEN_ACCESS_KEY?: string;
    readonly DB_HOST?: string;
    readonly DB_PORT?: string;
    readonly DB_USER?: string;
    readonly DB_PASSWORD?: string;
    readonly DB_NAME?: string;
    readonly SESSION_SECRET?: string;
  }
}

declare const process: {
  readonly env: NodeJS.ProcessEnv;
};
