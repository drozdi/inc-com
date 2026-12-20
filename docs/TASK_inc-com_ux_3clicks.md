# Задание на оптимизацию интерфейса inc-com по правилу трёх кликов

## 1. Цель и жёсткие правила

### Цель
Оптимизировать пользовательский интерфейс веб-приложения `inc-com` так, чтобы любой типовой сценарий (открыть главный раздел, внести расход/доход/перевод, отсканировать чек, найти статью в дереве из ~900 позиций, открыть справочник товаров, найти операцию в журнале, поправить свежую запись, перейти в настройки и участников счёта) выполнялся **не более чем за 3 клика** как на десктопе (`>= sm`), так и на телефоне (`< sm`, ширина 375–480 px).

### Стек и база кода
- **Репозиторий:** `inc-com` (клиент в `client/`, сервер в `server/`, актуальное состояние проверено по коммиту `96040b1`).
- **Фронтенд:** React, TypeScript, `react-router-dom`, `@mantine/core` (^9.9.1), `@mantine/dates`, `@mantine/form`, `@mantine/hooks`, `@mantine/modals`, `@mantine/notifications`, `@tanstack/react-query`, `dayjs`, иконки `react-icons/tb` и `react-icons/fi`.
- **Команды проверки в `client/`:**
  - `npm run build` (выполняет `tsc -b && vite build`)
  - `npm run lint:ts` (выполняет `eslint "./src/**/*.{ts,tsx}"`)
  - `npm run test:vite`

### Что нельзя ломать
1. **Серверный API не менять.** Все 7 заданий выполняются исключительно на клиенте (`client/src/`). Серверный `GET /api/overview` и `GET /api/transactions` уже отдают все нужные поля (`date`, `transferId`, `accounts`, фильтр `q`, `dateFrom`, `dateTo`).
2. **Обратная совместимость маршрутов.** Все существующие URL (`/dictionaries`, `/dictionaries/categories`, `/dictionaries/categories/:id`, `/dictionaries/items`, `/dictionaries/items/new`, `/dictionaries/items/:id`, `/accounts/:id`, `/accounts/:id/categories`, `/operation/new`, `/operation/:id/edit`, `/transfer/:id/edit`, `/journal`, `/budget`, `/reports`, `/settings`, а также все `Legacy*Redirect`) обязаны продолжать работать.
3. **Два дерева статей.** На странице статей сохраняются два отдельных дерева: «Расходы» и «Доходы» (не объединять их в одно дерево с переключателем).
4. **Права доступа.** Кнопка «Удалить» в меню счёта показывается только при `account.isMaster === true`; права на редактирование и перетаскивание статей не ослаблять.
5. **Обязательная передача статьи.** Логика отправки `categoryId` в `TransactionForm` и `TransactionItemsEditor` сохраняется без изменений.

### Что запрещено добавлять
Не реализовывать и не выводить в интерфейс:
- интеграции с банками;
- курсы валют и мультивалютную конвертацию;
- учёт долгов и кредитных графиков;
- категории товаров (`/item-categories` остаётся редиректом);
- кнопку «Повторить операцию»;
- виджет статуса ФНС на Обзоре.

---

## 2. Таблица маршрутов и кликов «Было → Стало»

Под одним кликом понимается одно нажатие на элемент навигации/кнопку (ввод текста в поле поиска считается 1 действием после фокуса). Исходная точка — любой экран приложения (если не указано «с Обзора»).

| № | Сценарий пользователя | Целевой маршрут | Десктоп: было → стало | Телефон (`< sm`): было → стало |
|---|---|---|---|---|
| 1 | Перейти в «Обзор», «Журнал», «Бюджет» | `/`, `/journal`, `/budget` | 1 → **1** | 1 (из нижней панели, без иконок) → **1** (нижняя панель с иконками и активным состоянием) |
| 2 | Перейти в «Отчёты» | `/reports` | 1 → **1** | 2 (Бургер → Отчёты) → **1** (5-я кнопка нижней панели) |
| 3 | Открыть форму нового расхода | `/operation/new?type=expense` | 2 (Добавить → Расход) → **1** (кнопка «+ Расход») | 1 (незаметная «＋») → **1** (выделенная центральная кнопка «+») |
| 4 | Открыть форму дохода или перевода | `/operation/new?type=income`, `?type=transfer` | 2 (Добавить → Доход/Перевод) → **2** (стрелка `▾` → пункт, или 2 через форму) | 3 (Бургер/Добавить → пункт) → **2** («+» → переключатель в форме) |
| 5 | Открыть сканер QR-чека | `/operation/new?type=expense&scan=1` | 2 (Добавить → Сканировать чек) → **2** (стрелка `▾` → Сканировать чек, либо «+ Расход» → «Сканировать чек») | 2 (Добавить в тесной шапке → Сканировать чек) → **1** (иконка чека в шапке) |
| 6 | Открыть дерево статей основного счёта | `/dictionaries/categories/:defaultId` | 2 (Справочники → выбор счёта) → **1** (Справочники открывают сразу статьи) | 3 (Бургер → Справочники → выбор счёта) → **2** (Бургер → Справочники) |
| 7 | Открыть справочник «Товары» | `/dictionaries/items` | нет ссылки в UI → **2** (Справочники → вкладка «Товары») | нет ссылки в UI → **3** (Бургер → Справочники → вкладка «Товары») |
| 8 | Найти статью в дереве из ~900 статей | `/dictionaries/categories/:id` или форма операции | 4–5 (ручное раскрытие веток) → **2** (фокус в поиск + ввод) | 4–5 → **2** (фокус в поиск + ввод) |
| 9 | Открыть правку последней операции с Обзора | `/operation/:id/edit` или `/transfer/:transferId/edit` | 3+ (Журнал → поиск → клик) → **1** (клик по строке на Обзоре) | 3+ → **1** (клик по строке на Обзоре) |
| 10 | Найти трату за сегодня / прошлый месяц в Журнале | `/journal?from=...&to=...&q=...` | 3–4 (свой период + 2 даты + прокрутка к поиску) → **2** (кнопка периода + поиск сверху) | 4–5 → **2** (поиск и пресеты на первом экране) |
| 11 | Открыть журнал конкретного счёта с Обзора | `/journal?account=:id` | 1 (только по левой части карточки) → **1** (вся карточка кликабельна) | 1 → **1** (вся карточка кликабельна) |
| 12 | Открыть настройки и участников счёта с Обзора | `/accounts/:id` | 2 (`⋮` → Настройки счёта) → **1** (явная иконка настроек на карточке) | 2 (`⋮` → Настройки счёта) → **1** (явная иконка настроек на карточке) |

---

## 3. Пошаговые задания (1–7)

---

### Задание 1. Нижняя панель навигации на телефоне (`< sm`)

#### Цель и лимит кликов
- **Было на телефоне:** 5-я кнопка нижней панели вела в `/settings` («Ещё»), до «Отчётов» нужно было открывать бургер (2 клика); кнопки без иконок и без подсветки активного раздела; шапка на 375 px перегружена (`Burger`, `Divider`, `Назад`, `Title`, `AddMenu`, `PersonalLink`, `InOutLink`, `ThemeBtn`); фиксированная панель перекрывала нижнюю часть контента.
- **Должно стать:** главные экраны (`Обзор`, `Журнал`, `+ Расход`, `Бюджет`, `Отчёты`) — **1 клик** из нижней панели; сканер чека — **1 клик** из шапки; второстепенные разделы (`Справочники`, `Настройки`, профиль, тема, выход) — **2 клика** через бургер.

#### Файлы для изменения
- **Создать:** `client/src/features/menu/mobile-bottom-nav.tsx`
- **Создать:** `client/src/features/menu/mobile-bottom-nav.module.css`
- **Изменить:** `client/src/layouts/main-layout/main-layout.tsx`

