# Frontend refactoring tasks (history)

Moved from `frontend/CLAUDE.md` on 2026-12-16: the step-by-step history of refactoring phases that are done or deferred. The decisions still in force stay in `frontend/CLAUDE.md`.

### Phase 1: Extract Custom Hooks from Pages [STATUS: ✅ DONE]

**Completed**: `src/hooks/` contains `useOrders.ts`, `useProducts.ts`, `useQuotations.ts`, `useQuoteCalculation.ts`, `useCart.test.tsx`, and `index.ts`.

**Task 1.1: Create `src/hooks/useQuotations.ts`**

Extract quotation-related logic from page components:

```typescript
import { useState, useEffect, useCallback } from 'react';
import { quotationsService } from '../services/quotationsService';
import { Quotation } from '@shared/types';

interface UseQuotationsOptions {
  autoFetch?: boolean;
}

export const useQuotations = (options: UseQuotationsOptions = { autoFetch: true }) => {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchQuotations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await quotationsService.getCustomerQuotations();
      setQuotations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch quotations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (options.autoFetch) {
      fetchQuotations();
    }
  }, [options.autoFetch, fetchQuotations]);

  return {
    quotations,
    loading,
    error,
    refetch: fetchQuotations,
  };
};

export const useQuotation = (id: number) => {
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchQuotation = async () => {
      try {
        const data = await quotationsService.getQuotationById(id);
        setQuotation(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch quotation');
      } finally {
        setLoading(false);
      }
    };

    fetchQuotation();
  }, [id]);

  return { quotation, loading, error };
};
```

**Task 1.2: Create `src/hooks/useProducts.ts`**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { productsService } from '../services/productsService';
import { Product } from '@shared/types';

export const useProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await productsService.getProducts();
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return { products, loading, error, refetch: fetchProducts };
};

export const useProduct = (id: number) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const data = await productsService.getProductById(id);
        setProduct(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch product');
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchProduct();
  }, [id]);

  return { product, loading, error };
};
```

**Task 1.3: Create `src/hooks/useOrders.ts`**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { ordersService } from '../services/ordersService';
import { Order } from '@shared/types';

export const useOrders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ordersService.getOrders();
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return { orders, loading, error, refetch: fetchOrders };
};

export const useOrder = (id: string) => {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const data = await ordersService.getOrderById(id);
        setOrder(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch order');
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchOrder();
  }, [id]);

  return { order, loading, error };
};
```

**Task 1.4: Create `src/hooks/useQuoteCalculation.ts`**

```typescript
import { useState, useCallback } from 'react';
import { quotationsService } from '../services/quotationsService';

interface QuoteItem {
  productId: number;
  quantity: number;
}

interface CalculationOptions {
  buyerLocation?: string;
  supplierLocation?: string;
  shippingMethod?: 'standard' | 'express' | 'economy';
}

export const useQuoteCalculation = () => {
  const [calculation, setCalculation] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = useCallback(async (items: QuoteItem[], options?: CalculationOptions) => {
    setLoading(true);
    setError(null);
    try {
      const result = await quotationsService.calculateQuote(items, options);
      setCalculation(result);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Calculation failed';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setCalculation(null);
    setError(null);
  }, []);

  return { calculation, loading, error, calculate, reset };
};
```

**Task 1.5: Create `src/hooks/index.ts`**

```typescript
export { useCart } from './useCart';
export { useQuotations, useQuotation } from './useQuotations';
export { useProducts, useProduct } from './useProducts';
export { useOrders, useOrder } from './useOrders';
export { useQuoteCalculation } from './useQuoteCalculation';
```

---

### Phase 2: Refactor Page Components to Use Hooks [STATUS: ✅ DONE — with intentional caveat]

**Note (2026-04-03)**: `SupplierProductsPage` migrated to `useProducts` hook. `HomePage` intentionally kept with inline data fetching — it requires `pagination.totalPages` and a complex filters object (search, category, page, price range, MOQ, lead time, availability, specs) that `useProducts` does not expose. Migrating it would require extending the hook API, which is YAGNI at this scale. Leave `HomePage` inline fetching as-is.

**Task 2.1: Refactor `MyQuotationsPage.tsx`**

```typescript
// Before: Logic mixed in component
const MyQuotationsPage = () => {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 20 lines of data fetching logic
  }, []);

  // More inline logic...
};

// After: Using custom hook
import { useQuotations } from '../hooks';

const MyQuotationsPage = () => {
  const { quotations, loading, error, refetch } = useQuotations();

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error} onRetry={refetch} />;

  return (
    <QuotationList quotations={quotations} />
  );
};
```

