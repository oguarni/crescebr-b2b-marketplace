import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import QuotationRequestPage from '../QuotationRequestPage';
import { Quotation, Product, User } from '@shared/types';
import { quotationsService } from '../../services/quotationsService';
import toast from 'react-hot-toast';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock services
vi.mock('../../services/quotationsService', () => ({
  quotationsService: {
    createQuotation: vi.fn(),
    calculateQuote: vi.fn().mockResolvedValue({
      items: [],
      totalSubtotal: 0,
      totalSavings: 0,
      grandTotal: 0,
    }),
  },
}));

// Mock toast
vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

interface MockQuotationItem {
  id: number;
  productId: number;
  product: Product;
  quantity: number;
  totalPrice: number;
}

// Mock contexts
const mockQuotationContext = {
  items: [] as MockQuotationItem[],
  totalItems: 0,
  isOpen: false,
  updateQuantity: vi.fn(),
  removeItem: vi.fn(),
  clearRequest: vi.fn(),
  addItem: vi.fn(),
  toggleDrawer: vi.fn(),
};

const mockAuthContext = {
  user: null as User | null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  fetchUser: vi.fn(),
};

vi.mock('../../contexts/QuotationContext', () => ({
  useQuotationRequest: () => mockQuotationContext,
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => mockAuthContext,
}));