#### Что сейчас в коде
В `client/src/layouts/main-layout/main-layout.tsx`:
- Используется `const breakpoint = useBreakpoint('sm');` (из `@/shared/hooks`, возвращает `true` при `max-width: theme.breakpoints.sm`).
- Внутри `AppShell` (строки 134–156) встроен сырой `<Group justify="space-around" hiddenFrom="sm" ...>` с 5 текстовыми `Button`: `Обзор`, `Журнал`, `＋`, `Бюджет`, `Ещё` (`/settings`).
- В `AppShell.Header` правая группа `<Group wrap="nowrap" gap="xs">` всегда рендерит `<AddMenu />`, `<PersonalLink />`, `<InOutLink />`, `<ThemeBtn />` — на 375 px они сжимают заголовок.
- В `AppShell.Navbar` нижняя секция `<AppShell.Section p="xs"></AppShell.Section>` пуста.
- В `AppShell.Main` используется `<ScrollArea h={...}><Container size="xl" p="md"><Outlet /></Container></ScrollArea>` без учёта высоты нижней панели.
- `AppShell.Footer` рендерится условно при `hasFooter` (используется в `TransferForm`, `AccountForm`, `PersonalForm` через `<Template.Footer>`).

#### Что сделать по шагам
1. **Создать `client/src/features/menu/mobile-bottom-nav.module.css`:**
   - Класс `.bar`:
     - `position: fixed; left: 0; right: 0; z-index: 100;`
     - `display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); align-items: center;`
     - `min-height: 58px;`
     - `padding: 4px 4px calc(4px + env(safe-area-inset-bottom, 0px));`
     - `background: var(--mantine-color-body);`
     - `border-top: 1px solid var(--mantine-color-default-border);`
   - Класс `.item`:
     - `display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;`
     - `min-height: 44px; padding: 4px 2px; border-radius: var(--mantine-radius-sm);`
     - `text-decoration: none; font-size: 11px; line-height: 1.1; font-weight: 500;`
     - `color: var(--mantine-color-dimmed);`
   - Селектор `.item[data-active='true']`:
     - `color: var(--mantine-color-blue-filled);`
   - Класс `.addButton`:
     - `display: flex; align-items: center; justify-content: center;`
     - `width: 46px; height: 46px; margin: 0 auto; border-radius: 9999px;`
     - `background: var(--mantine-color-blue-filled); color: var(--mantine-color-white);`
     - `box-shadow: var(--mantine-shadow-sm); text-decoration: none;`

2. **Создать `client/src/features/menu/mobile-bottom-nav.tsx`:**
   - Экспортировать константу `export const MOBILE_BOTTOM_NAV_HEIGHT = 64;` и компонент `export function MobileBottomNav({ hasFooter }: { hasFooter: boolean })`.
   - Получать текущий маршрут через `useLocation()`.
   - Отрисовать `<Box component="nav" aria-label="Основная навигация" hiddenFrom="sm" className={classes['bar']} style={{ bottom: hasFooter ? 60 : 0 }}>` с ровно 5 элементами слева направо:
     1. **Обзор**: `to="/"`, иконка `<TbHome size={20} />`, подпись `Обзор`, активен при `location.pathname === '/'`.
     2. **Журнал**: `to="/journal"`, иконка `<TbHistory size={20} />`, подпись `Журнал`, активен при `location.pathname === '/journal' || location.pathname.startsWith('/journal/')`.
     3. **Центральная кнопка «+»**: `<Link to={transactionNewUrl('expense')} className={classes['addButton']} aria-label="Новый расход"><TbPlus size={24} /></Link>`.
     4. **Бюджет**: `to="/budget"`, иконка `<TbWallet size={20} />`, подпись `Бюджет`, активен при `location.pathname === '/budget'`.
     5. **Отчёты**: `to="/reports"`, иконка `<TbChartPie size={20} />`, подпись `Отчёты`, активен при `location.pathname === '/reports'`.

3. **Обновить `client/src/layouts/main-layout/main-layout.tsx`:**
   - Удалить старый встроенный блок `{breakpoint ? (<Group justify="space-around" hiddenFrom="sm" ...>...</Group>) : null}` (строки 134–156).
   - Подключить `MobileBottomNav` и отрендерить его внутри `AppShell` при `breakpoint`: `{breakpoint ? <MobileBottomNav hasFooter={hasFooter} /> : null}`.
   - В `AppShell.Header`:
     - Правую группу `<AddMenu />`, `<PersonalLink />`, `<InOutLink />`, `<ThemeBtn />` обернуть в `<Group wrap="nowrap" gap="xs" visibleFrom="sm" style={{ flexShrink: 0 }}>`, чтобы на десктопе (`>= sm`) ничего не изменилось.
     - Рядом добавить мобильную кнопку быстрого сканирования чека:
       `<ActionIcon component={Link} to={`${transactionNewUrl('expense')}&scan=1`} variant="light" size="lg" hiddenFrom="sm" aria-label="Сканировать чек"><TbReceipt size={20} /></ActionIcon>`.
   - В `AppShell.Navbar`:
     - В нижней секции `<AppShell.Section p="xs" hiddenFrom="sm">` (видна только на мобильном внутри открытого бургера) добавить `<Divider mb="xs" />` и `<Group justify="space-between" wrap="nowrap"><PersonalLink /><ThemeBtn /><InOutLink /></Group>`, чтобы с телефона доступ к профилю, переключению темы и выходу оставался в 2 клика (Бургер → кнопка). При этом в `MainMenu` уже есть «Справочники» и «Настройки».
   - В `AppShell.Main`:
     - Задать у `<Container size="xl" p="md">` нижний отступ на мобильном, чтобы нижняя панель никогда не перекрывала последнюю карточку или кнопку страницы:
       `pb={{ base: hasFooter ? 'calc(140px + env(safe-area-inset-bottom, 0px))' : 'calc(84px + env(safe-area-inset-bottom, 0px))', sm: 'md' }}`.

#### Чего НЕ делать
- Не показывать `MobileBottomNav` на десктопе (`>= sm`).
- Не убирать `Burger` из мобильной шапки — через него на телефоне открываются «Справочники», «Настройки», «Профиль», переключение темы и «Выйти».
- Не ломать `AppShell.Footer`: когда страница рендерит `<Template.Footer>` (например, кнопка «Сохранить» в `TransferForm`), футер остаётся внизу, а `MobileBottomNav` поднимается над ним (`bottom: 60`).
- Не использовать `Link` без `aria-label` для центральной кнопки `+`.

#### Чек-лист проверки
- [ ] Десктоп (`1280×800`): нижней панели нет; в шапке видны кнопка добавления, профиль, выход, тема; боковое меню сворачивается/разворачивается как раньше.
- [ ] Телефон (`375×812`): внизу ровно 5 кнопок: `Обзор`, `Журнал`, синий круг `+`, `Бюджет`, `Отчёты`.
- [ ] Телефон: переход по каждой из 5 кнопок открывает нужный маршрут за 1 клик, активная кнопка подсвечена синим.
- [ ] Телефон: кнопка `+` открывает `/operation/new?type=expense`; иконка чека в шапке открывает `/operation/new?type=expense&scan=1`.
- [ ] Телефон: Бургер открывает меню со «Справочниками», «Настройками», а внизу меню видны Профиль, Тема и Выход; после клика по пункту меню само закрывается.
- [ ] Телефон: прокрутить Обзор, Журнал и форму Перевода (где есть `Template.Footer`) до самого конца — нижняя панель не закрывает последние элементы.

---

### Задание 2. Справочники без промежуточного экрана + доступ к «Товарам»

#### Цель и лимит кликов
- **Было:** клик по «Справочники» (`/dictionaries`) редиректил на `/dictionaries/categories` со списком карточек счетов (`CategoriesAccountPage`); только после выбора счёта открывались статьи (2 клика на десктопе, 3 на телефоне). На справочник «Товары» (`/dictionaries/items`) ссылки в интерфейсе не было вообще.
- **Должно стать:** клик по «Справочники» сразу открывает единый экран с вкладками **«Статьи | Товары»** и выбранным счётом по умолчанию. Статьи основного счёта — **1 клик** (десктоп) / **2 клика** (телефон); «Товары» или статьи другого счёта — **2 клика** (десктоп) / **3 клика** (телефон).

