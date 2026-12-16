# Backend refactoring tasks (history)

Moved from `backend/CLAUDE.md` on 2026-12-16: the step-by-step history of refactoring phases that are done or deferred. The decisions still in force stay in `backend/CLAUDE.md`.

### Phase 1: Create Repository Layer [STATUS: ✅ DONE — with intentional caveat]

**Completed**: `src/repositories/` contains `quotation.repository.ts`, `product.repository.ts` and `index.ts`, all at 100% test coverage (except barrel index). `order.repository.ts`, which no service used, was deleted on 2026-04-02 (`07f40e6`).

**Architecture decision (2026-04-03)**: Services use direct Sequelize model access as the standard pattern (KISS/YAGNI). `quotation.service.ts` uses repositories as an example; the other 8 services access models directly and this is intentional. Do NOT wire repositories into all services.

**Task 1.1: Create `src/repositories/quotation.repository.ts`**

```typescript
import Quotation from '../models/Quotation';
import QuotationItem from '../models/QuotationItem';
import Product from '../models/Product';
import User from '../models/User';

const QUOTATION_INCLUDES = {
  withItems: [
    {
      model: QuotationItem,
      as: 'items',
      include: [{ model: Product, as: 'product' }],
    },
  ],
  withItemsAndUser: [
    {
      model: QuotationItem,
      as: 'items',
      include: [{ model: Product, as: 'product' }],
    },
    {
      model: User,
      as: 'user',
      attributes: ['id', 'email', 'cpf', 'address', 'role'],
    },
  ],
};

export const quotationRepository = {
  findById: (id: number) => Quotation.findByPk(id),

  findByIdWithItems: (id: number) =>
    Quotation.findByPk(id, { include: QUOTATION_INCLUDES.withItems }),

  findByIdWithItemsAndUser: (id: number) =>
    Quotation.findByPk(id, { include: QUOTATION_INCLUDES.withItemsAndUser }),

  findAllForCompany: (companyId: number) =>
    Quotation.findAll({
      where: { companyId },
      include: QUOTATION_INCLUDES.withItems,
      order: [['createdAt', 'DESC']],
    }),

  findAll: () =>
    Quotation.findAll({
      include: QUOTATION_INCLUDES.withItemsAndUser,
      order: [['createdAt', 'DESC']],
    }),

  create: (data: { companyId: number; status: string; adminNotes: string | null }) =>
    Quotation.create(data),

  update: (quotation: Quotation, data: Partial<{ status: string; adminNotes: string }>) =>
    quotation.update(data),
};
```

**Task 1.2: Create `src/repositories/product.repository.ts`**

```typescript
import Product from '../models/Product';
import User from '../models/User';

export const productRepository = {
  findById: (id: number) => Product.findByPk(id),

  findByIdWithSupplier: (id: number) =>
    Product.findByPk(id, {
      include: [{ model: User, as: 'supplier', attributes: ['id', 'companyName', 'email'] }],
    }),

  findAllActive: () =>
    Product.findAll({
      where: { availability: ['in_stock', 'limited'] },
      include: [{ model: User, as: 'supplier', attributes: ['id', 'companyName'] }],
    }),

  findBySupplier: (supplierId: number) => Product.findAll({ where: { supplierId } }),

  findByIds: (ids: number[]) => Product.findAll({ where: { id: ids } }),
};
```

**Task 1.3: Create `src/repositories/order.repository.ts`**

```typescript
import Order from '../models/Order';
import Quotation from '../models/Quotation';
import User from '../models/User';
import OrderStatusHistory from '../models/OrderStatusHistory';

export const orderRepository = {
  findById: (id: string) => Order.findByPk(id),

  findByIdWithRelations: (id: string) =>
    Order.findByPk(id, {
      include: [
        { model: Quotation, as: 'quotation' },
        { model: User, as: 'buyer', attributes: ['id', 'email', 'companyName'] },
        { model: OrderStatusHistory, as: 'statusHistory' },
      ],
    }),

  findAllForBuyer: (buyerId: number) =>
    Order.findAll({
      where: { buyerId },
      include: [{ model: Quotation, as: 'quotation' }],
      order: [['createdAt', 'DESC']],
    }),

  findAll: () =>
    Order.findAll({
      include: [
        { model: Quotation, as: 'quotation' },
        { model: User, as: 'buyer', attributes: ['id', 'email', 'companyName'] },
      ],
      order: [['createdAt', 'DESC']],
    }),
};
```

**Task 1.4: Create `src/repositories/index.ts`**