const mockProducts: Product[] = [
  {
    id: 1,
    name: 'Industrial Pump',
    description: 'High-performance industrial water pump suitable for heavy-duty applications',
    price: 1500.0,
    imageUrl: 'https://example.com/pump.jpg',
    category: 'Industrial Equipment',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as Product,
  {
    id: 2,
    name: 'Safety Helmet',
    description: 'Industrial safety helmet with adjustable strap, meets safety standards',
    price: 25.0,
    imageUrl: 'https://example.com/helmet.jpg',
    category: 'Safety Equipment',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as Product,
];

const mockQuotationItems: MockQuotationItem[] = [
  {
    id: 1,
    productId: 1,
    product: mockProducts[0],
    quantity: 10,
    totalPrice: 15000,
  },
  {
    id: 2,
    productId: 2,
    product: mockProducts[1],
    quantity: 25,
    totalPrice: 625,
  },
];

const renderQuotationRequestPage = () => {
  return render(
    <BrowserRouter>
      <QuotationRequestPage />
    </BrowserRouter>
  );
};

describe('QuotationRequestPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();
  });

  describe('Empty State', () => {
    it('should render empty state when no items in quotation request', () => {
      renderQuotationRequestPage();

      expect(screen.getByText('Sua solicitação de cotação está vazia')).toBeInTheDocument();
      expect(
        screen.getByText('Adicione alguns produtos à sua solicitação de cotação para continuar')
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /navegar produtos/i })).toBeInTheDocument();
    });

    it('should navigate to home page when clicking browse products button', async () => {
      const user = userEvent.setup();
      renderQuotationRequestPage();

      const browseButton = screen.getByRole('link', { name: /navegar produtos/i });
      await user.click(browseButton);

      // Note: Since this is a Link component, it won't actually navigate in tests
      // But we can check that the link has the correct href
      expect(browseButton.closest('a')).toHaveAttribute('href', '/');
    });
  });

  describe('Quotation Items Display', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35; // 10 + 25
    });

    it('should render quotation request page with items', () => {
      renderQuotationRequestPage();

      expect(screen.getByText('Solicitação de Cotação')).toBeInTheDocument();
      expect(screen.getByText('35 itens na sua solicitação')).toBeInTheDocument();
    });

    it('should display product details correctly', () => {
      renderQuotationRequestPage();

      // Check product names
      expect(screen.getByText('Industrial Pump')).toBeInTheDocument();
      expect(screen.getByText('Safety Helmet')).toBeInTheDocument();

      // Check product descriptions (truncated)
      expect(
        screen.getByText(
          'High-performance industrial water pump suitable for heavy-duty applications'
        )
      ).toBeInTheDocument();
      expect(
        screen.getByText('Industrial safety helmet with adjustable strap, meets safety standards')
      ).toBeInTheDocument();

      // Check categories
      expect(screen.getByText('Categoria: Industrial Equipment')).toBeInTheDocument();
      expect(screen.getByText('Categoria: Safety Equipment')).toBeInTheDocument();

      // Check base prices (component shows "Preço base: R$X" in two separate elements)
      expect(screen.getAllByText(/Preço base:/i).length).toBeGreaterThan(0);
    });

    it('should display quantities correctly', () => {
      renderQuotationRequestPage();

      // Check quantity displays
      expect(screen.getByText('10 unidades')).toBeInTheDocument();
      expect(screen.getByText('25 unidades')).toBeInTheDocument();

      // Check quantity input fields
      const quantityInputs = screen.getAllByRole('textbox');
      expect(quantityInputs[0]).toHaveValue('10');
      expect(quantityInputs[1]).toHaveValue('25');
    });

    it('should display summary information correctly', () => {
      renderQuotationRequestPage();

      expect(screen.getByText('Resumo da Solicitação')).toBeInTheDocument();
      expect(screen.getByText('Total de itens')).toBeInTheDocument();
    });
  });

  describe('Quantity Management', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
    });

    it('should increase quantity when clicking plus button', async () => {
      const user = userEvent.setup();
      renderQuotationRequestPage();

      const plusButtons = screen.getAllByLabelText(/^Aumentar a quantidade/);
      await user.click(plusButtons[0]);

      expect(mockQuotationContext.updateQuantity).toHaveBeenCalledWith(1, 11);
    });

    it('should decrease quantity when clicking minus button', async () => {
      const user = userEvent.setup();
      renderQuotationRequestPage();

      const minusButtons = screen.getAllByLabelText(/^Diminuir a quantidade/);
      await user.click(minusButtons[0]);

      expect(mockQuotationContext.updateQuantity).toHaveBeenCalledWith(1, 9);
    });

    it('steps an in-between quantity down to the minimum, not below it', async () => {
      const user = userEvent.setup();
      const [item] = mockQuotationItems;
      mockQuotationContext.items = [
        { ...item, quantity: 12, product: { ...item.product, minimumOrderQuantity: 10 } },
      ];
      renderQuotationRequestPage();
      await user.click(screen.getByLabelText(/^Diminuir a quantidade/));

      expect(mockQuotationContext.updateQuantity).toHaveBeenCalledWith(1, 10);
      expect(mockQuotationContext.removeItem).not.toHaveBeenCalled();
    });

    it('should update quantity when typing in quantity field', async () => {
      renderQuotationRequestPage();

      const quantityInputs = screen.getAllByRole('textbox');
      const firstQuantityInput = quantityInputs[0];

      fireEvent.change(firstQuantityInput, { target: { value: '15' } });
      expect(mockQuotationContext.updateQuantity).not.toHaveBeenCalled();
      fireEvent.blur(firstQuantityInput);

      expect(mockQuotationContext.updateQuantity).toHaveBeenCalledWith(1, 15);
    });

    it('should keep the item when the quantity is cleared or invalid', async () => {
      renderQuotationRequestPage();

      const quantityInputs = screen.getAllByRole('textbox');
      const firstQuantityInput = quantityInputs[0];

      fireEvent.change(firstQuantityInput, { target: { value: 'abc' } });
      fireEvent.blur(firstQuantityInput);

      expect(mockQuotationContext.removeItem).not.toHaveBeenCalled();
      expect(mockQuotationContext.updateQuantity).not.toHaveBeenCalled();
    });

    it('should remove item when clicking delete button', async () => {
      const user = userEvent.setup();
      renderQuotationRequestPage();

      const deleteButtons = screen.getAllByLabelText(/^Remover .* da solicitação/);
      await user.click(deleteButtons[0]);

      expect(mockQuotationContext.removeItem).toHaveBeenCalledWith(1);
    });

    it('should show singular form for quantity of 1', () => {
      mockQuotationContext.items = [
        {
          id: 1,
          productId: 1,
          product: mockProducts[0],
          quantity: 1,
          totalPrice: 1500,
        },
      ];
      mockQuotationContext.totalItems = 1;

      renderQuotationRequestPage();

      expect(screen.getByText('1 item na sua solicitação')).toBeInTheDocument();
      expect(screen.getByText('1 unidade')).toBeInTheDocument();
    });
  });

  describe('Minimum order quantity stepping', () => {
    beforeEach(() => {
      // A product with an MOQ of 10, currently at 20 units, so stepping does not
      // collide with the remove-at-zero behaviour.
      mockQuotationContext.items = [
        {
          id: 1,
          productId: 1,
          product: { ...mockProducts[0], minimumOrderQuantity: 10 } as unknown as Product,
          quantity: 20,
          totalPrice: 30000,
        },
      ];
      mockQuotationContext.totalItems = 20;
    });

    it('increases by the MOQ when clicking the plus button (20 -> 30)', async () => {
      const user = userEvent.setup();
      renderQuotationRequestPage();

      const plusButtons = screen.getAllByLabelText(/^Aumentar a quantidade/);
      await user.click(plusButtons[0]);

      expect(mockQuotationContext.updateQuantity).toHaveBeenCalledWith(1, 30);
    });

    it('decreases by the MOQ when clicking the minus button (20 -> 10)', async () => {
      const user = userEvent.setup();
      renderQuotationRequestPage();

      const minusButtons = screen.getAllByLabelText(/^Diminuir a quantidade/);
      await user.click(minusButtons[0]);

      expect(mockQuotationContext.updateQuantity).toHaveBeenCalledWith(1, 10);
    });

    it('shows the minimum order quantity hint for the product', () => {
      renderQuotationRequestPage();

      expect(screen.getByText('Pedido mínimo: 10 unidades')).toBeInTheDocument();
    });
  });

  describe('Authentication and Authorization', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
    });

    it('should show login alert for unauthenticated users', () => {
      mockAuthContext.isAuthenticated = false;
      mockAuthContext.user = null;

      renderQuotationRequestPage();

      expect(
        screen.getByText('Faça login para enviar a solicitação de cotação')
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /solicitar cotação/i })).toBeDisabled();
    });

    it('does not ask the pricing API for prices before sign-in', () => {
      mockAuthContext.isAuthenticated = false;
      mockAuthContext.user = null;

      renderQuotationRequestPage();

      expect(quotationsService.calculateQuote).not.toHaveBeenCalled();
      expect(screen.queryByText(/Calculando preços/)).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
    });

    it('should show role warning for non-customer users', () => {
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.user = {
        id: 1,
        email: 'supplier@test.com',
        role: 'supplier',
        companyName: 'Test Supplier',
        status: 'approved',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as User;

      renderQuotationRequestPage();

      expect(screen.getByText('Apenas clientes podem solicitar cotações')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /solicitar cotação/i })).toBeDisabled();
    });

    it('should enable submit button for authenticated customers', () => {
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.user = {
        id: 1,
        email: 'customer@test.com',
        role: 'customer',
        companyName: 'Test Customer',
        status: 'approved',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as User;

      renderQuotationRequestPage();

      expect(screen.getByRole('button', { name: /solicitar cotação/i })).not.toBeDisabled();
    });

    it('should disable submit button for unauthenticated users', async () => {
      mockAuthContext.isAuthenticated = false;
      mockAuthContext.user = null;

      renderQuotationRequestPage();

      const submitButton = screen.getByRole('button', { name: /solicitar cotação/i });
      expect(submitButton).toBeDisabled();
    });
  });

  describe('Quotation Submission', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
      mockAuthContext.isAuthenticated = true;
      mockAuthContext.user = {
        id: 1,
        email: 'customer@test.com',
        role: 'customer',
        companyName: 'Test Customer',
        status: 'approved',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as User;
    });

    it('should submit quotation request successfully', async () => {
      const user = userEvent.setup();
      vi.mocked(quotationsService.createQuotation).mockResolvedValue({
        id: 1,
        companyId: 1,
        items: [],
        status: 'pending',
        totalAmount: 0,
        adminNotes: '',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as Quotation);

      renderQuotationRequestPage();

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /solicitar cotação/i });
        expect(submitButton).not.toBeDisabled();
      });

      const submitButton = screen.getByRole('button', { name: /solicitar cotação/i });
      await user.click(submitButton);

      await waitFor(
        () => {
          expect(quotationsService.createQuotation).toHaveBeenCalledWith({
            items: [
              { productId: 1, quantity: 10 },
              { productId: 2, quantity: 25 },
            ],
          });
        },
        { timeout: 10000 }
      );

      expect(toast.success).toHaveBeenCalledWith('Solicitação de cotação enviada com sucesso!');
      expect(mockQuotationContext.clearRequest).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/my-quotations');
    }, 15000);

    it('should show error when trying to submit with no items', async () => {
      mockQuotationContext.items = [];
      mockQuotationContext.totalItems = 0;

      renderQuotationRequestPage();

      // This should render empty state instead
      expect(screen.getByText('Sua solicitação de cotação está vazia')).toBeInTheDocument();
    });

    it('should handle submission error gracefully', async () => {
      const user = userEvent.setup();
      vi.mocked(quotationsService.createQuotation).mockRejectedValue(
        new Error('Submission failed')
      );

      renderQuotationRequestPage();

      const submitButton = screen.getByRole('button', { name: /solicitar cotação/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Submission failed');
      });
    });

    it('should show loading state during submission', async () => {
      const user = userEvent.setup();
      let resolvePromise: (value: Quotation) => void;
      const promise = new Promise<Quotation>(resolve => {
        resolvePromise = resolve;
      });
      vi.mocked(quotationsService.createQuotation).mockReturnValue(promise);

      renderQuotationRequestPage();

      const submitButton = screen.getByRole('button', { name: /solicitar cotação/i });
      await user.click(submitButton);

      // Check loading state
      expect(screen.getByText('Enviando...')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();

      // Resolve the promise
      resolvePromise!({
        id: 1,
        companyId: 1,
        items: [],
        status: 'pending',
        totalAmount: 0,
        adminNotes: '',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as Quotation);

      await waitFor(() => {
        expect(screen.getByText('Solicitar Cotação')).toBeInTheDocument();
      });
    });

    it('should disable submit button for non-customer users', async () => {
      mockAuthContext.user = {
        id: 1,
        email: 'supplier@test.com',
        role: 'supplier',
        companyName: 'Test Supplier',
        status: 'approved',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as User;

      renderQuotationRequestPage();

      const submitButton = screen.getByRole('button', { name: /solicitar cotação/i });
      expect(submitButton).toBeDisabled();
    });
  });

  describe('Navigation and Actions', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
    });

    it('should have continue browsing button', () => {
      renderQuotationRequestPage();

      const continueButton = screen.getByRole('link', { name: /continuar navegando/i });
      expect(continueButton).toBeInTheDocument();
      expect(continueButton.closest('a')).toHaveAttribute('href', '/');
    });

    it('should clear request when clicking clear button', async () => {
      const user = userEvent.setup();
      renderQuotationRequestPage();

      const clearButton = screen.getByRole('button', { name: /limpar solicitação/i });
      await user.click(clearButton);

      expect(mockQuotationContext.clearRequest).toHaveBeenCalled();
    });
  });

  describe('Image Handling', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
    });

    it('should display product images correctly', () => {
      renderQuotationRequestPage();

      const productImages = screen.getAllByRole('img');
      expect(productImages[0]).toHaveAttribute('src', 'https://example.com/pump.jpg');
      expect(productImages[0]).toHaveAttribute('alt', 'Industrial Pump');
      expect(productImages[1]).toHaveAttribute('src', 'https://example.com/helmet.jpg');
      expect(productImages[1]).toHaveAttribute('alt', 'Safety Helmet');
    });
  });

  describe('Price Display', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
    });

    it('should format prices correctly in Brazilian Real', () => {
      renderQuotationRequestPage();

      // Check that prices are formatted correctly
      expect(screen.getByText('Preço base: R$ 1.500,00')).toBeInTheDocument();
      expect(screen.getByText('Preço base: R$ 25,00')).toBeInTheDocument();
    });

    it('should show reference price disclaimer', () => {
      renderQuotationRequestPage();

      expect(
        screen.getByText(
          /Calculando preços com descontos por volume|Preços com desconto por volume aplicado/i
        )
      ).toBeInTheDocument();
    });
  });

  describe('Prices beside changed quantities', () => {
    const estimate = (grandTotal: number) =>
      ({ calculations: { items: [], totalSavings: 0, grandTotal } }) as never;
    const page = (
      <BrowserRouter>
        <QuotationRequestPage />
      </BrowserRouter>
    );
    const changeQuantity = () => {
      mockQuotationContext.items = mockQuotationItems.map(item => ({
        ...item,
        quantity: item.quantity * 2,
      }));
    };

    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
    });

    it('ignores an answer that arrives after a newer one', async () => {
      let answerFirst: (value: never) => void = () => {};
      vi.mocked(quotationsService.calculateQuote)
        .mockReturnValueOnce(new Promise(resolve => (answerFirst = resolve)))
        .mockResolvedValueOnce(estimate(222));
      const { rerender } = render(page);
      changeQuantity();
      rerender(
        <BrowserRouter>
          <QuotationRequestPage />
        </BrowserRouter>
      );
      expect(await screen.findByText(/222,00/)).toBeInTheDocument();

      await act(async () => answerFirst(estimate(111)));
      expect(screen.queryByText(/111,00/)).not.toBeInTheDocument();
      expect(screen.getByText(/222,00/)).toBeInTheDocument();
    });

    it('drops the old estimate and says so when the new one fails', async () => {
      vi.mocked(quotationsService.calculateQuote)
        .mockResolvedValueOnce(estimate(111))
        .mockRejectedValueOnce(new Error('offline'));
      const { rerender } = render(page);
      expect(await screen.findByText(/111,00/)).toBeInTheDocument();
      changeQuantity();
      rerender(
        <BrowserRouter>
          <QuotationRequestPage />
        </BrowserRouter>
      );

      expect(await screen.findByText(/Não foi possível calcular os preços/)).toBeInTheDocument();
      expect(screen.queryByText(/111,00/)).not.toBeInTheDocument();
    });
  });

  describe('Price Calculations Display', () => {
    beforeEach(() => {
      mockQuotationContext.items = mockQuotationItems;
      mockQuotationContext.totalItems = 35;
    });

    it('shows price calculation table when calculations are available', async () => {
      vi.mocked(quotationsService.calculateQuote).mockResolvedValue({
        calculations: {
          items: [
            {
              productId: 1,
              basePrice: 1500,
              quantity: 10,
              tierDiscount: 0,
              unitPriceAfterDiscount: 1500,
              subtotal: 15000,
              savings: 0,
              appliedTier: null,
            },
          ],
          totalSubtotal: 15000,
          totalShipping: 125,
          totalTax: 1875,
          taxRate: 0.125,
          totalSavings: 0,
          grandTotal: 17000,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);

      renderQuotationRequestPage();

      await waitFor(() => {
        expect(screen.getByText('Subtotal')).toBeInTheDocument();
        expect(screen.getByText('Total estimado')).toBeInTheDocument();
      });
      // Freight and tax are shown, with the rate the API priced the tax at.
      expect(screen.getByText('Frete estimado')).toBeInTheDocument();
      expect(screen.getByText('Imposto estimado (12,5%)')).toBeInTheDocument();
      expect(screen.getByText(/R\$\s1\.875,00/)).toBeInTheDocument();
    });

    it('shows savings row when totalSavings > 0', async () => {
      vi.mocked(quotationsService.calculateQuote).mockResolvedValue({
        calculations: {
          items: [
            {
              productId: 1,
              basePrice: 1500,
              quantity: 10,
              tierDiscount: 0.1,
              unitPriceAfterDiscount: 1350,
              subtotal: 13500,
              savings: 1500,
              appliedTier: { minQuantity: 10, maxQuantity: null, discount: 0.1 },
            },
          ],
          totalSubtotal: 15000,
          totalSavings: 1500,
          grandTotal: 13500,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);

      renderQuotationRequestPage();

      await waitFor(() => {
        expect(screen.getByText('Economia total')).toBeInTheDocument();
        expect(screen.getByText(/Preços com desconto por volume aplicado/i)).toBeInTheDocument();
      });
    });

    it('shows tier discount chip when calculation has tierDiscount > 0', async () => {
      vi.mocked(quotationsService.calculateQuote).mockResolvedValue({
        calculations: {
          items: [
            {
              productId: 1,
              basePrice: 1500,
              quantity: 10,
              tierDiscount: 0.1,
              unitPriceAfterDiscount: 1350,
              subtotal: 13500,
              savings: 1500,
              appliedTier: { minQuantity: 10, maxQuantity: null, discount: 0.1 },
            },
          ],
          totalSubtotal: 15000,
          totalSavings: 1500,
          grandTotal: 13500,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);

      renderQuotationRequestPage();

      await waitFor(() => {
        expect(screen.getByText('10% de desconto')).toBeInTheDocument();
      });
    });
  });
});
