# TRACE Lite — frontend

TRACE Lite — рабочий интерфейс для аналитика банка, который исследует подозрительные финансовые транзакции. Это **только frontend-прототип**: риск-алгоритм, обработка CSV и backend пока не реализованы.

Риск-скор от 0 до 100 помогает выбрать операции для проверки. Он **не является доказательством мошенничества, не является подтверждённой вероятностью в процентах и не заменяет решение человека**. Приложение не блокирует счета и не выносит обвинительных решений.

> Используйте только вымышленные данные. Не загружайте реальные персональные или банковские данные.

## Установка и запуск

Требуется Node.js 20+ и npm.

```bash
npm install
npm run dev
```

Vite слушает `0.0.0.0:5173`. Откройте локальный адрес из консоли или preview-ссылку.

Доступные проверки:

```bash
npm run typecheck
npm run build
npm run preview
```

## Демонстрационный режим

Демо включается только отдельной кнопкой **«Открыть демонстрационный режим»** на первом экране или в пустом состоянии раздела. Автоматически оно не включается и не связано с загруженным файлом.

- баннер **«ДЕМО — вымышленные данные»** виден на всех страницах;
- есть кнопка **«Выйти из демо»**;
- набор содержит 16 вымышленных операций и 8 вымышленных счетов;
- оценки и текстовые причины — вручную заданные UI fixtures, а не результат модели;
- сводка, количество входящих и исходящих операций, распределение уровней вычисляются из этого набора;
- одна тестовая цепочка явно задана в `src/services/demoData.ts`; фронтенд сам её не обнаруживает;
- кнопка `results.csv` отключена с объяснением — демо не генерирует файл для сдачи.

Демо-данные находятся в `src/services/demoData.ts`. Старый `public/transactions.csv` удалён: frontend не читает CSV организаторов и не использует их как демо. Исходные материалы в `INPUT/` остаются только как материалы кейса и не импортируются приложением.

## Загрузка CSV и настройка API

Frontend проверяет только наличие выбранного файла, непустой размер и расширение `.csv`. Он **не разбирает CSV и не рассчитывает риск в браузере**.

Базовый URL задаётся переменной окружения:

```bash
cp .env.example .env
# VITE_API_BASE_URL=/api
```

По умолчанию используется относительный `/api`, поэтому интерфейс можно разместить за одним доменом или reverse proxy. Не используйте `localhost` в production-конфиге и не храните секреты во frontend-коде.

Если сервер недоступен, пользователь увидит сообщение «Сервер анализа пока не подключён». Демо-данные не подставляются вместо результатов реального файла. Индикатор API в shell меняется после обращения к API; начальное состояние честно показывает, что подключение ещё не настроено.

### Предлагаемый API-контракт

Это контракт для будущей реализации, а не утверждение о существующем сервере.

| Метод | Путь | Назначение |
| --- | --- | --- |
| `POST` | `/api/analyses` | `multipart/form-data`, поле `file`; запуск анализа |
| `GET` | `/api/analyses/{analysisId}` | состояние, сводка и ошибки валидации |
| `GET` | `/api/analyses/{analysisId}/transactions` | оценённые операции |
| `GET` | `/api/analyses/{analysisId}/accounts` | оценённые счета |
| `GET` | `/api/analyses/{analysisId}/graph?accountId=...&depth=1\|2` | узлы, направленные рёбра и необязательные цепочки |
| `GET` | `/api/analyses/{analysisId}/results.csv` | файл результата, сформированный backend |

Идентификаторы в путях кодируются через `encodeURIComponent`, query-параметры графа — через `URLSearchParams`.

Состояния анализа: `uploading` → `processing` → `ready` или `error`. Frontend опрашивает `GET /api/analyses/{analysisId}` без выдуманного процента прогресса. После `ready` клиент дополнительно получает transactions и accounts.

### Примеры TypeScript-структур

```ts
type RiskLevel = 'low' | 'medium' | 'high'

interface Transaction {
  transactionId: string
  timestamp: string
  senderAccount: string
  receiverAccount: string
  amount: number
  channel: string | null
  city: string | null
  senderAccountAgeDays: number | null
  riskScore: number
  riskLevel: RiskLevel
  reasons: string[] | null // null = объяснение не предоставлено
}

interface Account {
  accountId: string
  riskScore: number
  riskLevel: RiskLevel
  reasons: string[] | null
  incomingCount: number | null
  outgoingCount: number | null
  incomingTransactions?: Transaction[] | null
  outgoingTransactions?: Transaction[] | null
}

interface AnalysisSummary {
  transactionCount: number
  uniqueAccountCount: number
  totalAmount: number
  riskCounts: Record<RiskLevel, number>
}

interface GraphNode {
  accountId: string
  riskScore: number | null
  riskLevel: RiskLevel | null
}

interface GraphEdge {
  edgeId: string
  transactionId: string
  sourceAccountId: string
  targetAccountId: string
  amount: number | null
  riskScore: number | null
}

interface InvestigationChain {
  chainId: string
  transactionIds: string[]
  accountIds: string[]
  title?: string
}
```

