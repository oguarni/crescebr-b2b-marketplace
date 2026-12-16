# Frontend - CresceBR

## Language Configuration

**Always use English** for:

- Code comments and documentation
- Commit messages
- Variable and function names
- All generated content

---

## Tech Stack

- React 19 + TypeScript 5
- Vite 7 (build and dev server)
- Material-UI (MUI) 7 + Emotion
- React Router DOM 7
- Axios 1
- Vitest 4 + React Testing Library

Major versions only; `frontend/package.json` has the exact ranges.

## Target Folder Structure (After Refactoring)

```
src/
├── pages/          # Application pages (one per route)
├── components/     # Reusable UI components
├── contexts/       # Context API (AuthContext, CartContext)
├── hooks/          # Custom hooks (extracted logic)
├── services/       # HTTP calls (api.ts)
├── utils/          # Helper functions
├── types/          # Frontend-specific types
├── App.tsx         # Routes and main layout
├── theme.ts        # Custom MUI theme
└── main.tsx        # Entry point
```

---

## Code Patterns (Target State)

### Components

- Use arrow functions with TypeScript: `const Component: React.FC<Props> = () => {}`
- Type props with interface: `interface ComponentProps { ... }`
- One component per file, filename matches component name
- Page components in `pages/`, UI components in `components/`

### Custom Hooks (Extract Business Logic)

```typescript
// CORRECT: Extract logic into custom hooks
const useQuotationCalculation = (items: CartItem[]) => {
  const [calculation, setCalculation] = useState<QuoteCalculation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = useCallback(
    async (options?: CalculationOptions) => {
      setLoading(true);
      try {
        const result = await quotationsService.calculateQuote(items, options);
        setCalculation(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Calculation failed');
      } finally {
        setLoading(false);
      }
    },
    [items]
  );

  return { calculation, loading, error, calculate };
};

// WRONG: Business logic mixed in component
const QuotationPage = () => {
  const [loading, setLoading] = useState(false);
  // 50+ lines of calculation logic here - WRONG
};
```

### State and Context

- Global state via Context API (not Redux)
- Custom hooks for reusable logic
- useState for local state, useContext for global

### Styling

- MUI sx prop for inline styles
- theme.ts for consistent colors and typography
- Avoid plain CSS, prefer MUI styled-components

### HTTP Services

- All API calls through `services/api.ts`
- Use axios with configured interceptors
- Handle errors with try/catch and toast notifications

---

## Refactoring History

No phase below is in progress. The step-by-step task history is in `docs/refactoring/frontend-tasks.md`; open it only when revisiting one of these phases.

| Phase | Status |
| --- | --- |
| 1. Extract Custom Hooks from Pages | ✅ DONE |
| 2. Refactor Page Components to Use Hooks | ✅ DONE — with intentional caveat |
| 3. Create Reusable UI Components | ✅ DONE |
| 4. Improve Type Safety | ✅ DONE |
| 5. Error Handling Improvements | ✅ DONE |

Decisions still in force:

- **Note (2026-04-03)**: `SupplierProductsPage` migrated to `useProducts` hook. `HomePage` intentionally kept with inline data fetching — it requires `pagination.totalPages` and a complex filters object (search, category, page, price range, MOQ, lead time, availability, specs) that `useProducts` does not expose. Migrating it would require extending the hook API, which is YAGNI at this scale. Leave `HomePage` inline fetching as-is.

---

## Validation Checklist

After completing each phase, verify:

- [ ] `npm run test` passes
- [ ] `npm run lint` passes
- [ ] `npm run build` succeeds
- [ ] Manual test: Login as customer
- [ ] Manual test: Browse products and add to cart
- [ ] Manual test: Create quotation
- [ ] Manual test: View quotation details

---

## What NOT to Change

These patterns are working well - do not refactor:

1. **AuthContext** - Well-structured with reducer pattern
2. **CartContext** - Clean implementation
3. **QuotationRequestContext** - Appropriate for its use case
4. **Services layer** - Good API abstraction
5. **ProtectedRoute component** - Clean access control

---

## System Roles

- `admin`: Full access, company verification, dashboard
- `supplier`: Product management, quotation responses
- `buyer/customer`: Browse products, request quotations, place orders

---

## Commands

```bash
npm run dev          # Development server (port 5173)
npm run build        # Production build
npm run preview      # Preview build
npm run test         # Run tests
npm run lint         # Lint code
npm run typecheck    # Type-check application, tests, shared types, and Vite config
```

## Environment Variables

- VITE_DEMO_MODE: Browser demo API flag; defaults to `true` for builds in `vite.config.ts`

`services/api.ts` uses the relative `/api/v1` path. Vite proxies requests to port 3001 in
development; it does not read `VITE_API_URL`.

---

## Test Suite (2026-08-30)

**Framework**: Vitest + React Testing Library

**56 test files, 942 tests, all passing** (`cd frontend && npm test`, ~6 min with coverage).

Regenerate rather than copy: this count moves with every merge.

### Previously Failing, Now Green

The suites this file used to list as failing — `RegisterPage`, `SupplierProductsPage`,
`QuoteComparisonPage`, `CheckoutPage`, `SupplierDashboardPage`, `HomePage` — all pass. The 2026-04-04
entry recorded 703 tests with 4 failures and, in the same block, a target of "fix 12 failing tests";
neither figure survived contact with the current suite.

### Coverage Status

**Historical Vitest 3 snapshot (2026-08-30)**: 97.44% statements/lines | 90.10% branches |
87.82% functions. Vitest 4 uses AST-aware remapping and reports different percentages for the
same tests; `vite.config.ts` documents the rebaseline and current thresholds. Use a fresh
`npm test` summary for current percentages.

The registration state hook and its pure validation/formatting helpers have dedicated tests and
100% statement/line coverage. Pages, services, hooks, components and contexts are covered; quote
coverage only from `coverage/coverage-summary.json`, regenerated by `npm test`.

### Priority Test Targets

1. Add dedicated tests for `useCompanyVerificationQueue`, `useSupplierProductCatalog`, and
   `useSupplierQuotations`; they currently rely mostly on page-level coverage.
2. Prefer direct hook/utility tests for state and boundary behavior; reserve page tests for user
   interactions and integration between layers.