#### Файлы для изменения
- **Создать:** `client/src/pages/dictionaries/dictionaries-page.tsx`
- **Создать:** `client/src/pages/dictionaries/index.ts`
- **Изменить:** `client/src/pages/categories/categories-page.tsx`
- **Изменить:** `client/src/pages/items/items-list-page.tsx`
- **Изменить:** `client/src/app/app-routes.tsx`

#### Что сейчас в коде
- `client/src/app/app-routes.tsx`:
  - `/dictionaries` → `<Navigate to="/dictionaries/categories" replace />`
  - `/dictionaries/categories` → `<CategoriesAccountPage />`
  - `/dictionaries/categories/:id` → `<CategoriesPage />`
  - `/dictionaries/items` → `<ItemsListPage />`
  - `/accounts/:id/categories` → `<CategoriesPage />`
- `client/src/pages/categories/categories-page.tsx`: читает `id` только из `useParams()`, принимает `{ embedded?: boolean }`.
- `client/src/pages/items/items-list-page.tsx`: всегда рендерит `<Template.Title>Товары</Template.Title>`; в `rowActions` кнопка «Редактировать» ведёт на `/items/${item.id}` (старый путь), хотя ссылка в таблице ведёт на `/dictionaries/items/${item.id}`.
- Счёт по умолчанию хранится в `userDataApi.getOptional(DEFAULT_ACCOUNT_CODE)` и разбирается через `parseDefaultAccountId` (из `@/shared/lib/default-account`).

#### Что сделать по шагам
1. **Доработать `client/src/pages/categories/categories-page.tsx`:**
   - Расширить пропсы: `export function CategoriesPage({ embedded = false, accountId: propAccountId }: { embedded?: boolean; accountId?: number })`.
   - Вычислять `const accountId = propAccountId ?? Number(id);`.
   - При невалидном `accountId` (`!accountId || Number.isNaN(accountId)`) возвращать `null`.
   - Все существующие места (`/accounts/:id?tab=categories` в `AccountDetailPage` и `/accounts/:id/categories`) продолжат работать без изменений.

2. **Доработать `client/src/pages/items/items-list-page.tsx`:**
   - Добавить проп: `export function ItemsListPage({ embedded = false }: { embedded?: boolean })`.
   - Обернуть заголовок: `{embedded ? null : <Template.Title>Товары</Template.Title>}`.
   - В `rowActions` исправить переход редактирования с `navigate(`/items/${item.id}`)` на `navigate(`/dictionaries/items/${item.id}`)`, чтобы URL оставался в разделе справочников.

3. **Создать `client/src/pages/dictionaries/dictionaries-page.tsx` и `client/src/pages/dictionaries/index.ts`:**
   - Компонент `export function DictionariesPage({ activeTab }: { activeTab: 'categories' | 'items' })`.
   - Загрузить счета через `useAccountsQuery()` и типы счетов через `useEnumsTypeAccount()`, построить опции через `buildAccountSelectOptions` и `renderAccountSelectOption` (из `@/shared/lib/format-account-select-label`).
   - Загрузить сохранённый счёт по умолчанию:
     ```ts
     const [defaultAccountId, setDefaultAccountId] = useState<number | undefined>();
     const [defaultLoaded, setDefaultLoaded] = useState(false);
     useEffect(() => {
       let cancelled = false;
       void userDataApi.getOptional(DEFAULT_ACCOUNT_CODE)
         .then((row) => {
           if (!cancelled) {
             setDefaultAccountId(parseDefaultAccountId(row?.value));
             setDefaultLoaded(true);
           }
         })
         .catch(() => {
           if (!cancelled) {
             setDefaultAccountId(undefined);
             setDefaultLoaded(true);
           }
         });
       return () => { cancelled = true; };
     }, []);
     ```
   - Определить `selectedAccountId` строго в таком порядке приоритета:
     1. Параметр URL `:id` (из `useParams()`), если он число `> 0` и присутствует в `accounts`.
     2. `defaultAccountId`, если присутствует в `accounts`.
     3. `accounts[0]?.id` (первый доступный счёт).
     4. `undefined`, если `accounts.length === 0`.
   - Рендерить:
     - `<Template.Title>Справочники</Template.Title>`
     - `<Tabs value={activeTab} onChange={handleTabChange}>` с двумя вкладками:
       - `<Tabs.Tab value="categories">Статьи</Tabs.Tab>`
       - `<Tabs.Tab value="items">Товары</Tabs.Tab>`
     - При переключении вкладки:
       - на `'categories'` → `navigate(selectedAccountId ? `/dictionaries/categories/${selectedAccountId}` : '/dictionaries/categories')`;
       - на `'items'` → `navigate('/dictionaries/items')`.
     - Внутри `<Tabs.Panel value="categories" pt="md">`:
       - Пока `isAccountsLoading || !defaultLoaded` — показать `<Loader size="sm" />`.
       - Если `accounts.length === 0` — показать:
         `<Stack gap="sm"><Text size="sm" c="dimmed">Чтобы работать со статьями, сначала создайте счёт.</Text><Button component={Link} to="/accounts/new" w="fit-content">Создать счёт</Button></Stack>`.
       - Иначе:
         - Сверху компактный `Select` «Счёт» (`data={accountOptions}`, `value={selectedAccountId ? String(selectedAccountId) : null}`, `searchable`, `allowDeselect={false}`, `renderOption={renderAccountSelectOption}`, `leftSection={<AccountColorDot color={getAccountOptionColor(accountOptions, selectedAccountId ? String(selectedAccountId) : null)} />}`, `w={{ base: '100%', sm: 320 }}`).
         - При смене счёта вызывать `navigate(`/dictionaries/categories/${value}`, { replace: true })`.
         - Ниже рендерить `<CategoriesPage key={selectedAccountId} accountId={selectedAccountId} embedded />`.
     - Внутри `<Tabs.Panel value="items" pt="md">`:
       - Рендерить `<ItemsListPage embedded />`.

4. **Обновить `client/src/app/app-routes.tsx`:**
   - Импортировать `DictionariesPage` из `@/pages/dictionaries`.
   - В ветке `path: 'dictionaries'` заменить маршруты на:
     ```tsx
     {
       path: 'dictionaries',
       element: <Outlet />,
       children: [
         { path: '', element: <Navigate to="/dictionaries/categories" replace /> },
         { path: 'categories', element: <DictionariesPage activeTab="categories" /> },
         { path: 'categories/:id', element: <DictionariesPage activeTab="categories" /> },
         { path: 'items', element: <DictionariesPage activeTab="items" /> },
         { path: 'items/new', element: <ItemFormPage /> },
         { path: 'items/:id', element: <ItemFormPage /> },
       ],
     },
     ```
   - Остальные маршруты (`/accounts/:id/categories`, `/categories`, `/categories/:id`, `/items`, `/items/:id`) не удалять.

#### Чего НЕ делать
- Не удалять `/accounts/:id/categories` и вкладку «Статьи» внутри `AccountDetailPage`.
- Не показывать на вкладке «Статьи» старый экран с карточками счетов (`CategoriesAccountPage`).
- Не дублировать `<Template.Title>` внутри вложенных `CategoriesPage` и `ItemsListPage`, когда передан `embedded={true}`.

#### Чек-лист проверки
- [ ] Клик по «Справочники» в меню сразу открывает вкладку «Статьи» с выбранным счётом по умолчанию (без промежуточного списка счетов).
- [ ] Если счёт по умолчанию не задан — выбран первый счёт из списка.
- [ ] Если счетов нет — отображается понятный текст и кнопка «Создать счёт», ведущая на `/accounts/new`.
- [ ] Смена счёта в `Select` обновляет оба дерева статей и меняет URL на `/dictionaries/categories/<id>`.
- [ ] Клик по вкладке «Товары» открывает `/dictionaries/items`, список товаров, поиск и кнопка «Создать товар» работают.
- [ ] Прямой переход по `/dictionaries/categories/<id>`, `/dictionaries/items`, `/accounts/<id>/categories` работает без ошибок.

---

### Задание 3. Поиск по дереву статей (на странице статей и в форме операции)

