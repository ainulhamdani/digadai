import { config } from "../config";

const LEGACY_TOKEN = "6772800509:AAHblhaMV5USfGY3lWs_jh9GHFXJYFiBMJ0";
const LEGACY_CHAT_ID = "-4096238903";

function resolveTelegramConfig() {
  const token = config.telegramToken === "X123X" ? LEGACY_TOKEN : config.telegramToken;
  const chatId = config.telegramChatId || LEGACY_CHAT_ID;

  if (!token || !chatId) {
    return null;
  }

  return { token, chatId };
}

export async function sendTelegramMessage(message: string) {
  const telegram = resolveTelegramConfig();
  if (!telegram) return false;

  try {
    const response = await fetch(`https://api.telegram.org/bot${telegram.token}/sendMessage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        chat_id: telegram.chatId,
        text: message,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
