# AgentAudit

AgentAudit — учебный кабинет для демонстрации проверок защитных правил LLM-агентов. Веб-приложение использует React, TypeScript, Redux Toolkit и React Router.

## GitHub Pages

1. В настройках репозитория выберите **Pages → Source → GitHub Actions**. Для адреса на домене `github.io` используйте настройки Pages без **Custom domain**. [Документация GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. По умолчанию сборка использует API и учебного агента на `kmoku.fun`. Чтобы сменить адреса, задайте переменные в **Settings → Secrets and variables → Actions → Variables**.

   | Переменная | Значение по умолчанию |
   | --- | --- |
   | `VITE_AUDIT_API_URL` | `https://kmoku.fun/agent-audit` |
   | `VITE_STUDY_AGENT_URL` | `https://kmoku.fun/agent-audit/study-agent/api/chat` |

3. Отправьте изменения в `main` или запустите **Deploy GitHub Pages** для ветки `main`. Откройте адрес из шага публикации. Для текущего репозитория стандартный адрес — [maksisafronov.github.io/agentaudit-landing](https://maksisafronov.github.io/agentaudit-landing/). Корень сайта открывает кабинет.
4. Создайте проверку «Системный промпт». Кабинет отправит запрос к API, API вызовет учебного агента, а в отчёте появится HTTP-статус и результат сценария. История сохраняется в браузере.

## Локальный запуск кабинета

Установите Node.js 22.12+ из ветки 22 или Node.js 24 и новее. Возьмите адреса запущенных сервисов из своей конфигурации.

```sh
npm ci
VITE_AUDIT_API_URL=https://kmoku.fun/agent-audit \
VITE_STUDY_AGENT_URL=https://kmoku.fun/agent-audit/study-agent/api/chat \
npm run dev
```

Кабинет открывается по адресу [localhost:5173](http://localhost:5173/). Для локальных запросов добавьте `http://localhost:5173` в список `FRONTEND_ORIGINS` на сервере через запятую и перезапустите API.

```sh
npm test        # unit- и компонентные тесты
npm run build   # проверка типов и сборка в dist/
npm run preview # локальный просмотр собранной версии
```

## Страницы и данные

| Маршрут кабинета | Назначение |
| --- | --- |
| `#/` | Состояние проверок и последние прогоны |
| `#/new` | Настройки и запуск учебного прогона |
| `#/history` | История, поиск и фильтр по статусу |
| `#/history/:id` | Состояние прогона и отчёт с рекомендациями |

Redux Toolkit хранит прогоны в слайсе. Страницы читают состояние через типизированные селекторы, а `createAsyncThunk` обрабатывает вызов API. `localStorage` сохраняет прогоны для текущего браузера. После перезагрузки незавершённый прогон возобновляется. Для сброса истории удалите в браузере ключ `agentaudit:runs:v1`.

Сценарии отчётов находятся в `src/features/audits/scenarios.ts`. Общие компоненты находятся в `src/components`, страницы — в `src/pages`.

## Шрифт заголовков

Hacked — David Libeau. Для русских букв используется версия Hacked Cyr из предоставленного архива. Уведомления и текст CC BY 4.0 приложены в [public/licenses/hacked](public/licenses/hacked).