#### Цель и лимит кликов
- **Было:** в дереве CashFly2 ~900 статей, по умолчанию все ветки свёрнуты; на странице статей поиска нет совсем (4–5 кликов на раскрытие уровней). В форме операции (`TransactionForm` и `TransactionItemsEditor`) используется `TreeSelect` с поиском только по `label`, без поиска по ключевым словам (`keywords`) и без гарантированного авто-раскрытия и сброса веток.
- **Должно стать:** 1 поле поиска сверху на странице статей (фильтрует оба дерева «Расходы» и «Доходы» одновременно) и 1 поле поиска внутри выбора статьи в форме операции (и в строках «Состава покупки»). Поиск любой статьи — **2 действия** (фокус + ввод).

#### Файлы для изменения
- **Создать:** `client/src/shared/lib/category-tree-filter.ts`
- **Создать:** `client/src/features/transaction-form/ui/CategoryTreePicker.tsx`
- **Изменить:** `client/src/pages/categories/categories-page.tsx`
- **Изменить:** `client/src/features/category/list.tsx`
- **Изменить:** `client/src/features/transaction-form/ui/TransactionForm.tsx`
- **Изменить:** `client/src/features/transaction-form/ui/TransactionItemsEditor.tsx`

#### Что сейчас в коде
- `client/src/pages/categories/categories-page.tsx`: рендерит кнопку «Копировать на другой счёт» и `SimpleGrid` из двух колонок («Расходы» и «Доходы»), в каждой — `CategotyAdd` и `CategoryList`.
- `client/src/features/category/list.tsx`: компонент `CategoryList` хранит `expandedIds` (пустой `Set` по умолчанию), строит плоский упорядоченный массив `categories: Array<{ category: ICategory; depth: number }>` и фильтрует `visible` по `expandedIds`. У `ICategory` (из `@/entities/transaction-category/model/types.ts`) есть поля `id`, `label`, `keywords?: string | null`, `parentId?: number | null`, `isDefault?: boolean`.
- `client/src/features/transaction-form/ui/TransactionForm.tsx`: передаёт `categoryOptions` (содержат `value`, `label`, `keywords`, `isDefault`, `parentId`, `sort`) в `buildCategoryTree` и рендерит `<TreeSelect data={categoryTree} searchable ... />`.
- `client/src/features/transaction-form/ui/TransactionItemsEditor.tsx`: в каждой строке рендерит `<TreeSelect size="xs" data={categoryTree} searchable clearable ... />`.

#### Что сделать по шагам
1. **Создать общую чистую функцию фильтрации `client/src/shared/lib/category-tree-filter.ts`:**
   - Описать интерфейс узла:
     ```ts
     export interface FilterableCategoryNode {
       id: string;
       label: string;
       keywords?: string | null;
       parentId?: string | null;
     }

     export interface CategoryTreeFilterResult {
       isSearching: boolean;
       matchedIds: Set<string>;
       includedIds: Set<string>;
       autoExpandedIds: Set<string>;
     }
     ```
   - Реализовать `export function filterCategoryTreeNodes(nodes: readonly FilterableCategoryNode[], query: string): CategoryTreeFilterResult`:
     - `const q = query.trim().toLowerCase();`.
     - Если `!q`, вернуть `{ isSearching: false, matchedIds: new Set(), includedIds: new Set(), autoExpandedIds: new Set() }`.
     - Построить `byId = new Map(nodes.map((n) => [n.id, n]))`.
     - Найти `matchedIds`: все узлы, у которых `n.label.toLowerCase().includes(q)` ИЛИ `(n.keywords ?? '').toLowerCase().includes(q)`.
     - Для каждого `id` из `matchedIds`:
       - Добавить `id` в `includedIds`.
       - Пройти вверх по цепочке `parentId` (с защитой `seen = new Set<string>()` от циклов): пока существует родитель `byId.get(parentId)`, добавлять `parentId` в `includedIds` И в `autoExpandedIds`.
     - Вернуть `{ isSearching: true, matchedIds, includedIds, autoExpandedIds }`.

2. **Добавить поиск на странице статей (`client/src/pages/categories/categories-page.tsx` и `client/src/features/category/list.tsx`):**
   - В `CategoriesPage`:
     - Добавить состояние `const [search, setSearch] = useState('');`.
     - Над `SimpleGrid` в одной строке с кнопкой «Копировать на другой счёт» (`<Group justify="space-between" align="center" wrap="wrap" gap="sm">`) разместить поле поиска:
       ```tsx
       <TextInput
         placeholder="Поиск статьи по названию или ключевым словам"
         value={search}
         onChange={(event) => setSearch(event.currentTarget.value)}
         leftSection={<TbSearch size={16} />}
         rightSection={
           search ? (
             <CloseButton
               size="sm"
               aria-label="Очистить поиск"
               onClick={() => setSearch('')}
             />
           ) : null
         }
         w={{ base: '100%', sm: 360 }}
       />
       ```
     - Передать `search={search}` в оба `<CategoryList account_id={accountId} type="expense" search={search} />` и `<CategoryList account_id={accountId} type="income" search={search} />`.
   - В `CategoryList` (`client/src/features/category/list.tsx`):
     - Добавить опциональный проп `search?: string`.
     - Вычислить через `useMemo`:
       ```ts
       const filterResult = useMemo(
         () =>
           filterCategoryTreeNodes(
             categories.map(({ category }) => ({
               id: String(category.id),
               label: category.label,
               keywords: category.keywords,
               parentId: category.parentId ? String(category.parentId) : null,
             })),
             search ?? '',
           ),
         [categories, search],
       );
       ```
     - При расчёте `visible`:
       - Если `filterResult.isSearching`: оставить только строки, где `filterResult.includedIds.has(String(category.id))`, и считать узел раскрытым, если `filterResult.autoExpandedIds.has(String(category.id))`.
       - Если `!filterResult.isSearching`: работать ровно как раньше через `expandedIds` (при очистке поиска дерево автоматически вернётся в исходное свёрнутое состояние!).
     - Во время активного поиска (`filterResult.isSearching`) отключать перетаскивание: `canDrag={canReorderCategory(category) && !filterResult.isSearching}`.
     - Если `filterResult.isSearching && visible.length === 0`, отрендерить `<Text size="sm" c="dimmed">Ничего не найдено</Text>`.

3. **Создать `client/src/features/transaction-form/ui/CategoryTreePicker.tsx`:**
   - Пропсы:
     ```ts
     interface CategoryTreePickerProps {
       label?: string;
       data: ArticleOption[];
       value: string | null;
       onChange: (value: string | null) => void;
       placeholder?: string;
       disabled?: boolean;
       required?: boolean;
       clearable?: boolean;
       size?: MantineSize;
       error?: React.ReactNode;
     }
     ```
   - Внутри:
     - Использовать `Popover` (`opened`, `onChange`, `width="target"`, `withinPortal`, `shadow="md"`).
     - В `Popover.Target`: `InputBase` (`component="button"`, `type="button"`, `pointer`, `label={label}`, `required={required}`, `disabled={disabled}`, `size={size}`, `error={error}`), отображающий название выбранной статьи (или `<Input.Placeholder>{placeholder}</Input.Placeholder>`). Справа — `CloseButton` (если `clearable && value && !disabled`, с `stopPropagation`) и `TbChevronDown`.
     - В `Popover.Dropdown` (`p="xs"`):
       - Поле поиска `TextInput` (`size="xs"`, `placeholder="Поиск статьи..."`, `leftSection={<TbSearch size={14} />}`, `rightSection` с `CloseButton` «Очистить поиск» при непустом `search`, `autoFocus`).
       - Под полем поиска `<ScrollArea.Autosize mah={280} mt="xs">`:
         - Построить упорядоченное дерево из `data` (сортировка: `isDefault` первым, далее по алфавиту `localeCompare(..., 'ru')`).
         - Применить `filterCategoryTreeNodes` по `search`.
         - Состояние `expandedIds` (пустой `Set` по умолчанию). При `isSearching` раскрывать ветки из `autoExpandedIds`; при очистке `search` возвращать к свёрнутому состоянию (`expandedIds`).
         - Если `visible.length === 0` — вывести `<Text size="xs" c="dimmed" py="xs" ta="center">Ничего не найдено</Text>`.
         - Каждая строка: отступ `depth * 14`, кнопка сворачивания/разворачивания (`TbChevronDown` / `TbChevronRight`, с `stopPropagation`) если есть видимые дети, название статьи (можно с `<Highlight highlight={search.trim()} size="sm">{node.label}</Highlight>`), подсветка выбранного узла (`value === node.value`).
         - Клик по строке вызывает `onChange(node.value)`, закрывает `Popover` и сбрасывает `search` в `''`.