Если backend встраивает `incomingTransactions` или `outgoingTransactions`, фронтенд показывает их и производные количества; если поля отсутствуют, отображается «—».

`AnalysisService` объявлен в `src/types/analysis.ts` и имеет две реализации:

- `DemoAnalysisService` — только явно включённое демо;
- `ApiAnalysisService` — запросы к будущему backend.

Переключение провайдеров находится в `AnalysisProvider` (`src/context/AnalysisContext.tsx`). UI-компоненты не содержат `fetch` и не импортируют demo fixtures. Если контракт backend изменится, адаптер можно изменить в API-слое, не переписывая страницы.

### results.csv

По условию кейса backend должен вернуть ровно две колонки:

```text
transaction_id,risk_score
```

Один результат на каждую операцию исходного файла; оценки должны совпадать с интерфейсом. Frontend скачивает именно backend-файл через `GET .../results.csv`. Кнопка активна только при `source === 'api'` и статусе `ready`; демо и незавершённый анализ не дают сгенерировать фиктивный файл.

## Страницы и возможности

- **Обзор** — empty state с drag-and-drop, сводка из данных, приоритетные операции, распределение риска и счета.
- **Транзакции** — поиск по ID и счетам, фильтр уровня, сортировка по риску и дате, пагинация, мобильные карточки.
- **Детали операции** — параметры, риск-скор, причины от провайдера, связанные счета и переход к графу.
- **Счета и детали счёта** — оценки, причины, доступные счётчики и связанные транзакции.
- **Граф связей** — React Flow, направленные рёбра со стрелками, глубина 1/2, зум, перемещение, fit-view, выбор узла и перевода, текстовое представление связей.
- **О проекте** — назначение, ограничения и человек как принимающий решение.

Уровни: `0–39` — Низкий, `40–69` — Средний, `70–100` — Высокий. Цвет дублируется текстом и иконкой. Реализованы skeleton loading, empty states, ошибки API и поддержка `prefers-reduced-motion`.

## Структура проекта

```text
src/
  components/       # UI, shell, таблицы и граф
  context/          # общее состояние анализа и переключение провайдеров
  pages/            # страницы и детали
  services/         # ApiAnalysisService, DemoAnalysisService и fixtures
  types/            # TypeScript-контракт
  utils/            # форматирование и агрегация предоставленных строк
```

## Библиотеки и компоненты

Реально используются следующие библиотеки:

- React и React DOM — UI;
- React Router — навигация и параметры URL;
- TypeScript — типы и API-контракт;
- Vite и Tailwind CSS 4 — сборка и стили;
- Lucide React — иконки;
- `@xyflow/react` (React Flow) — интерактивный граф.

React Flow выбран вместо Cytoscape.js, потому что предоставляет перетаскивание, зум и fit-view из коробки и естественно вписывается в React-приложение.

UI-компоненты — shell, панели, таблица, dropzone, бейджи и панели деталей — написаны самостоятельно на Tailwind. Код или платные шаблоны 21st.dev не копировались. Reference Settle и table-08 использовались только как общее визуальное направление, а не как источник кода. Скопированных сторонних компонентов в проекте нет.

Лицензии npm-пакетов проверены по их package metadata:

| Пакет | Лицензия |
| --- | --- |
| React, React DOM, React Router | MIT |
| Vite, Tailwind CSS, @tailwindcss/vite | MIT |
| TypeScript | Apache-2.0 |
| Lucide React | ISC |
| @xyflow/react | MIT |

## Что пока не реализовано без backend

- обработка и валидация настоящего CSV;
- настоящий риск-алгоритм и объяснения;
- поиск настоящих цепочек;
- хранение анализов, авторизация и база данных;
- реальный `results.csv` и его скачивание;
- подтверждённая точность модели или другие модельные KPI.

Такие ограничения являются сознательными границами frontend-прототипа, а не визуальными заглушками.

## Видео продукта Secusafe

https://youtube.com/???????

## Авторы

NIS Shymkent Abay, команда Generators. Участники:
- Yergazi Sagi, 11A, Capitan, AI/ML, Frontend
- Makhmud Abay, 11A, Member, Pitch/Speaker, Backend
- Tolbasyn Bekseyit, 11A, Member, Backend, Design

## Preview

Preview развёрнут во временном Vercel-проекте для тестирования и будет удалён после проверки.
