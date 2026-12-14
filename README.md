# Arena 5v5

Командный шутер в браузере: 5×5, бомба, экономика, аккаунты, голда, скины, ELO.
Клиент: Three.js. Сервер: Node.js + Socket.IO + Postgres.

## Локально
    npm install
    ADMIN_LOGIN=admin ADMIN_PASSWORD=секрет MIN_PLAYERS=1 npm start   # http://localhost:3000
Без DATABASE_URL данные пишутся в data.json.

## Render
1. Залейте код в GitHub, в Render: New → Blueprint (создаст сервис и базу из render.yaml).
2. В Environment сервиса задайте ADMIN_LOGIN и ADMIN_PASSWORD (пароль нигде в коде не хранится).
3. Каждый `git push` автоматически деплоится. Аккаунты, голда, скины и рейтинг лежат в базе и деплой переживают.
4. Идущие матчи при деплое перезапускаются; игроки переподключаются сами, прогресс аккаунтов не теряется.

Если бесплатная база Render у вас истечёт, возьмите любую другую Postgres (Neon, Supabase) и вставьте её строку в DATABASE_URL.

## Админ
Войдите под ADMIN_LOGIN, откроется вкладка «Админ»: выдать/списать голду, выдать/забрать скин по логину игрока.