**Task 2.2: Refactor `MyOrdersPage.tsx`**

Use `useOrders` hook instead of inline data fetching.

**Task 2.3: Refactor `QuotationDetailPage.tsx`**

Use `useQuotation` hook instead of inline data fetching.

**Task 2.4: Refactor `QuoteComparisonPage.tsx`**

Use `useQuoteCalculation` hook for calculation logic.

---

### Phase 3: Create Reusable UI Components [STATUS: ✅ DONE]

**Completed**: `LoadingSpinner.tsx`, `ErrorMessage.tsx`, `EmptyState.tsx` exist in `src/components/` and are exported from `index.ts`.

**Task 3.1: Create `src/components/LoadingSpinner.tsx`**

```typescript
import { Box, CircularProgress, Typography } from '@mui/material';

interface LoadingSpinnerProps {
  message?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message = 'Loading...' }) => (
  <Box display="flex" flexDirection="column" alignItems="center" justifyContent="center" py={4}>
    <CircularProgress />
    <Typography variant="body2" color="text.secondary" mt={2}>
      {message}
    </Typography>
  </Box>
);
```

**Task 3.2: Create `src/components/ErrorMessage.tsx`**

```typescript
import { Alert, Button, Box } from '@mui/material';

interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({ message, onRetry }) => (
  <Box py={2}>
    <Alert
      severity="error"
      action={
        onRetry && (
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        )
      }
    >
      {message}
    </Alert>
  </Box>
);
```

**Task 3.3: Create `src/components/EmptyState.tsx`**

```typescript
import { Box, Typography, Button } from '@mui/material';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => (
  <Box textAlign="center" py={4}>
    <Typography variant="h6" gutterBottom>
      {title}
    </Typography>
    {description && (
      <Typography variant="body2" color="text.secondary" mb={2}>
        {description}
      </Typography>
    )}
    {action && (
      <Button variant="contained" onClick={action.onClick}>
        {action.label}
      </Button>
    )}
  </Box>
);
```

**Task 3.4: Update `src/components/index.ts`**

```typescript
export { Navbar } from './Navbar';
export { Layout } from './Layout';
export { ProtectedRoute } from './ProtectedRoute';
export { PermissionGuard } from './PermissionGuard';
export { CartDrawer } from './CartDrawer';
export { LoadingSpinner } from './LoadingSpinner';
export { ErrorMessage } from './ErrorMessage';
export { EmptyState } from './EmptyState';
```

---

### Phase 4: Improve Type Safety [STATUS: ✅ DONE]

**Task 4.1: Create `src/types/index.ts`**

Centralize frontend-specific types that extend or differ from shared types:

```typescript
import { Product, Quotation, Order } from '@shared/types';

// Frontend-specific extensions
export interface CartItem {
  product: Product;
  quantity: number;
}

export interface QuotationWithCalculation extends Quotation {
  calculation?: {
    subtotal: number;
    shipping: number;
    tax: number;
    total: number;
    savings: number;
  };
}

// Form types
export interface LoginFormData {
  email: string;
  password: string;
}

export interface RegisterFormData {
  email: string;
  password: string;
  confirmPassword: string;
  companyName: string;
  cnpj: string;
  role: 'customer' | 'supplier';
}

// Re-export shared types
export * from '@shared/types';
```

---

### Phase 5: Error Handling Improvements [STATUS: ✅ DONE]

**Task 5.1: Create `src/utils/errorHandler.ts`**

```typescript
import { AxiosError } from 'axios';

export interface ApiError {
  message: string;
  code?: string;
  details?: unknown;
}

export const parseApiError = (error: unknown): ApiError => {
  if (error instanceof AxiosError) {
    const data = error.response?.data;
    return {
      message: data?.error || data?.message || error.message || 'An error occurred',
      code: error.code,
      details: data?.details,
    };
  }

  if (error instanceof Error) {
    return { message: error.message };
  }

  return { message: 'An unexpected error occurred' };
};

export const getErrorMessage = (error: unknown): string => {
  return parseApiError(error).message;
};
```

**Task 5.2: Update hooks to use error handler**

```typescript
import { getErrorMessage } from '../utils/errorHandler';

// In hooks:
catch (err) {
  setError(getErrorMessage(err));
}
```

---

