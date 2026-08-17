# Implementation Plan: Interactive Gantt Chart View Integration in Planka

This document outlines the step-by-step design and technical implementation strategy to add an interactive **Gantt Chart View** to Planka. It features direct database modeling for card dependencies, API routes, real-time WebSocket sync, Redux-ORM state integration, and an interactive frontend view using `gantt-task-react`.

---

## User Review Required

> [!IMPORTANT]
> **Database Schema & Card Dates**:
> - We will create a new table `card_task_dependency` to represent dependencies (`card_id` -> `predecessor_card_id`).
> - We will also add a `start_date` column to the existing `card` table. If `start_date` is `NULL`, the Gantt view will default to `created_at` or `dueDate - 1 day` for rendering, but updating dates via Gantt drag-and-drop will persist explicit `start_date` and `due_date` values to the database.

> [!NOTE]
> **Real-time Sync**:
> - Card dependency additions and removals will be broadcast in real-time to all connected users via socket room `board:{boardId}`, updating the Gantt view live across sessions.

---

## Proposed Changes

```mermaid
graph TD
    DB[(PostgreSQL DB)] <--> Waterline[Sails.js Waterline ORM]
    Waterline <--> Controllers[CardTaskDependencies / Boards Controllers]
    Controllers <--> Sockets[Sails WebSockets / REST API]
    Sockets <--> Sagas[Redux Sagas]
    Sagas <--> ReduxORM[Redux-ORM State]
    ReduxORM <--> GanttView[React GanttView Component (gantt-task-react)]
```

---

### 1. Database & Server (Sails.js Backend)

#### [NEW] `server/db/migrations/20260807000000_add_card_task_dependencies.js`
- Knex migration creating `card_task_dependency` table:
  - `id`: bigInteger PK, `next_id()`
  - `card_id`: bigInteger, non-null (successor card)
  - `predecessor_card_id`: bigInteger, non-null (predecessor card)
  - `created_at` / `updated_at`: timestamps
  - Unique index on `['card_id', 'predecessor_card_id']`
- Alter `card` table: add timestamp column `start_date`.

#### [NEW] `server/api/models/CardTaskDependency.js`
- Waterline model definition mapping `cardId` and `predecessorCardId` to `Card`.

#### [MODIFY] `server/api/models/Card.js`
- Add `startDate` attribute (`columnName: 'start_date'`).

#### [NEW] `server/api/hooks/query-methods/models/CardTaskDependency.js`
- Query methods (`getByCardIds`, `getByBoardId`, `createOne`, `deleteOneByCardIdAndPredecessorCardId`).

#### [NEW] `server/api/controllers/card-task-dependencies/create.js`
- Controller handling `POST /api/cards/:cardId/card-task-dependencies`.
- Validates permissions, checks for circular dependencies, creates record, and broadcasts `cardTaskDependencyCreate` socket event.

#### [NEW] `server/api/controllers/card-task-dependencies/delete.js`
- Controller handling `DELETE /api/cards/:cardId/card-task-dependencies/predecessorCardId::predecessorCardId`.
- Removes record and broadcasts `cardTaskDependencyDelete` socket event.

#### [MODIFY] `server/config/routes.js`
- Register API routes for card task dependencies.

#### [MODIFY] `server/api/controllers/boards/show.js`
- Load `cardTaskDependencies` for board cards and return in response payload under `included.cardTaskDependencies`.

#### [MODIFY] `server/api/helpers/update-card.js`
- Support updating `startDate` when updating card dates.

---

### 2. Client Side (React + Redux Frontend)

#### [MODIFY] `client/package.json`
- Add `gantt-task-react` dependency.

#### [MODIFY] `client/src/constants/Enums.js` & `Icons.js`
- Add `GANTT: 'gantt'` to `BoardViews`.
- Add `[BoardViews.GANTT]: 'chart bar'` to `BoardViewIcons`.

#### [NEW] `client/src/models/CardTaskDependency.js` & [MODIFY] `client/src/models/index.js`, `client/src/orm.js`
- Define Redux-ORM `CardTaskDependency` model and register in ORM.

#### [NEW] `client/src/actions/card-task-dependencies.js` & [MODIFY] `client/src/constants/ActionTypes.js`
- Redux action types and creators (`CARD_TASK_DEPENDENCY_CREATE`, `CARD_TASK_DEPENDENCY_DELETE`).