4. **Подключить `CategoryTreePicker` в форме операции:**
   - В `client/src/features/transaction-form/ui/TransactionForm.tsx`:
     - Заменить `<TreeSelect label="Статья" ... />` на `<CategoryTreePicker label="Статья" data={categoryOptions} value={form.values.categoryId} onChange={(val) => form.setFieldValue('categoryId', val)} required disabled={accountId <= 0} placeholder={accountId <= 0 ? 'Сначала выберите счёт' : 'Без категории'} error={categoryIdProps.error} />`.
   - В `client/src/features/transaction-form/ui/TransactionItemsEditor.tsx`:
     - Заменить `<TreeSelect size="xs" ... />` в `TransactionItemRow` на `<CategoryTreePicker size="xs" data={categories} value={item.categoryId ? String(item.categoryId) : null} onChange={(val) => onUpdate({ categoryId: val ? Number(val) : undefined })} placeholder="Статья" clearable disabled={disabled} />`.

#### Чего НЕ делать
- Не искать только по `label` — поиск обязан учитывать и `keywords`.
- Не показывать плоский список без родителей при поиске — обязательно показывать путь родителей до корня и автоматически раскрывать эти ветки.
- Не оставлять ветки раскрытыми после нажатия кнопки очистки (`×`) — при очистке дерево должно возвращаться в свёрнутое состояние.
- Не разрешать drag-and-drop в `CategoryList` при непустом поиске.

#### Чек-лист проверки
- [ ] Страница статей: ввод текста в одно поле сверху одновременно фильтрует оба дерева («Расходы» и «Доходы»).
- [ ] Страница статей: совпавшая статья 3–4 уровня видна вместе со всеми родителями до корня, ветки раскрыты автоматически.
- [ ] Страница статей: поиск находит статью как по названию, так и по ключевому слову (`keywords`), без учёта регистра.
- [ ] Страница статей: при вводе несуществующей строки в пустом дереве выводится «Ничего не найдено».
- [ ] Страница статей: клик по `×` очищает поле и сворачивает дерево обратно.
- [ ] Форма операции и строки «Состава покупки»: открытие выбора статьи показывает свёрнутое дерево с полем поиска сверху; ввод раскрывает совпавшие ветки; клик выбирает статью; `×` очищает поиск; недавние статьи над полем «Статья» продолжают работать.

---

### Задание 4. Быстрый ввод расхода за 1 клик (разделённая кнопка «+ Расход ▾» и форма операции)

#### Цель и лимит кликов
- **Было:** в шапке десктопа кнопка «Добавить» всегда открывает меню (2 клика до формы расхода). При открытии формы `NumberInput` «Сумма» имеет `data-autofocus`, который вне модального окна не ставит фокус в поле. Кнопка сканирования чека спрятана внизу формы в свёрнутом блоке `Чек ▸`.
- **Должно стать:** на десктопе левая часть разделённой кнопки «+ Расход» открывает форму расхода за **1 клик** с фокусом сразу в поле «Сумма»; правая стрелка `▾` открывает меню («Доход», «Перевод», «Сканировать чек»). Внутри формы новой операции переключатель `Расход | Доход | Перевод` и кнопка «Сканировать чек» доступны сразу.

#### Файлы для изменения
- **Изменить:** `client/src/features/menu/sidebar.tsx`
- **Изменить:** `client/src/pages/transactions/transactions-pages.tsx`
- **Изменить:** `client/src/features/transaction-form/ui/TransactionForm.tsx`
- **Изменить:** `client/src/features/transfer-form/ui/TransferForm.tsx`

#### Что сейчас в коде
- `client/src/features/menu/sidebar.tsx`: `AddMenu` — это одиночный `<Menu><Menu.Target><Button leftSection={<TbPlus />}>Добавить</Button></Menu.Target>...`.
- `client/src/pages/transactions/transactions-pages.tsx`: в `TransactionCreatePage` уже есть `<SegmentedControl value={kind} onChange={switchKind} data={[Расход, Доход, Перевод]} />`. В `TransactionEditPage` и `TransferEditPage` переключателя нет (это правильно).
- `client/src/features/transaction-form/ui/TransactionForm.tsx`:
  - `const [qrOpened, setQrOpened] = useState(searchParams.get('scan') === '1');`
  - `NumberInput` «Сумма» (строка 610) имеет `data-autofocus`, но не `ref` + `.focus()`.
  - Кнопка сканирования чека находится внизу в `receiptFields`.
- `client/src/features/transfer-form/ui/TransferForm.tsx`:
  - `NumberInput` «Сумма» (строка 469) также имеет только `data-autofocus`.

#### Что сделать по шагам
1. **Переделать `AddMenu` в `client/src/features/menu/sidebar.tsx` на разделённую кнопку (`Button.Group`):**
   - Импортировать `TbChevronDown` из `react-icons/tb`.
   - Вернуть:
     ```tsx
     export function AddMenu() {
       return (
         <Button.Group>
           <Button
             component={Link}
             to={transactionNewUrl('expense')}
             size="sm"
             leftSection={<TbPlus size={16} />}
           >
             Расход
           </Button>
           <Menu position="bottom-end" shadow="sm">
             <Menu.Target>
               <Button
                 size="sm"
                 px={8}
                 aria-label="Другие типы операций"
                 style={{ borderLeft: '1px solid rgba(255, 255, 255, 0.25)' }}
               >
                 <TbChevronDown size={16} />
               </Button>
             </Menu.Target>
             <Menu.Dropdown>
               <Menu.Item
                 component={Link}
                 to={transactionNewUrl('income')}
                 leftSection={<TbArrowBigUpLines size={16} />}
               >
                 Доход
               </Menu.Item>
               <Menu.Item
                 component={Link}
                 to={transferNewUrl()}
                 leftSection={<TbArrowsExchange size={16} />}
               >
                 Перевод
               </Menu.Item>
               <Menu.Item
                 component={Link}
                 to={`${transactionNewUrl('expense')}&scan=1`}
                 leftSection={<TbReceipt size={16} />}
               >
                 Сканировать чек
               </Menu.Item>
             </Menu.Dropdown>
           </Menu>
         </Button.Group>
       );
     }
     ```

2. **Проверить переключатель типа в `TransactionCreatePage` (`client/src/pages/transactions/transactions-pages.tsx`):**
   - Добавить `fullWidth` к `<SegmentedControl value={kind} onChange={switchKind} fullWidth ... />`, чтобы на телефоне сегменты `Расход | Доход | Перевод` удобно нажимались большим пальцем.
   - При переключении `switchKind` убирать параметр `scan` (`params.delete('scan')`), чтобы при переходе с «Расхода» на «Доход» или «Перевод» не оставался лишний query-параметр.

3. **Сделать реальный автофокус на поле «Сумма» в `TransactionForm.tsx` и `TransferForm.tsx`:**
   - В `TransactionForm.tsx`:
     - Добавить `const amountInputRef = useRef<HTMLInputElement>(null);` и передать `ref={amountInputRef}` в `<NumberInput label="Сумма" ... />`.
     - Добавить эффект:
       ```ts
       useEffect(() => {
         if (id || searchParams.get('scan') === '1') {
           return;
         }
         const timer = window.setTimeout(() => {
           amountInputRef.current?.focus();
           amountInputRef.current?.select();
         }, 0);
         return () => window.clearTimeout(timer);
       }, [id, type, searchParams]);
       ```
   - В `TransferForm.tsx`:
     - Добавить `const amountInputRef = useRef<HTMLInputElement>(null);`, передать `ref={amountInputRef}` в `<NumberInput label="Сумма" ... />` и аналогичный `useEffect` при `!id`.

