# SN Shop v3 + Supabase Storage

Готовый Telegram WebApp-магазин с 4 витринами:
- TripShop
- LimbPL
- TripToys
- TripChinaShop

Что уже есть:
- отдельный кабинет продавца
- у каждого продавца свои товары
- добавление своих категорий
- добавление и редактирование товаров
- загрузка фото с телефона или галереи, без ссылок
- фото грузятся в Supabase Storage и не пропадают после деплоя
- карточка товара без оплаты внутри сайта
- покупка только через личные сообщения Telegram
- команды бота `/seller_add @username` и `/seller_remove @username`

## Что нужно перед запуском

1. Создай бота через BotFather и возьми токен.
2. Создай проект в Supabase.
3. В Storage создай bucket `sn-shop` и сделай его public.
4. Скопируй из Project Settings:
   - Project URL
   - service_role key
5. Скопируй `.env.example` в `.env`.

## Пример `.env`

```env
BOT_TOKEN=твой_новый_токен_бота
BASE_URL=https://твоя-ссылка.onrender.com
ADMIN_USERNAMES=LimbDDS
PORT=10000
STORAGE_MODE=supabase
SUPABASE_URL=https://xxxxxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxxxxxxx
SUPABASE_BUCKET=sn-shop
```

## Локальный запуск

```bash
npm install
copy .env.example .env
npm start
```

Для кнопок Telegram нужен только `https://` адрес. Локальный `http://localhost:3000` в кнопках Telegram не работает.

## Deploy на Render

### Build Command
```bash
npm install
```

### Start Command
```bash
npm start
```

### Environment Variables
Добавь в Render:
- `BOT_TOKEN`
- `BASE_URL`
- `ADMIN_USERNAMES`
- `PORT=10000`
- `STORAGE_MODE=supabase`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_BUCKET=sn-shop`

### После деплоя
1. Render выдаст URL, например `https://sn-shop-2.onrender.com`
2. В Render -> Environment вставь этот URL в `BASE_URL`
3. Сделай redeploy
4. В Telegram заново отправь `/start`

## Как работает загрузка фото

Когда продавец добавляет фото в форме товара:
- фото отправляются на сервер
- сервер загружает их в Supabase Storage
- в `data/store.json` сохраняются уже готовые `https://` ссылки
- в карточках товара используются эти ссылки

## Важно

- bucket должен быть public, иначе картинки не будут открываться
- используй именно `service_role key` на сервере, а не anon key
- старый токен бота, который когда-либо светился в чате, лучше не использовать
- если WebApp не открывается в Telegram, почти всегда проблема в `BASE_URL` — там должен быть реальный `https://` URL Render