#### [NEW] `client/src/sagas/card-task-dependencies.js` & [NEW] `client/src/entry-actions/card-task-dependencies.js`
- Sagas for calling backend APIs and entry actions for component dispatching.

#### [MODIFY] `client/src/reducers/orm.js`
- Handle creating and removing `CardTaskDependency` records in ORM state when actions/socket events arrive.

#### [NEW] `client/src/components/boards/Board/GanttView.jsx`
- Functional component embedding `Gantt` from `gantt-task-react`.
- Converts cards and dependencies from Redux-ORM into Gantt `Task` format.
- Implements interactive handlers:
  - `onDateChange`: dispatches `updateCard` entry action with new `startDate` and `dueDate`.
  - `onProgressChange`: calculates/updates card checklist or task completion status.
  - View mode toolbar (Day, Week, Month view).

#### [MODIFY] `client/src/components/boards/Board/FiniteContent.jsx` & `Board.jsx`
- Render `GanttView` when `board.view === BoardViews.GANTT`.

#### [MODIFY] `client/src/components/boards/BoardActions/RightSide/RightSide.jsx`
- Include Gantt view icon in the view switcher button group.

---

### 3. MCP Server Integration (`kanban-mcp`)

#### [MODIFY] `common/types.ts`
- Add `startDate` to `PlankaCardSchema` (`z.string().nullable().optional()`).
- Add `PlankaCardTaskDependencySchema` (`id`, `cardId`, `predecessorCardId`, `createdAt`, `updatedAt`).

#### [NEW] `operations/cardDependencies.ts`
- `createCardDependency(cardId: string, predecessorCardId: string)`:
  - Calls `POST /api/cards/:cardId/card-task-dependencies` with `{ predecessorCardId }`.
- `deleteCardDependency(cardId: string, predecessorCardId: string)`:
  - Calls `DELETE /api/cards/:cardId/card-task-dependencies/predecessorCardId::predecessorCardId`.
- `getCardDependencies(cardId: string)`:
  - Queries predecessor and successor relationships for a specific card.

#### [MODIFY] `operations/cards.ts`
- Add `startDate` and `dueDate` support in `CreateCardSchema` and `createCard()`.
- Add `startDate` (with `null` support) in `UpdateCardSchema` and `updateCard()`.

#### [MODIFY] `index.ts`
- Extend `mcp_kanban_card_manager`:
  - **New actions**: `"add_dependency"`, `"remove_dependency"`, `"get_dependencies"`.
  - **New parameters**:
    - `startDate`: `z.string().nullable().optional().describe("Card start date (ISO format)")`
    - `predecessorCardId`: `z.string().optional().describe("Predecessor card ID for dependency operations")`
  - Wire actions to execute dependency and date operations.

#### [MODIFY] `tools/card-details.ts` & `tools/board-summary.ts`
- Include `startDate`, `dueDate`, and `dependencies` (predecessor/successor cards) in the aggregated `getCardDetails` and `getBoardSummary` responses.

---

## Verification Plan

### Automated Tests
1. **Frontend Lint & Build**:
   ```bash
   npm --prefix client run lint
   npm --prefix client run build
   ```
2. **Backend Unit/Integration Tests**:
   ```bash
   npm --prefix server run test
   ```
3. **MCP Server Build & Tests**:
   ```bash
   npm run build
   npm test
   ```

### Manual Verification
1. **Gantt View Switcher**: Open a board and click the new Gantt View icon in the top-right toolbar.
2. **Card Rendering**: Verify all board cards display as task bars with start dates, due dates, and names.
3. **Dependency Visualization & Creation**: Connect card predecessor arrows on the Gantt chart and verify they persist to the DB.
4. **Drag & Drop Resizing**: Move and resize cards in the Gantt view and verify `startDate` and `dueDate` update in real time.
5. **Real-time Socket Test**: Open the board in two browser tabs/windows side by side. Add a dependency or move a card in one tab, and confirm the other tab updates instantly via WebSocket.
6. **MCP Tool Verification**: Use `mcp_kanban_card_manager` to set `startDate`, add dependencies between cards, and inspect results via `get_details`.