4. **Вынести кнопку «Сканировать чек» на видное место в `TransactionForm.tsx`:**
   - Когда `isExpense` истинно, прямо под полем «Сумма» (или в строке заголовка над ним, без необходимости раскрывать блок `Чек ▸`) добавить заметную кнопку:
     ```tsx
     {isExpense ? (
       <Button
         type="button"
         variant="light"
         size="sm"
         leftSection={<TbQrcode size={16} />}
         onClick={() => setQrOpened(true)}
         w={{ base: '100%', sm: 'fit-content' }}
       >
         Сканировать чек
       </Button>
     ) : null}
     ```
   - Импортировать `TbQrcode` из `react-icons/tb`.
   - Существующий сворачиваемый блок `receiptFields` внизу сохранить (в нём остаются «Получить позиции из ФНС», «Показать ответ ФНС» и «Реквизиты чека»).

#### Чего НЕ делать
- Не добавлять переключатель `Расход | Доход | Перевод` на страницы редактирования (`TransactionEditPage`, `TransferEditPage`).
- Не ставить фокус в «Сумму», если страница открыта с `?scan=1` (иначе фокус помешает модальному окну `QrScannerModal`).
- Не дублировать пункт «Расход» внутри выпадающего меню стрелки `▾` (он уже является основной левой кнопкой).

#### Чек-лист проверки
- [ ] Десктоп: клик по «+ Расход» сразу открывает `/operation/new?type=expense` за 1 клик, курсор уже стоит в поле «Сумма» — можно сразу вводить цифры с клавиатуры.
- [ ] Десктоп: клик по стрелке `▾` открывает меню с пунктами «Доход», «Перевод», «Сканировать чек».
- [ ] При открытии `/operation/new?type=expense&scan=1` сразу открывается `QrScannerModal`, фокус в «Сумму» не перехватывается.
- [ ] В форме создания нового расхода кнопка «Сканировать чек» видна сразу на первом экране без раскрытия блока «Чек ▸».
- [ ] Переключатель `Расход | Доход | Перевод` есть при создании и отсутствует при редактировании (`/operation/:id/edit`, `/transfer/:id/edit`).

---

### Задание 5. Кликабельные «Последние операции» на Обзоре

#### Цель и лимит кликов
- **Было:** в `MainPage` блок «Последние операции» выводит некликабельный текст; кроме того, если комментарий пустой, а магазин заполнен, название магазина дублируется (`Пятёрочка · Пятёрочка`). Чтобы поправить свежую операцию, приходилось идти в Журнал (3+ клика).
- **Должно стать:** клик по любой строке в «Последних операциях» сразу открывает её редактирование (**1 клик**): `/operation/:id/edit` для обычных операций и `/transfer/:transferId/edit` для переводов.

#### Файлы для изменения
- **Создать:** `client/src/pages/main-page.module.css`
- **Изменить:** `client/src/pages/main-page.tsx`

#### Что сейчас в коде
Проверено по серверному `server/src/IncCom/Controller/OverviewController.php`:
- `GET /api/overview` возвращает объект:
  - `balances`: `Array<{ currency: string; total: string }>`
  - `accounts`: `Array<{ id: number; label: string; currency: string; balance: string; color: string | null }>`
  - `budget`: `Array<{ accountId: number; lines: Array<{ categoryId: number; label: string; planned: string; fact: string; over: boolean }> }>`
  - `operations`: до 7 последних записей `Transaction`, каждая содержит:
    `id`, `accountId`, `type` (`'expense'` | `'income'`), `amount`, `date` (ISO ATOM string), `comment`, `sellerName`, `transferId` (`number | null`).
- В `client/src/pages/main-page.tsx` интерфейс `OverviewResponse` сейчас не описывает `accounts`, `date` и `transferId`, а строки рендерятся как обычные `<Group>`.

#### Что сделать по шагам
1. **Создать `client/src/pages/main-page.module.css`:**
   - Класс `.operationRow`:
     - `display: flex; align-items: center; justify-content: space-between; gap: var(--mantine-spacing-sm);`
     - `min-height: 44px; padding: 8px 10px; border-radius: var(--mantine-radius-sm);`
     - `text-decoration: none; color: inherit; transition: background-color 120ms ease;`
   - Селектор `.operationRow:hover, .operationRow:focus-visible`:
     - `background-color: light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6));`

2. **Обновить `client/src/pages/main-page.tsx`:**
   - Дополнить интерфейс `OverviewResponse`:
     ```ts
     interface OverviewAccount {
       id: number;
       label: string;
       currency: string;
       balance: string;
       color: string | null;
     }

     interface OverviewOperation {
       id: number;
       accountId: number;
       type: string;
       amount: string;
       date: string | null;
       comment: string | null;
       sellerName: string | null;
       transferId: number | null;
     }
     ```
     и добавить `accounts?: OverviewAccount[];` в `OverviewResponse`.
   - Собрать справочник счетов: `const accountById = useMemo(() => new Map((data?.accounts ?? []).map((a) => [a.id, a])), [data?.accounts]);`.
   - Написать хелперы форматирования строки:
     - Ссылка: `const editTo = operation.transferId ? `/transfer/${operation.transferId}/edit` : `/operation/${operation.id}/edit`;`.
     - Заголовок (1-я строка): `const comment = operation.comment?.trim() || ''; const seller = operation.sellerName?.trim() || ''; const title = comment || seller || (operation.transferId ? 'Перевод' : 'Операция');`.
     - Подзаголовок (2-я строка, `size="xs" c="dimmed"`): массив непустых частей через `' · '`:
       1. Дата `operation.date ? dayjs(operation.date).format('DD.MM.YYYY') : null`.
       2. Название счёта `accountById.get(operation.accountId)?.label ?? null`.
       3. Магазин `comment && seller && comment !== seller ? seller : null` (чтобы не дублировать `sellerName`, если он уже показан в заголовке!).
     - Валюта суммы: `const currency = accountById.get(operation.accountId)?.currency;`.
   - Рендерить каждую операцию как `<Link key={operation.id} to={editTo} className={classes['operationRow']}>`:
     - Слева `<Stack gap={2} style={{ minWidth: 0, flex: 1 }}>` с `<Text size="sm" fw={500} lineClamp={1}>{title}</Text>` и `<Text size="xs" c="dimmed" lineClamp={1}>{subtitle}</Text>`.
     - Справа `<Badge color={operation.type === 'expense' ? 'red' : 'green'} variant="light" style={{ flexShrink: 0 }}>{operation.type === 'expense' ? '−' : '+'}{formatBalance(operation.amount)}{currency ? ` ${currency}` : ''}</Badge>`.
   - Если `!overview.isLoading && (data?.operations ?? []).length === 0`, показать `<Text size="sm" c="dimmed">Операций пока нет</Text>`.

#### Чего НЕ делать
- Не вести переводы (`operation.transferId != null`) на `/operation/${operation.id}/edit` — переводы редактируются строго на `/transfer/${operation.transferId}/edit`.
- Не дублировать название магазина, если комментарий пуст.
- Не делать высоту строки меньше 44 px на телефоне.

#### Чек-лист проверки
- [ ] На Обзоре клик по обычной операции (расход/доход) за 1 клик открывает `/operation/<id>/edit`.
- [ ] На Обзоре клик по операции перевода за 1 клик открывает `/transfer/<transferId>/edit`.
- [ ] При наведении мышкой строка подсвечивается; при длинном комментарии текст обрезается в 1 строку (`lineClamp={1}`) и не налезает на сумму.
- [ ] В строке аккуратно показаны заголовок, дата, счёт и (если отличается) магазин; дублирования «Пятёрочка · Пятёрочка» нет.
- [ ] На 375 px высота каждой строки ≥ 44 px, нажимается легко.

---

### Задание 6. Быстрые периоды и заметный поиск в Журнале

