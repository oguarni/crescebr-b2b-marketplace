import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import type { Product } from '@shared/types';
import QuoteComparisonPage from '../QuoteComparisonPage';
import { productsService } from '../../services/productsService';
import {
  quotationsService,
  type CompareSupplierQuotesResponse,
} from '../../services/quotationsService';

vi.mock('../../services/productsService', () => ({
  productsService: {
    getAllProducts: vi.fn(),
    getProductById: vi.fn(),
  },
}));

vi.mock('../../services/quotationsService', () => ({
  quotationsService: {
    compareSupplierQuotes: vi.fn(),
  },
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), __esModule: true },
}));

const mockAddItem = vi.fn();
const mockNavigate = vi.fn();
const mockUser = { role: 'customer' };

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
vi.mock('../../contexts/QuotationContext', () => ({
  useQuotationRequest: () => ({ addItem: mockAddItem }),
}));
vi.mock('react-router-dom', async importOriginal => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => mockNavigate,
}));

const mockProducts: Product[] = [
  {
    id: 1,
    name: 'Parafuso M8',
    description: 'Parafuso de aço inoxidável M8',
    price: 2.5,
    category: 'Fixadores',
    imageUrl: '/img/parafuso.jpg',
    supplierId: 10,
    tierPricing: [],
    specifications: {},
    unitPrice: 2.5,
    minimumOrderQuantity: 50,
    leadTime: 7,
    availability: 'in_stock',
  },
  {
    id: 2,
    name: 'Porca Sextavada',
    description: 'Porca sextavada de aço',
    price: 1.0,
    category: 'Fixadores',
    imageUrl: '/img/porca.jpg',
    supplierId: 10,
    tierPricing: [],
    specifications: {},
    unitPrice: 1,
    minimumOrderQuantity: 1,
    leadTime: 7,
    availability: 'in_stock',
  },
];

const mockQuotes: CompareSupplierQuotesResponse = {
  productId: 1,
  quantity: 100,
  buyerLocation: 'Curitiba',
  shippingMethod: 'standard',
  quotes: [
    {
      supplier: {
        id: 100,
        companyName: 'Fornecedor A',
        corporateName: 'Fornecedor A Ltda',
        averageRating: 4.5,
        totalRatings: 12,
        industrySector: 'Metalurgia',
      },
      quote: {
        productId: 1,
        basePrice: 2.5,
        quantity: 100,
        tierDiscount: 0.1,
        unitPriceAfterDiscount: 2.25,
        subtotal: 225.0,
        shippingCost: 30.0,
        tax: 25.5,
        total: 280.5,
        savings: 25.0,
        appliedTier: { minQuantity: 50, maxQuantity: 200, discount: 0.1 },
      },
      error: undefined,
    },
    {
      supplier: {
        id: 200,
        companyName: 'Fornecedor B',
        corporateName: 'Fornecedor B SA',
        averageRating: 3.8,
        totalRatings: 5,
        industrySector: 'Industrial',
      },
      quote: {
        productId: 1,
        basePrice: 2.8,
        quantity: 100,
        tierDiscount: 0.05,
        unitPriceAfterDiscount: 2.66,
        subtotal: 266.0,
        shippingCost: 25.0,
        tax: 29.1,
        total: 320.1,
        savings: 14.0,
        appliedTier: null,
      },
      error: undefined,
    },
  ],
};

const renderPage = async () => {
  const view = render(
    <BrowserRouter>
      <QuoteComparisonPage />
    </BrowserRouter>
  );
  await act(async () => {});
  return view;
};