```typescript
export { quotationRepository } from './quotation.repository';
export { productRepository } from './product.repository';
export { orderRepository } from './order.repository';
```

---

### Phase 2: Extract Validators [STATUS: ✅ DONE]

**Completed**: `src/validators/` contains `auth.validators.ts`, `quotation.validators.ts`, `product.validators.ts`, `order.validators.ts`, and `index.ts`. All at 100% test coverage.

**Task 2.1: Create `src/validators/quotation.validators.ts`**

```typescript
import { body } from 'express-validator';

export const createQuotationValidation = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
];

export const updateQuotationValidation = [
  body('status')
    .isIn(['pending', 'processed', 'completed', 'rejected'])
    .withMessage('Invalid status'),
  body('adminNotes').optional().isString().withMessage('Admin notes must be a string'),
];

export const calculateQuoteValidation = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.productId').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('buyerLocation').optional().isString().withMessage('Buyer location must be a string'),
  body('supplierLocation').optional().isString().withMessage('Supplier location must be a string'),
  body('shippingMethod')
    .optional()
    .isIn(['standard', 'express', 'economy'])
    .withMessage('Invalid shipping method'),
];

export const compareSupplierQuotesValidation = [
  body('productId').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('buyerLocation').optional().isString().withMessage('Buyer location must be a string'),
  body('supplierIds').optional().isArray().withMessage('Supplier IDs must be an array'),
  body('shippingMethod')
    .optional()
    .isIn(['standard', 'express', 'economy'])
    .withMessage('Invalid shipping method'),
];
```

**Task 2.2: Create `src/validators/product.validators.ts`**

Extract all product-related validations from `productsController.ts`.

**Task 2.3: Create `src/validators/order.validators.ts`**

Extract all order-related validations from `ordersController.ts`.

**Task 2.4: Create `src/validators/auth.validators.ts`**

Extract all auth-related validations from `authController.ts`.

**Task 2.5: Create `src/validators/index.ts`**

```typescript
export * from './quotation.validators';
export * from './product.validators';
export * from './order.validators';
export * from './auth.validators';
```

**Task 2.6: Update controllers to import from validators**

```typescript
// Before (in controller file)
export const createQuotationValidation = [...];

// After (in controller file)
import { createQuotationValidation } from '../validators/quotation.validators';
```

---

### Phase 3: Remove Redundant Authorization Checks [STATUS: ✅ DONE — Verified 2026-03-27]

**Why**: Controllers have inline role checks that duplicate what `middleware/rbac.ts` already provides. This creates 80+ lines of redundant code.

**Current Problem** (in `quotationsController.ts`):

```typescript
// Line 40-45 - Redundant check
if (userRole !== 'customer') {
  return res.status(403).json({
    success: false,
    error: 'Only customers can create quotations',
  });
}
```

**Solution**: Use `requireRole` or `requirePermission` middleware in routes instead.

**Task 3.1: Update `src/middleware/rbac.ts`**

Add a simple `requireRole` middleware if not exists:

```typescript
export const requireRole = (...allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}`,
      });
    }

    next();
  };
};
```

**Task 3.2: Update `src/routes/quotations.ts`**

```typescript
import { requireRole } from '../middleware/rbac';
import { createQuotationValidation, updateQuotationValidation } from '../validators';

// Customer routes
router.post(
  '/',
  authenticateJWT,
  requireRole('customer'),
  createQuotationValidation,
  createQuotation
);
router.get('/', authenticateJWT, requireRole('customer'), getCustomerQuotations);

// Admin routes
router.get('/admin/all', authenticateJWT, requireRole('admin'), getAllQuotations);
router.put(
  '/admin/:id',
  authenticateJWT,
  requireRole('admin'),
  updateQuotationValidation,
  updateQuotation
);
```

**Task 3.3: Remove inline role checks from controllers**

After adding middleware, remove ALL inline checks like:

```typescript
// DELETE these blocks from controllers:
if (userRole !== 'customer') {
  return res.status(403).json({ ... });
}