#### Цель и лимит кликов
- **Было:** поле поиска спрятано в самом низу длинного столбика фильтров и не имеет кнопки очистки; `SegmentedControl` периода содержит 6 пунктов и на 375 px ломает ширину; пресета «Сегодня» нет; на телефоне фильтры занимают весь первый экран до списка операций.
- **Должно стать:** поиск и выбор счёта — на самом верху; сразу под ними 4 понятные кнопки периода («Сегодня», «Этот месяц», «Прошлый месяц», «Всё время» + «Свой период»); второстепенные фильтры на телефоне компактно сворачиваются под кнопку «Фильтры». Найти любую операцию — **2 клика**.

#### Файлы для изменения
- **Изменить:** `client/src/pages/transactions/transactions-pages.tsx`

#### Что сейчас в коде
В `TransactionsListPage` (`client/src/pages/transactions/transactions-pages.tsx`):
- URL-параметры: `account` (и legacy `accountId`), `kind` (и legacy `type`), `q` (поиск — совпадает с серверным `TransactionsController::journalFilters()`), `author`, `category`, `from`, `to`, `preset`.
- `applyPreset` обрабатывает значения `'all'`, `'month'`, `'prev'`, `'3m'`, `'year'`, `'custom'`.
- Все фильтры лежат вертикально в `<Stack gap="sm">`: `accountSelect`, `SegmentedControl` типа, `SegmentedControl` периода, `DatePickerInput`, `Select` статьи, `TextInput` поиска, `SegmentedControl` автора, `Button` экспорта CSV.

#### Что сделать по шагам
1. **Определить активный пресет периода в `TransactionsListPage`:**
   - Добавить поддержку `preset === 'today'`:
     - `today`: `from = now.format('YYYY-MM-DD')`, `to = now.format('YYYY-MM-DD')`.
     - `month`: `from = now.startOf('month').format('YYYY-MM-DD')`, `to = now.endOf('month').format('YYYY-MM-DD')`.
     - `prev`: `previous = now.subtract(1, 'month')`, `from = previous.startOf('month').format('YYYY-MM-DD')`, `to = previous.endOf('month').format('YYYY-MM-DD')`.
     - `all`: `from = null`, `to = null`, `preset = null`.
     - `custom`: сохраняет текущие `from`/`to` и ставит `preset = 'custom'` (показывает `DatePickerInput` «С» и «По»).
   - Определять активный пресет так, чтобы он подсвечивался корректно даже при открытии прямой ссылки с `from` и `to` без `preset`:
     - если `!dateFrom && !dateTo && searchParams.get('preset') !== 'custom'` → `'all'`;
     - если `searchParams.get('preset')` задан → использовать его;
     - если `dateFrom === todayStr && dateTo === todayStr` → `'today'`;
     - если `dateFrom === monthStart && dateTo === monthEnd` → `'month'`;
     - если `dateFrom === prevStart && dateTo === prevEnd` → `'prev'`;
     - иначе → `'custom'`.

2. **Вынести верхнюю панель основных фильтров (видна сразу на первом экране на десктопе и телефоне):**
   - **Строка 1** (`<Group gap="sm" align="flex-end" wrap="wrap">`):
     - Поле поиска `TextInput` (`style={{ flex: '1 1 240px' }}`):
       - `placeholder="Поиск по комментарию, магазину или товару"`
       - `leftSection={<TbSearch size={16} />}`
       - `rightSection={queryText ? <CloseButton size="sm" aria-label="Очистить поиск" onClick={() => setJournalParams({ q: null })} /> : null}`
       - `value={queryText}`, `onChange={(e) => setJournalParams({ q: e.currentTarget.value || null })}`.
     - `accountSelect` (если `showAccountSelect`, ширина `w={{ base: '100%', sm: 260 }}`, без лишнего `label` или с компактным placeholder «Все счета»).
   - **Строка 2 — быстрые кнопки периода** (`<Group gap="xs" wrap="wrap">`):
     - 5 кнопок `Button` (`size="xs"`, `variant={activePreset === item.value ? 'filled' : 'default'}`, `onClick={() => applyPreset(item.value)}`):
       1. `Сегодня` (`today`)
       2. `Этот месяц` (`month`)
       3. `Прошлый месяц` (`prev`)
       4. `Всё время` (`all`)
       5. `Свой период` (`custom`)
   - Если `activePreset === 'custom'`, сразу под кнопками показать `<Group gap="xs" wrap="wrap">` с двумя `DatePickerInput` («С» и «По», `w={{ base: 'calc(50% - 6px)', sm: 160 }}`).

3. **Организовать второстепенные фильтры (тип, статья, автор, вид, экспорт CSV):**
   - Посчитать число активных второстепенных фильтров:
     `const extraFiltersCount = Number(Boolean(typeFilter)) + Number(Boolean(categoryFilter)) + Number(Boolean(isSharedAccount && authorFilter));`
   - Добавить состояние `const [extraOpen, setExtraOpen] = useState(false);` и хук `const isMobile = useBreakpoint('sm');`.
   - На телефоне (`isMobile`) показать компактную строку:
     - Кнопка `<Button variant="default" size="xs" leftSection={<TbFilter size={14} />} onClick={() => setExtraOpen((v) => !v)}>Фильтры{extraFiltersCount > 0 ? ` (${extraFiltersCount})` : ''}</Button>`
     - Рядом `SegmentedControl size="xs"` для `По товарам | По статьям`.
   - Внутри `<Collapse in={!isMobile || extraOpen}>` разместить:
     - `SegmentedControl` типа (`Все | Расходы | Доходы | Переводы`, `size="xs"`),
     - `Select` «Статья» (когда `(accountId ?? 0) > 0`, `w={{ base: '100%', sm: 240 }}`),
     - `SegmentedControl` автора (`Все | Я | Другие`, когда `isSharedAccount`, `size="xs"`),
     - `Button` «Экспорт CSV» (`variant="default"`, `size="xs"`),
     - На десктопе (`!isMobile`) — `SegmentedControl` `По товарам | По статьям` в этой же строке справа.

#### Чего НЕ делать
- Не переименовывать URL-параметр `q` в `search` — серверный `TransactionsController.php` и текущий клиент используют именно `q`.
- Не оставлять `SegmentedControl` из 6 пунктов на ширине 375 px — кнопки периода обязаны быть `Group wrap="wrap"` из `Button`.
- Не ломать передачу `filters` и `onResetFilters` в `TransactionTableWidget`.

#### Чек-лист проверки
- [ ] Поле поиска находится в самом верху Журнала, синхронизируется с `?q=...` в URL и имеет кнопку очистки `×`.
- [ ] Клик по «Сегодня», «Этот месяц», «Прошлый месяц» обновляет `from` и `to` в URL, подсвечивает активную кнопку и фильтрует таблицу.
- [ ] Клик по «Всё время» очищает `from` и `to` в URL и подсвечивает «Всё время».
- [ ] Клик по «Свой период» показывает поля «С» и «По».
- [ ] На 375 px нет горизонтального скролла; сверху видны поиск, счёт, кнопки периода, кнопка «Фильтры» и первые операции журнала.

---

### Задание 7. Понятные карточки счетов на Обзоре

#### Цель и лимит кликов
- **Было:** в `AccountListWidget` кликабельна только левая часть карточки (иконка + название), но не баланс и не вся строка; действия «+ Расход» и «Настройки счёта» спрятаны в меню `⋮` (2 клика).
- **Должно стать:** клик по любой области карточки счёта открывает его журнал (`/journal?account=:id`, **1 клик**); на карточке сразу видны явные кнопки «+ Расход» и «Настройки и участники» (**1 клик**), плюс звезда «По умолчанию» и меню `⋮` для остального.

#### Файлы для изменения
- **Изменить:** `client/src/widgets/account-list/AccountListWidget.tsx`

