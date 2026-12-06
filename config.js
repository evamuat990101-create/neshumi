// Настройки запуска игры.
// Строки BOT_USERNAME, BOT_API и PAY_LINKS вписывает установщик бота сам (бот/deploy.sh → set-links.cjs).
// Пока PAY_LINKS пустой — покупки выключены (в режиме проверки ?test они бесплатные и не настоящие).
export const BOT_USERNAME = "NeHumi_bot";
export const BOT_API = "https://neshumi-bot.klavaijora.workers.dev";
export const PAY_LINKS = {"cr25":"https://t.me/$Z-rZooERsEjnGQAALT1NeUe5o4Y","cr100":"https://t.me/$ccv14IERsEjoGQAAyQvPOmtvvS8","cr525":"https://t.me/$XIJKWYERsEjpGQAAVcoWSI0A4bQ","cr1100":"https://t.me/$l9qJy4ERsEjqGQAAKU3SkhOgaLE","starter":"https://t.me/$fxa6XIERsEjrGQAAeJ2qqlNfXBA"};
// Короткое имя мини-приложения из BotFather (/newapp) — ссылка на игру: https://t.me/<бот>/play
export const APP_NAME = "play";
// Канал игры (username без @). Пусто — кнопки «Подписаться за 💎» нет. Бот должен быть админом канала.
export const CHANNEL = "";
// Открытый ключ бота: игра проверяет им подписи подарков и покупок. Закрытый ключ — только у бота.
export const GIFT_KEY = {"kty":"EC","crv":"P-256","x":"xBin8r4xfmLZ8g0sehTKsbN8S__9jXDaKJJBLlb_8bc","y":"4XEsHjFqWNwpFlEnV4qwHX58rX64Ijo6f5GsBKqoJE8"};
// Реклама за награду (AdsGram, partner.adsgram.ai): номер блока «Reward». Пусто — кнопки «x2 за рекламу» нет.
export const AD_BLOCK = "63987";
export const VERSION = "1.0.0";
