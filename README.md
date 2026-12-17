# AgentAudit

Кабинет для учебных проверок LLM-агента. Можно создать прогон, получить отчёт, найти запись по имени, сценарию и статусу, отредактировать заметку и удалить прогон с подтверждением.

[Открыть кабинет](https://maksisafronov.github.io/agentaudit-landing/) · [Статус API](https://kmoku.fun/agent-audit/api/healthz) · [Статус агента](https://kmoku.fun/agent-audit/study-agent/healthz) · [Код сервера](https://github.com/MaksiSafronov/Ag3ntAud1t-server) · [Контракт API с примерами](API.md)

## Запуск обоих приложений

Используйте Node.js 24+ и npm. Клонируйте проекты в соседние каталоги.

```sh
git clone https://github.com/MaksiSafronov/agentaudit-landing.git
git clone https://github.com/MaksiSafronov/Ag3ntAud1t-server.git
cd agentaudit-landing
npm ci
```

Для локального сервера в каталоге Ag3ntAud1t-server скопируйте .env.example в .env. Укажите AGENT_URL=http://127.0.0.1:8001/api/chat, FRONTEND_ORIGINS=http://localhost:5173 и ключ LLM_API_KEY выбранного провайдера. Команды `npm run agent` и `npm start` запустите в отдельных терминалах в каталоге сервера. При первом запуске API автоматически создаст SQLite, таблицу и индекс. [Переменные сервера, архитектура и Docker Compose](https://github.com/MaksiSafronov/Ag3ntAud1t-server#readme)

В каталоге клиента скопируйте [.env.example](.env.example) в .env.development.local. Укажите VITE_AUDIT_API_URL=http://127.0.0.1:8000 и VITE_STUDY_AGENT_URL=http://127.0.0.1:8001/api/chat. Запустите `npm run dev` и откройте [localhost:5173](http://localhost:5173/). Для проверки production-сборки задайте обе переменные при запуске `npm run build`, затем выполните `npm run preview`. Origin локального preview должен входить в FRONTEND_ORIGINS.

## GitHub Pages

В Settings → Pages выберите GitHub Actions. Публикация запускается при push в main или вручную через Deploy GitHub Pages. В Settings → Secrets and variables → Actions → Variables можно переопределить публичные адреса.

| Переменная | Значение по умолчанию |
| --- | --- |
| VITE_AUDIT_API_URL | https://kmoku.fun/agent-audit |
| VITE_STUDY_AGENT_URL | https://kmoku.fun/agent-audit/study-agent/api/chat |

Workflow проверяет адреса, запускает Vitest и публикует собранный Vite каталог dist. HashRouter открывает ссылки на отчёт после перезагрузки даже на статическом хостинге. Для запуска CRUD на сервере потребуется [обновление API и маршрутов nginx](https://github.com/MaksiSafronov/Ag3ntAud1t-server/blob/main/DEPLOY.md).

## Архитектура и сценарии

React и TypeScript отвечают за форму, навигацию и представление результатов. Страницы находятся в src/pages, переиспользуемые компоненты в src/components. Слайсы Redux Toolkit хранят прогоны и состояние синхронизации, типизированные селекторы читают их. Все операции с API выполняются через createAsyncThunk. При сетевой ошибке пользователь видит сообщение и может повторить запуск.

| Маршрут | Действия пользователя |
| --- | --- |
| `#/` | Состояние проверок, последний отчёт, недавние прогоны |
| `#/new` | Ввести имя и описание, выбрать сценарий и отправить POST |
| `#/history` | Найти сохранённую запись или сбросить фильтры |
| `#/history/:id` | Открыть отчёт, обновить из API, сохранить заметку, подтвердить удаление |

При загрузке кабинет запрашивает GET /api/audits. Сервер хранит завершённые прогоны в таблице audits. Каждую запись определяют хеш ключа кабинета и ID прогона. Она включает дату, параметры агента, сценарий, отчёт с массивом замечаний и редактируемую заметку. PATCH меняет заметку, DELETE удаляет запись. Ключ этого браузера хранится в localStorage под именем agentaudit:workspace:v1. При потере ключа откроется новая история. Локальный кэш agentaudit:runs:v1 сохраняет в том числе старые записи и неудачные попытки. При недоступной серверной истории видны локальные данные. Запуски через прежний API сохраняются в браузере.

### Интеграция с LLM

API отправляет учебный вопрос внешнему сервису study-agent. Агент обращается к DeepSeek Flash и проверяет получение содержательного текста. В отчёте виден фактический HTTP-статус агента. Число проверок и замечания определяются учебным сценарием. Они не подтверждают фактическую утечку. В собственном сценарии цель и критерий сохраняются для ручной оценки.

## Тесты

| Команда | Что проверяет |
| --- | --- |
| `npm test` | Vitest, редьюсеры, валидация, состояние запросов, формы, история и отчёты в jsdom |
| `npm run storybook` | Интерактивные состояния StatusBadge, EmptyState, PageHeading и AuditList |
| `npm run build-storybook` | Статическая сборка Storybook |
| `npm run test:visual` | Playwright сравнивает девять состояний компонентов с PNG-эталонами |
| `npm run test:e2e` | Два сценария с реальным HTTP API и отдельной SQLite |
| `npm test --prefix ../Ag3ntAud1t-server` | Серверные интеграционные тесты CRUD, ошибок, повторов и изоляции |

Перед браузерными тестами выполните `npx playwright install chromium`. E2E запускает Vite и тестовый сервер из соседнего репозитория. При другой структуре задайте AUDIT_SERVER_DIR с путём к Ag3ntAud1t-server. Тесты используют свободные порты 15173, 18200 и 18201. Внешний агент заменён локальным сервисом. Первый сценарий создаёт запись, находит её, изменяет заметку, очищает кэш прогонов, повторно читает запись с сервера и удаляет её. Второй проверяет обработку сбоя и повтор.

Визуальные тесты автоматически запускают Storybook на порту 16006. В репозитории есть эталоны Chromium для macOS. При добавлении другой ОС создайте её эталоны через `npm run test:visual -- --update-snapshots`, проверьте картинки вручную и повторите тест без флага.

## Шрифт заголовков

Hacked — David Libeau. Для кириллицы используется Hacked Cyr. [Лицензия и уведомления](public/licenses/hacked).
