# Backend - CresceBR

## Language Configuration

**Always use English** for:

- Code comments and documentation
- Commit messages
- Variable and function names
- All generated content

---

## Tech Stack

- Node.js 20+ with Express 5
- TypeScript 5
- PostgreSQL 15 + Sequelize ORM 6
- JWT (jsonwebtoken 9)
- Jest 30 + Supertest

Major versions only; `backend/package.json` has the exact ranges.

## Target Folder Structure (After Refactoring)

```
src/
├── controllers/    # HTTP handling ONLY (thin controllers)
├── services/       # ALL business logic
├── repositories/   # NEW: Data access layer
├── validators/     # NEW: Extracted validation rules
├── models/         # Sequelize models (unchanged)
├── routes/         # Route definitions
├── middleware/     # Auth, RBAC, validation, rate limiting
├── config/         # Database configuration
├── types/          # Type definitions
├── utils/          # Utility functions
├── __tests__/      # Unit tests
├── migrations/     # Database migrations
├── seeders/        # Seed data
└── server.ts       # Entry point
```

---

## Code Patterns (Target State)

### Controllers (THIN - HTTP only)

```typescript
// CORRECT: Controller delegates everything to service
export const createQuotation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const result = await quotationService.create(req.body.items, req.user!.id);
  res.status(201).json({ success: true, data: result });
});

// WRONG: Controller contains business logic
export const createQuotation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // Validation logic here - WRONG
  // Database queries here - WRONG
  // Business rules here - WRONG
});
```

### Services (ALL business logic)

```typescript
// Services contain:
// - Input validation orchestration
// - Business rule enforcement
// - Repository calls for data access
// - Error handling with meaningful messages

class QuotationService {
  async create(items: CreateQuotationItem[], userId: number): Promise<Quotation> {
    await this.validateItems(items);
    const quotation = await quotationRepository.createWithItems(items, userId);
    return quotation;
  }
}
```

### Repositories (Data access patterns)

```typescript
// Repositories contain:
// - Sequelize queries with includes
// - Reusable query patterns
// - No business logic

export const quotationRepository = {
  findByIdWithItems: (id: number) => Quotation.findByPk(id, {
    include: [{ model: QuotationItem, as: 'items', include: [{ model: Product, as: 'product' }] }]
  }),

  findAllForCompany: (companyId: number) => Quotation.findAll({
    where: { companyId },
    include: [...],
    order: [['createdAt', 'DESC']]
  }),
};
```

### Validators (Extracted validation rules)

```typescript
// validators/quotation.validators.ts
export const createQuotationValidation = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
];
```

---

## Refactoring History

No phase below is in progress. The step-by-step task history is in `docs/refactoring/backend-tasks.md`; open it only when revisiting one of these phases.

| Phase | Status |
| --- | --- |
| 1. Create Repository Layer | ✅ DONE — with intentional caveat |
| 2. Extract Validators | ✅ DONE |
| 3. Remove Redundant Authorization Checks | ✅ DONE — Verified 2026-03-27 |
| 4. Move Data Access from Controllers to Services | ✅ DONE — Verified 2026-03-27 |
| 5. Convert Static Services to Injectable Classes | ⏸ DEFERRED — YAGNI |

Decisions still in force:

- **Architecture decision (2026-04-03)**: Services use direct Sequelize model access as the standard pattern (KISS/YAGNI). `quotation.service.ts` uses repositories as an example; the other 8 services access models directly and this is intentional. Do NOT wire repositories into all services.
- **Decision (2026-04-03)**: Static/plain-object services are sufficient at this project's scale. Dependency injection adds complexity without immediate benefit. Revisit only if test isolation becomes a real problem.

---

## Validation Checklist

After completing each phase, verify:

- [ ] `npm run test` passes
- [ ] `npm run lint` passes
- [ ] `npm run build` succeeds
- [ ] Manual test: Create quotation as customer
- [ ] Manual test: View quotations as admin
- [ ] Manual test: Update quotation status as admin

---

## What NOT to Change

These patterns are working well - do not refactor:

1. **Express middleware chain** - Well-structured authentication and RBAC
2. **Sequelize model definitions** - Clean schema with proper associations
3. **Error handling middleware** - Centralized error handling
4. **Route organization** - Clear separation by domain

---

## Commands

```bash
npm run dev          # Development with nodemon (port 3001)
npm run build        # Compile TypeScript
npm run start        # Production
npm run test         # Run Jest tests
npm run lint         # Lint code
npm run typecheck    # Type-check without emitting files
```

## Environment Variables

- DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME: PostgreSQL connection settings (`DB_PASSWORD` is required)
- TEST_DB_NAME: Test database name (default: `crescebr_test`; test mode does not inherit `DB_NAME`)
- JWT_SECRET: Secret key for tokens
- JWT_EXPIRES_IN: Token expiration (e.g., 24h)
- NODE_ENV: development | production | test
- PORT: Server port (default: 3001)

The runtime and migration CLI read these individual DB settings, not `DATABASE_URL`.

## System Roles

- `admin`: Full access, company verification
- `supplier`: Product and quotation management
- `buyer/customer`: Request quotations and place orders

---

## Specialized Guides

- **Security & Middleware**: See `src/middleware/CLAUDE.md` for RBAC engine, auth patterns, rate limiting profiles, and security rules
- **Testing**: See `src/__tests__/CLAUDE.md` for coverage data, test patterns, and priority test targets

---

## Known Issues (Updated 2026-04-04)

### Fixed (historical)
- Build errors, test compile, Dockerfiles, module system, endpoint protection, rate limiting, header leaks, `.env.test` in git, Redis migration, express-validator v7 — all resolved
- `POST /auth/logout` missing `authenticateJWT` — fixed
- JWT fallback secret active in staging/QA — fixed (now `development`-only)
- Rating PUT/DELETE lacked role restriction — fixed
- Lint errors (`fail` in ratingsService, unused `req`, stale eslint-disable) — fixed (2026-04-04)
- DRY: `buildTokenPayload` helper extracted in `authController.ts` — fixed (2026-04-04)
- Vulnerabilities: the `sqlite3` v6 upgrade of 2026-04-04 was reverted to 5.1.7 on 2026-04-07 (`3f888a4`) because the v6 prebuilt binaries need glibc 2.38. sqlite3 is a dev-only test dependency, and the node-gyp/tar chain it installs still shows in `npm audit`.
- Docker: `USER node` in backend Dockerfile; DB/Redis ports bound to `127.0.0.1` — fixed (2026-04-04)

### Open
1. **Architecture (intentional)**: Services use direct model access — see Phase 1 note above.

### Closed since (2026-08-28)
- **Tests OOM** — the `test` script in `backend/package.json` now sets
  `NODE_OPTIONS=--max-old-space-size=4096`, so `npm test` from `backend/` no longer needs the flag
  passed by hand. Verified by running it: 42 suites, 1,281 tests, all passing.
  A later serial run with open-handle tracing exhausted that cap. The current script type-checks
  application and test files with `tsc` first, then Jest uses two workers recycled above 512 MB
  between files and isolated transpilation through `tsconfig.test.json`. Use `test:handles` for a
  focused serial diagnostic. The production build configuration is unchanged.