if (userRole !== 'admin') {
  return res.status(403).json({ ... });
}
```

**Files to update:**

- `src/controllers/quotationsController.ts` - Remove ~6 inline checks
- `src/controllers/productsController.ts` - Remove supplier/admin checks
- `src/controllers/ordersController.ts` - Remove buyer/admin checks
- `src/controllers/adminController.ts` - Remove admin checks (use middleware)

---

### Phase 4: Move Data Access from Controllers to Services [STATUS: ✅ DONE — Verified 2026-03-27]

**Why**: Controllers should not contain `Model.findByPk()` or `Model.create()` calls. This violates separation of concerns.

**Done**: `quotationsController.ts` delegates to `quotation.service.ts`, `authController.ts` to
`authService.ts`, and `ordersController.ts` to `orderService.ts` / `orderStatusService.ts`. The
previously listed direct `User`, `Quotation`, and `Order` queries are in the services.

**Task 4.1: Create `src/services/quotation.service.ts`**

```typescript
import { quotationRepository, productRepository } from '../repositories';
import { QuoteService } from './quoteService';
import QuotationItem from '../models/QuotationItem';

interface CreateQuotationInput {
  items: { productId: number; quantity: number }[];
  companyId: number;
}

class QuotationService {
  async validateAndCreate(input: CreateQuotationInput) {
    // Validate all products exist
    const productIds = input.items.map(item => item.productId);
    const products = await productRepository.findByIds(productIds);

    if (products.length !== productIds.length) {
      const foundIds = products.map(p => p.id);
      const missingIds = productIds.filter(id => !foundIds.includes(id));
      throw new Error(`Products not found: ${missingIds.join(', ')}`);
    }

    // Create quotation
    const quotation = await quotationRepository.create({
      companyId: input.companyId,
      status: 'pending',
      adminNotes: null,
    });

    // Create quotation items
    await Promise.all(
      input.items.map(item =>
        QuotationItem.create({
          quotationId: quotation.id,
          productId: item.productId,
          quantity: item.quantity,
        })
      )
    );

    // Return full quotation with items
    return quotationRepository.findByIdWithItems(quotation.id);
  }

  async getForCustomer(companyId: number) {
    return quotationRepository.findAllForCompany(companyId);
  }

  async getById(id: number, userId: number, userRole: string) {
    const quotation = await quotationRepository.findByIdWithItemsAndUser(id);

    if (!quotation) {
      throw new Error('Quotation not found');
    }

    // Access control
    if (userRole === 'customer' && quotation.companyId !== userId) {
      throw new Error('Access denied');
    }

    return quotation;
  }

  async getAllForAdmin() {
    return quotationRepository.findAll();
  }

  async updateByAdmin(id: number, data: { status?: string; adminNotes?: string }) {
    const quotation = await quotationRepository.findById(id);

    if (!quotation) {
      throw new Error('Quotation not found');
    }

    await quotationRepository.update(quotation, {
      status: data.status || quotation.status,
      adminNotes: data.adminNotes !== undefined ? data.adminNotes : quotation.adminNotes,
    });

    return quotationRepository.findByIdWithItemsAndUser(id);
  }
}

export const quotationService = new QuotationService();
```

**Task 4.2: Refactor `quotationsController.ts` to use service**

```typescript
import { quotationService } from '../services/quotation.service';

export const createQuotation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res
      .status(400)
      .json({ success: false, error: 'Validation failed', details: errors.array() });
  }

  try {
    const quotation = await quotationService.validateAndCreate({
      items: req.body.items,
      companyId: req.user!.id,
    });

    res
      .status(201)
      .json({ success: true, message: 'Quotation created successfully', data: quotation });
  } catch (error) {
    res
      .status(400)
      .json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create quotation',
      });
  }
});

export const getCustomerQuotations = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const quotations = await quotationService.getForCustomer(req.user!.id);
    res.status(200).json({ success: true, data: quotations });
  }
);

// Continue for all other controller methods...
```

**Task 4.3: Apply same pattern to other controllers**

- `productsController.ts` → `productService.ts`
- `ordersController.ts` → `orderService.ts`
- `adminController.ts` → use existing services or create `adminService.ts`

---

### Phase 5: Convert Static Services to Injectable Classes [STATUS: ⏸ DEFERRED — YAGNI]

**Decision (2026-04-03)**: Static/plain-object services are sufficient at this project's scale. Dependency injection adds complexity without immediate benefit. Revisit only if test isolation becomes a real problem.

**Task 5.1: Refactor `QuoteService` from static to instance-based**

```typescript
// Before
class QuoteService {
  static async calculateQuoteForItem(input) { ... }
}

// After
class QuoteService {
  constructor(private productRepository: typeof productRepository) {}

  async calculateQuoteForItem(input) {
    const product = await this.productRepository.findById(input.productId);
    // ...
  }
}

export const quoteService = new QuoteService(productRepository);
```

**Note**: This is lower priority. Only do this if you need better test isolation.

---

