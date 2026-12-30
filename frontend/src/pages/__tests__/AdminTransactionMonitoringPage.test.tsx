import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AdminTransactionMonitoringPage from '../AdminTransactionMonitoringPage';

vi.mock('recharts', () => ({
  LineChart: ({ children, data }: { children: React.ReactNode; data: unknown }) => (
    <div data-testid='line-chart' data-points={JSON.stringify(data)}>
      {children}
    </div>
  ),
  Line: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />,
  Legend: () => <div />,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid='pie-chart'>{children}</div>
  ),
  Pie: () => <div />,
  Cell: () => <div />,
}));

const mockAdminRequest = vi.fn();

vi.mock('../../services/authService', () => ({
  authService: {
    adminRequest: (...args: unknown[]) => mockAdminRequest(...args),
  },
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const mockTransactionData = {
  orders: [
    {
      id: 'abc12345-6789-0000-1111-222233334444',
      status: 'delivered',
      companyId: 1,
      quotationId: 10,
      totalAmount: 5000,
      estimatedDeliveryDate: '2026-04-01T00:00:00.000Z',
      trackingNumber: 'TR123456',
      createdAt: '2026-03-15T10:00:00.000Z',
      updatedAt: '2026-03-16T10:00:00.000Z',
      user: {
        id: 1,
        email: 'buyer@example.com',
        companyName: 'Buyer Corp',
        role: 'customer',
      },
      quotation: {
        id: 10,
        totalAmount: 5000,
        status: 'completed',
      },
    },
    {
      id: 'def12345-6789-0000-1111-222233334444',
      status: 'pending',
      companyId: 2,
      quotationId: 11,
      totalAmount: 3000,
      createdAt: '2026-03-14T10:00:00.000Z',
      updatedAt: '2026-03-14T10:00:00.000Z',
      user: {
        id: 2,
        email: 'another@example.com',
        companyName: 'Another Corp',
        role: 'customer',
      },
      quotation: {
        id: 11,
        totalAmount: 3000,
        status: 'pending',
      },
    },
  ],
  totalRevenue: 8000,
  ordersByStatus: { delivered: 1, pending: 1 },
  totalOrders: 2,
};

describe('AdminTransactionMonitoringPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading spinner while fetching data', () => {
    mockAdminRequest.mockReturnValue(new Promise(() => {}));
    render(<AdminTransactionMonitoringPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('displays metrics cards after data loads', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Receita Total')).toBeInTheDocument();
    });
    expect(screen.getByText('Total de Pedidos')).toBeInTheDocument();
    expect(screen.getByText('Valor Médio do Pedido')).toBeInTheDocument();
    expect(screen.getByText('Taxa de Conclusão')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument(); // totalOrders
    // No growth figure: /admin/transactions returns no earlier period to compare with.
    expect(screen.queryByText(/^\+[\d.,]+%$/)).not.toBeInTheDocument();
  });

  it('renders line chart and pie chart', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByTestId('line-chart')).toBeInTheDocument();
    });
    expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
  });

  it('adds up decimals that PostgreSQL sends as text', async () => {
    const createdAt = new Date().toISOString();
    mockAdminRequest.mockResolvedValue({
      data: {
        ...mockTransactionData,
        orders: ['10.00', '20.00'].map((totalAmount, index) => ({
          ...mockTransactionData.orders[index],
          totalAmount,
          createdAt,
        })),
      },
    });
    render(<AdminTransactionMonitoringPage />);

    const points = JSON.parse((await screen.findByTestId('line-chart')).dataset.points!);
    expect(points.at(-1)).toMatchObject({ revenue: 30, orders: 2 });
  });

  it('displays transactions table with order data', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Transações Recentes')).toBeInTheDocument();
    });
    expect(screen.getByText('Buyer Corp')).toBeInTheDocument();
    expect(screen.getByText('buyer@example.com')).toBeInTheDocument();
    expect(screen.getByText('Another Corp')).toBeInTheDocument();
  });

  it('shows error alert when API call fails', async () => {
    mockAdminRequest.mockRejectedValue(new Error('Network error'));
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('renders filter controls with date inputs and status select', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Filtros')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Data Inicial')).toBeInTheDocument();
    expect(screen.getByLabelText('Data Final')).toBeInTheDocument();
    expect(screen.getByLabelText('Status')).toBeInTheDocument();
  });

  it('calls loadTransactionData again when refresh button is clicked', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Atualizar')).toBeInTheDocument();
    });

    mockAdminRequest.mockClear();
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });

    fireEvent.click(screen.getByText('Atualizar'));

    await waitFor(() => {
      expect(mockAdminRequest).toHaveBeenCalledWith(
        '/admin/transactions',
        expect.objectContaining({ params: expect.any(Object) })
      );
    });
  });

  it('opens order detail dialog when Visibility icon is clicked', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Buyer Corp')).toBeInTheDocument();
    });

    const visibilityButtons = screen.getAllByTitle('Ver detalhes');
    fireEvent.click(visibilityButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('TR123456')).toBeInTheDocument();
      expect(screen.getAllByText('Empresa').length).toBeGreaterThan(0);
      expect(screen.getByText('Número de Rastreamento')).toBeInTheDocument();
      expect(screen.getByText('ID da Cotação')).toBeInTheDocument();
    });
  });

  it('shows Não definida when order has no estimatedDeliveryDate', async () => {
    const dataWithoutDelivery = {
      ...mockTransactionData,
      orders: [{ ...mockTransactionData.orders[1], estimatedDeliveryDate: undefined }],
    };
    mockAdminRequest.mockResolvedValue({ data: dataWithoutDelivery });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Another Corp')).toBeInTheDocument();
    });

    const visibilityButtons = screen.getAllByTitle('Ver detalhes');
    fireEvent.click(visibilityButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Não definida')).toBeInTheDocument();
      expect(screen.getByText('Não disponível')).toBeInTheDocument();
    });
  });

  it('closes order detail dialog when Fechar is clicked', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Buyer Corp')).toBeInTheDocument();
    });

    const visibilityButtons = screen.getAllByTitle('Ver detalhes');
    fireEvent.click(visibilityButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Fechar')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Fechar'));

    await waitFor(() => {
      expect(screen.queryByText('Fechar')).not.toBeInTheDocument();
    });
  });

  it('exports data when Exportar button is clicked', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });

    let exported: Blob | undefined;
    global.URL.createObjectURL = vi.fn((blob: Blob) => {
      exported = blob;
      return 'blob:mock-url';
    });
    global.URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(window.HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(<AdminTransactionMonitoringPage />);
    fireEvent.click(await screen.findByText('Exportar'));

    expect(click).toHaveBeenCalled();
    expect(global.URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    const csv = await new Promise<string>(resolve => {
      const reader = new window.FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(exported!);
    });
    const [header, firstRow] = csv.replace(/^\uFEFF/, '').split('\n');
    expect(header).toMatch(/^"ID do Pedido","Empresa","Status","Valor Total"/);
    expect(firstRow).toMatch(
      /^"abc12345-6789-0000-1111-222233334444","Buyer Corp","Entregue","5000"/
    );
    click.mockRestore();
  });

  it('shows empty state when no orders', async () => {
    mockAdminRequest.mockResolvedValue({
      data: { ...mockTransactionData, orders: [], totalOrders: 0 },
    });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Nenhuma transação encontrada')).toBeInTheDocument();
    });
  });

  it('changes status filter select', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Filtros')).toBeInTheDocument();
    });

    const statusSelect = screen.getByRole('combobox');
    fireEvent.mouseDown(statusSelect);

    const processingOption = await screen.findByRole('option', { name: 'Em processamento' });
    fireEvent.click(processingOption);

    // Verify the select now shows the selected value (Em processamento not already in table)
    expect(screen.getAllByText('Em processamento').length).toBeGreaterThan(0);
  });

  it('changes date range filter inputs', async () => {
    mockAdminRequest.mockResolvedValue({ data: mockTransactionData });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByLabelText('Data Inicial')).toBeInTheDocument();
    });

    const startDateInput = screen.getByLabelText('Data Inicial');
    fireEvent.change(startDateInput, { target: { value: '2026-01-01' } });

    const endDateInput = screen.getByLabelText('Data Final');
    fireEvent.change(endDateInput, { target: { value: '2026-03-31' } });

    expect(startDateInput).toHaveValue('2026-01-01');
    expect(endDateInput).toHaveValue('2026-03-31');
  });

  it('covers processing and shipped status colors via order detail', async () => {
    const dataWithAllStatuses = {
      ...mockTransactionData,
      orders: [
        { ...mockTransactionData.orders[0], status: 'processing' },
        { ...mockTransactionData.orders[1], status: 'shipped' },
      ],
    };
    mockAdminRequest.mockResolvedValue({ data: dataWithAllStatuses });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Em processamento')).toBeInTheDocument();
      expect(screen.getByText('Enviado')).toBeInTheDocument();
    });
  });

  it('covers cancelled status label', async () => {
    const dataWithCancelled = {
      ...mockTransactionData,
      orders: [{ ...mockTransactionData.orders[0], status: 'cancelled' }],
    };
    mockAdminRequest.mockResolvedValue({ data: dataWithCancelled });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      expect(screen.getByText('Cancelado')).toBeInTheDocument();
    });
  });

  it('covers default status color for unknown status', async () => {
    const dataWithUnknown = {
      ...mockTransactionData,
      orders: [{ ...mockTransactionData.orders[0], status: 'unknown_status' }],
    };
    mockAdminRequest.mockResolvedValue({ data: dataWithUnknown });
    render(<AdminTransactionMonitoringPage />);

    await waitFor(() => {
      // getStatusLabel returns the status as-is for unknown, getStatusColor returns 'default'
      expect(screen.getByText('unknown_status')).toBeInTheDocument();
    });
  });
});