describe('QuoteComparisonPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.role = 'customer';
  });

  it('loads and displays products on mount', async () => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Comparar Cotações de Fornecedores')).toBeInTheDocument();
    });

    expect(productsService.getAllProducts).toHaveBeenCalledWith({ limit: 100 });
  });

  it('allows selecting a product from the dropdown', async () => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Comparar Cotações de Fornecedores')).toBeInTheDocument();
    });

    const productSelect = screen.getAllByRole('combobox')[0];
    await act(async () => {
      fireEvent.mouseDown(productSelect);
    });

    const productOption = await screen.findByRole('option', { name: 'Parafuso M8' });
    await act(async () => {
      fireEvent.click(productOption);
    });

    // After selection, the product info card should appear
    await waitFor(() => {
      expect(screen.getByText('Parafuso de aço inoxidável M8')).toBeInTheDocument();
    });
  });

  it('displays comparison results after clicking compare', async () => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(quotationsService.compareSupplierQuotes).mockResolvedValue(mockQuotes);

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Comparar Cotações de Fornecedores')).toBeInTheDocument();
    });

    // Select product
    const productSelect = screen.getAllByRole('combobox')[0];
    await act(async () => {
      fireEvent.mouseDown(productSelect);
    });
    const productOption = await screen.findByRole('option', { name: 'Parafuso M8' });
    await act(async () => {
      fireEvent.click(productOption);
    });

    // Click compare button
    const compareButton = screen.getByText('Comparar');
    await act(async () => {
      fireEvent.click(compareButton);
    });

    await waitFor(() => {
      expect(screen.getByText('Fornecedor A')).toBeInTheDocument();
      expect(screen.getByText('Fornecedor B')).toBeInTheDocument();
    });

    expect(screen.getByText('Resumo da Comparação')).toBeInTheDocument();
    expect(screen.getByText('Cotações dos Fornecedores')).toBeInTheDocument();
    expect(screen.getByText('Melhor oferta')).toBeInTheDocument();
  });

  it('shows empty state with no quotes message when no suppliers found', async () => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(quotationsService.compareSupplierQuotes).mockResolvedValue({
      ...mockQuotes,
      quotes: [],
    });

    const toast = (await import('react-hot-toast')).default;

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Comparar Cotações de Fornecedores')).toBeInTheDocument();
    });

    // Select product
    const productSelect = screen.getAllByRole('combobox')[0];
    await act(async () => {
      fireEvent.mouseDown(productSelect);
    });
    const productOption = await screen.findByRole('option', { name: 'Parafuso M8' });
    await act(async () => {
      fireEvent.click(productOption);
    });

    // Click compare
    const compareButton = screen.getByText('Comparar');
    await act(async () => {
      fireEvent.click(compareButton);
    });

    await waitFor(() => {
      expect(toast).toBeDefined();
    });

    // The default empty state card should be visible
    expect(screen.getByText('Nenhuma cotação encontrada')).toBeInTheDocument();
  });

  it('shows Sem avaliações when supplier has no averageRating', async () => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    const quotesWithNoRating: CompareSupplierQuotesResponse = {
      ...mockQuotes,
      quotes: [
        {
          ...mockQuotes.quotes[0],
          supplier: { ...mockQuotes.quotes[0].supplier, averageRating: 0, totalRatings: 0 },
        },
      ],
    };
    vi.mocked(quotationsService.compareSupplierQuotes).mockResolvedValue(quotesWithNoRating);

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Comparar Cotações de Fornecedores')).toBeInTheDocument();
    });

    const productSelect = screen.getAllByRole('combobox')[0];
    await act(async () => {
      fireEvent.mouseDown(productSelect);
    });
    const productOption = await screen.findByRole('option', { name: 'Parafuso M8' });
    await act(async () => {
      fireEvent.click(productOption);
    });

    await act(async () => {
      fireEvent.click(screen.getByText('Comparar'));
    });

    await waitFor(() => {
      expect(screen.getByText('Sem avaliações')).toBeInTheDocument();
    });
  });

  it('shows error alert when supplier quote is null', async () => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    const quotesWithError: CompareSupplierQuotesResponse = {
      ...mockQuotes,
      quotes: [
        {
          supplier: mockQuotes.quotes[0].supplier,
          quote: null,
          error: 'Minimum order quantity is 500 units',
        },
      ],
    };
    vi.mocked(quotationsService.compareSupplierQuotes).mockResolvedValue(quotesWithError);

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Comparar Cotações de Fornecedores')).toBeInTheDocument();
    });

    const productSelect = screen.getAllByRole('combobox')[0];
    await act(async () => {
      fireEvent.mouseDown(productSelect);
    });
    const productOption = await screen.findByRole('option', { name: 'Parafuso M8' });
    await act(async () => {
      fireEvent.click(productOption);
    });

    await act(async () => {
      fireEvent.click(screen.getByText('Comparar'));
    });

    await waitFor(() => {
      expect(screen.getByText('Quantidade mínima é 500 unidades')).toBeInTheDocument();
    });
  });

  it('toggles expanded quote row when expand button is clicked', async () => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(quotationsService.compareSupplierQuotes).mockResolvedValue(mockQuotes);

    await renderPage();

    await waitFor(() => {
      expect(screen.getByText('Comparar Cotações de Fornecedores')).toBeInTheDocument();
    });

    const productSelect = screen.getAllByRole('combobox')[0];
    await act(async () => {
      fireEvent.mouseDown(productSelect);
    });
    const productOption = await screen.findByRole('option', { name: 'Parafuso M8' });
    await act(async () => {
      fireEvent.click(productOption);
    });

    await act(async () => {
      fireEvent.click(screen.getByText('Comparar'));
    });

    await waitFor(() => {
      expect(screen.getByText('Fornecedor A')).toBeInTheDocument();
    });

    // Click expand button (ExpandMoreIcon) to expand
    const expandButtons = screen.getAllByTestId('ExpandMoreIcon');
    await act(async () => {
      fireEvent.click(expandButtons[0].closest('button')!);
    });

    // Click again to collapse (ExpandLessIcon)
    await waitFor(() => {
      expect(screen.getAllByTestId('ExpandLessIcon').length).toBeGreaterThan(0);
    });
    const collapseButton = screen.getAllByTestId('ExpandLessIcon')[0].closest('button')!;
    await act(async () => {
      fireEvent.click(collapseButton);
    });

    await waitFor(() => {
      expect(screen.getAllByTestId('ExpandMoreIcon').length).toBeGreaterThan(0);
    });
  });

  const typeQuantity = (value: string) => {
    const input = screen.getByLabelText('Quantidade');
    fireEvent.change(input, { target: { value } });
    fireEvent.blur(input);
  };

  const expandFirstQuote = async (offer: { productId?: number } = {}) => {
    vi.mocked(productsService.getAllProducts).mockResolvedValue({
      products: mockProducts,
      pagination: { total: 2, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(quotationsService.compareSupplierQuotes).mockResolvedValue({
      ...mockQuotes,
      quantity: 120,
      quotes: mockQuotes.quotes.map(entry => ({
        ...entry,
        quote: entry.quote && { ...entry.quote, quantity: 120, ...offer },
      })),
    });
    const view = await renderPage();

    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Produto' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Parafuso M8' }));
    typeQuantity('120');
    fireEvent.click(screen.getByText('Comparar'));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ver detalhes da cotação de Fornecedor A' })
    );
    await screen.findByText('Faixa de Desconto');
    return view;
  };

  const requestQuote = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar Cotação' }));

  it('requests exactly the amount the offer was priced for', async () => {
    await expandFirstQuote();
    expect(quotationsService.compareSupplierQuotes).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 1, quantity: 120 })
    );
    requestQuote();

    // 120 is not a multiple of the 50-unit minimum; rounding it would change the price.
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/quotation-request'));
    expect(mockAddItem).toHaveBeenCalledExactlyOnceWith(mockProducts[0], 120);
  });

  it('discards the offers when the quantity they were priced for changes', async () => {
    await expandFirstQuote();
    typeQuantity('240');
    expect(screen.queryByText('Fornecedor A')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Solicitar Cotação' })).not.toBeInTheDocument();
  });

  it('compares a large amount as typed and refuses one it cannot read', async () => {
    const toast = (await import('react-hot-toast')).default;
    await expandFirstQuote();
    typeQuantity('2000000');
    fireEvent.click(screen.getByText('Comparar'));
    await waitFor(() =>
      expect(quotationsService.compareSupplierQuotes).toHaveBeenLastCalledWith(
        expect.objectContaining({ quantity: 2000000 })
      )
    );

    await waitFor(() => expect(screen.getByLabelText('Quantidade')).toBeEnabled());
    typeQuantity('12.5');
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('número inteiro'));
    expect(screen.getByLabelText('Quantidade')).toHaveValue('2000000');
  });

  it('loads an offered product that is not among the listed ones', async () => {
    const unlisted = { ...mockProducts[0], id: 900 };
    vi.mocked(productsService.getProductById).mockResolvedValue(unlisted);
    await expandFirstQuote({ productId: 900 });
    requestQuote();

    await waitFor(() => expect(mockAddItem).toHaveBeenCalledWith(unlisted, 120));
    expect(productsService.getProductById).toHaveBeenCalledWith(900);
  });

  describe('while an offered product is still loading', () => {
    const pendingRequest = async () => {
      let answer: (product: Product) => void = () => {};
      vi.mocked(productsService.getProductById).mockReturnValue(
        new Promise(resolve => (answer = resolve))
      );
      const view = await expandFirstQuote({ productId: 900 });
      requestQuote();
      return { view, answer: () => act(async () => answer({ ...mockProducts[0], id: 900 })) };
    };

    it('adds the offer once however often the button is clicked', async () => {
      const { answer } = await pendingRequest();
      requestQuote();
      await answer();
      expect(productsService.getProductById).toHaveBeenCalledTimes(1);
      expect(mockAddItem).toHaveBeenCalledTimes(1);
    });

    it('forgets the request when the criteria change', async () => {
      const { answer } = await pendingRequest();
      typeQuantity('42');
      await answer();
      expect(mockAddItem).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('forgets the request when the buyer leaves the page', async () => {
      const { view, answer } = await pendingRequest();
      view.unmount();
      await answer();
      expect(mockAddItem).not.toHaveBeenCalled();
      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });

  it('says so when the offered product cannot be loaded', async () => {
    const toast = (await import('react-hot-toast')).default;
    vi.mocked(productsService.getProductById).mockRejectedValue(new Error('gone'));
    await expandFirstQuote({ productId: 900 });
    requestQuote();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Não foi possível carregar este produto. Tente novamente.'
      )
    );
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('offers no request action to an administrator', async () => {
    mockUser.role = 'admin';
    await expandFirstQuote();
    expect(screen.queryByRole('button', { name: 'Solicitar Cotação' })).not.toBeInTheDocument();
  });

  it('shows loading spinner while products are loading', async () => {
    vi.mocked(productsService.getAllProducts).mockImplementation(() => new Promise(() => {}));

    await act(async () => {
      render(
        <BrowserRouter>
          <QuoteComparisonPage />
        </BrowserRouter>
      );
    });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('Carregando produtos...')).toBeInTheDocument();
  });

  it('shows error toast when loading products fails', async () => {
    const toast = (await import('react-hot-toast')).default;
    vi.mocked(productsService.getAllProducts).mockRejectedValue(new Error('Network error'));

    await renderPage();

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Erro ao carregar produtos');
    });
  });
});