#### Что сейчас в коде
В `client/src/widgets/account-list/AccountListWidget.tsx`:
- `AccountCard` рендерит `<Group className={...} justify="space-between" wrap="nowrap" gap="sm" px="sm" py={10}>`:
  - Левый `Group` с `renderRoot={(props) => <Link {...props} to={`/journal?account=${account.id}`} />}` (иконка, название, тип, «По умолчанию»).
  - `Text` с балансом (не кликабелен).
  - `ActionIcon` звезда (`TbStar` / `TbStarFilled`).
  - `Menu` (`TbDots`) со списком: Сделать по умолчанию, Открыть журнал, Настройки счёта, Статьи, Расход, Доход, Перевод, Удалить (если `account.isMaster === true`).

#### Что сделать по шагам
1. **Импортировать `useNavigate` из `react-router-dom`, `Tooltip` из `@mantine/core` и `TbSettings` из `react-icons/tb`.**
2. **Сделать всю карточку `AccountCard` кликабельной:**
   - В `AccountCard` использовать `const navigate = useNavigate();`.
   - На корневом элементе карточки задать:
     - `role="link"`, `tabIndex={0}`, `style={{ cursor: 'pointer' }}`,
     - `onClick={() => navigate(`/journal?account=${account.id}`)}`,
     - `onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate(`/journal?account=${account.id}`); } }}`.
   - Убрать внутренний `renderRoot={(props) => <Link ... />}` с левого `Group`, чтобы не было вложенных ссылок.
3. **Разместить адаптивный макет карточки (без наезжания на 375–480 px):**
   - Корневой `Group`: `justify="space-between" wrap="wrap" gap="xs" px="sm" py={10}`.
   - **Левый блок (информация + баланс)** — `<Group gap="sm" wrap="nowrap" justify="space-between" style={{ flex: '1 1 220px', minWidth: 0 }}>`:
     - Внутри слева: `ThemeIcon` + `Stack gap={2} style={{ minWidth: 0 }}` (название с `lineClamp={1}`, тип, бейдж/текст «По умолчанию» если `isDefault`).
     - Внутри справа: баланс `<Text fw={600} size="sm" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>{formatBalance(account.balance)}{account.currency ? ` ${account.currency}` : ''}</Text>`.
   - **Правый блок (кнопки действий)** — `<Group gap={4} wrap="nowrap" ml="auto" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>`:
     1. **«+ Расход»:**
        ```tsx
        <Tooltip label="Новый расход">
          <ActionIcon
            component={Link}
            to={transactionNewUrl('expense', account.id)}
            variant="light"
            color="blue"
            size="md"
            aria-label={`Новый расход по счёту «${account.label}»`}
            onClick={(event) => event.stopPropagation()}
          >
            <TbPlus size={16} />
          </ActionIcon>
        </Tooltip>
        ```
     2. **«Настройки и участники»:**
        ```tsx
        <Tooltip label="Настройки и участники">
          <ActionIcon
            component={Link}
            to={`/accounts/${account.id}`}
            variant="subtle"
            color="gray"
            size="md"
            aria-label={`Настройки и участники счёта «${account.label}»`}
            onClick={(event) => event.stopPropagation()}
          >
            <TbSettings size={16} />
          </ActionIcon>
        </Tooltip>
        ```
     3. **«По умолчанию» (звезда):** существующий `ActionIcon` с `TbStarFilled` / `TbStar` (с `event.stopPropagation()`).
     4. **Меню `⋮` (`TbDots`):** оставить в `Menu.Dropdown` только дополнительные действия:
        - `Доход` → `transactionNewUrl('income', account.id)`
        - `Перевод` → `transferNewUrl(account.id)`
        - `Статьи` → `/dictionaries/categories/${account.id}`
        - `Удалить` (`c="red"`) — **строго при `account.isMaster === true`**.

#### Чего НЕ делать
- Не забывать `event.stopPropagation()` на всех кнопках и пунктах меню, иначе клик по «+ Расход» или «Настройки» дополнительно сработает как клик по карточке и уведёт в Журнал.
- Не показывать «Удалить» участнику без прав мастера (`account.isMaster !== true`).
- Не ставить `wrap="nowrap"` на корневой `Group` карточки — на 375 px при длинном названии счёта и сумме кнопки уедут за экран.

#### Чек-лист проверки
- [ ] Клик по названию, иконке, типу или балансу карточки открывает `/journal?account=<id>`.
- [ ] Клик по иконке `+` на карточке открывает `/operation/new?type=expense&account=<id>` (без перехода в журнал).
- [ ] Клик по иконке шестерёнки открывает `/accounts/<id>` (настройки и участники).
- [ ] Клик по звезде переключает счёт по умолчанию без перехода со страницы Обзора.
- [ ] В меню `⋮` доступны «Доход», «Перевод», «Статьи» и (только для мастера) «Удалить».
- [ ] На ширине 375 px и 480 px название, баланс и 4 кнопки не наезжают друг на друга и не дают горизонтальной прокрутки.

---

## 4. Рекомендуемый порядок выполнения

Выполнять задачи в 4 этапа, проверяя сборку после каждого этапа командой из каталога `client/`:
`npm run build && npm run lint:ts`

1. **Этап 1 — Навигация и быстрый ввод (Задания 1 и 4):**
   - Реализовать `MobileBottomNav` и обновить `MainLayout` (Задание 1).
   - Переделать `AddMenu` на разделённую кнопку, добавить автофокус на «Сумму» и заметную кнопку «Сканировать чек» (Задание 4).
   - Проверить `npm run build`.

2. **Этап 2 — Обзор (Задания 5 и 7):**
   - Сделать кликабельными «Последние операции» в `MainPage` (Задание 5).
   - Обновить карточки счетов в `AccountListWidget` (Задание 7).
   - Проверить `npm run build`.

3. **Этап 3 — Справочники и поиск по дереву статей (Задания 2 и 3):**
   - Создать `DictionariesPage` с вкладками «Статьи | Товары» и выбором счёта по умолчанию (Задание 2).
   - Создать `filterCategoryTreeNodes` и `CategoryTreePicker`, подключить поиск в `CategoriesPage`/`CategoryList`, `TransactionForm` и `TransactionItemsEditor` (Задание 3).
   - Проверить `npm run build`.

4. **Этап 4 — Журнал и финальная проверка (Задание 6):**
   - Обновить панель фильтров, быстрых периодов и поиска в `TransactionsListPage` (Задание 6).
   - Запустить `npm run build && npm run lint:ts && npm run test:vite`.

---

## 5. Общий приёмочный чек-лист

Перед сдачей задачи проверить всё приложение целиком на десктопе (`1280×800`) и на мобильном (`375×812` и `480×854`):

- [ ] **Сборка и типы:** `npm run build` и `npm run lint:ts` в `client/` завершаются без ошибок.
- [ ] **Правило трёх кликов:** ни один из 12 сценариев из раздела 2 не требует более 3 кликов (ни на десктопе, ни на телефоне).
- [ ] **Мобильная вёрстка (375 px и 480 px):** ни на одном экране (Обзор, Журнал, Новая операция, Перевод, Справочники/Статьи, Справочники/Товары, Бюджет, Отчёты, Настройки) нет горизонтального скролла и перекрытия контента нижней панелью.
- [ ] **Обратная совместимость маршрутов:** работают все URL: `/`, `/journal`, `/budget`, `/reports`, `/dictionaries`, `/dictionaries/categories`, `/dictionaries/categories/:id`, `/dictionaries/items`, `/accounts/:id`, `/accounts/:id/categories`, `/operation/new`, `/operation/:id/edit`, `/transfer/:id/edit`, `/settings`.
- [ ] **Поиск по ~900 статьям:** мгновенно фильтрует по названию и ключевым словам, раскрывает ветки, возвращает свёрнутое состояние при очистке, работает и на странице статей, и в форме расхода/дохода, и в строках «Состава покупки».
- [ ] **Переводы и права:** переводы в «Последних операциях» открывают `/transfer/:transferId/edit`; «Удалить» на карточке счёта видно только при `isMaster === true`.
- [ ] **Чистота границ:** серверные файлы в `server/` не менялись; запрещённые функции (банки, курсы валют, долги, категории товаров, «Повторить» операцию, статус ФНС на Обзоре) не добавлены.
