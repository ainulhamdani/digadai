import path from "node:path";

export const config = {
  port: Number(process.env.PORT ?? 3000),
  sessionCookieName: "eva_session",
  sessionDurationHours: 12,
  timezone: process.env.APP_TIMEZONE ?? "Asia/Makassar",
  db: {
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "eva",
    password: process.env.DB_PASSWORD ?? "eva",
    database: process.env.DB_NAME ?? "digadai_new",
  },
  legacyUploadsRoot: path.resolve(import.meta.dir, "../../../codeigniter/public/upload"),
  legacyScanRoot: path.resolve(import.meta.dir, "../../../codeigniter/public/upload/scan_ktp"),
  legacyFavicon: path.resolve(import.meta.dir, "../../../codeigniter/public/favicon.png"),
  telegramToken: process.env.TELEGRAM_TOKEN ?? "X123X",
  telegramChatId: process.env.TELEGRAM_CHAT_ID ?? "-4096238903",
};
