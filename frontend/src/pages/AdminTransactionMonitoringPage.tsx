import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Button,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  TrendingUp,
  AttachMoney,
  ShoppingCart,
  Timeline,
  Visibility,
  FileDownload,
  Refresh,
  FilterList,
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { authService } from '../services/authService';
import toast from 'react-hot-toast';
import { useLanguage } from '../contexts/LanguageContext';
import { useDateFormat } from '../hooks/useDateFormat';
import { formatBRL } from '../utils/currency';
import { ORDER_STATUSES, orderStatusLabel } from '../utils/orderStatus';
import { downloadCsv, toCsv } from '../utils/productCsv';
import { dateLocaleFor } from '../utils/supplierDashboard';
import { formatOrderNumber } from '../utils/orderNumber';

interface TransactionData {
  orders: OrderDetail[];
  totalRevenue: number;
  ordersByStatus: Record<string, number>;
  totalOrders: number;
}

interface OrderDetail {
  id: string;
  status: string;
  companyId: number;
  quotationId: number;
  totalAmount: number;
  estimatedDeliveryDate?: string;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: number;
    email: string;
    companyName: string;
    role: string;
  };
  quotation: {
    id: number;
    totalAmount: number;
    status: string;
  };
}

interface DashboardMetrics {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  averageOrderValue: number;
}

const AdminTransactionMonitoringPage: React.FC = () => {
  const { t, language } = useLanguage();
  const formatDate = useDateFormat();
  const [transactionData, setTransactionData] = useState<TransactionData | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
  const [orderDetailDialog, setOrderDetailDialog] = useState(false);

  // Filters
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });
  const [statusFilter, setStatusFilter] = useState('');

  const loadTransactionData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params: Record<string, string> = {};
      if (dateRange.startDate) params.startDate = dateRange.startDate;
      if (dateRange.endDate) params.endDate = dateRange.endDate;
      if (statusFilter) params.status = statusFilter;

      const response = (await authService.adminRequest('/admin/transactions', {
        params,
      })) as { data: TransactionData };

      setTransactionData(response.data);

      // Calculate metrics
      const data = response.data;
      const calculateMetrics = (): DashboardMetrics => {
        const totalOrders = data.totalOrders;
        const totalRevenue = data.totalRevenue;
        const pendingOrders = data.ordersByStatus.pending || 0;
        const completedOrders = data.ordersByStatus.delivered || 0;
        const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

        return {
          totalRevenue,
          totalOrders,
          pendingOrders,
          completedOrders,
          averageOrderValue,
        };
      };

      setMetrics(calculateMetrics());
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : t('transactionMonitoring.loadError');
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [dateRange, statusFilter, t]);

  useEffect(() => {
    loadTransactionData();
  }, [loadTransactionData]);

  const getStatusColor = (
    status: string
  ): 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' => {
    switch (status.toLowerCase()) {
      case 'delivered':
        return 'success';
      case 'shipped':
        return 'info';
      case 'processing':
        return 'warning';
      case 'pending':
        return 'default';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  // Generate chart data
  const generateRevenueChartData = () => {
    if (!transactionData?.orders) return [];

    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (29 - i));
      return date.toISOString().split('T')[0];
    });

    return last30Days.map(date => {
      const dayOrders = transactionData.orders.filter(
        order => order.createdAt.split('T')[0] === date
      );
      // PostgreSQL decimals arrive as text, and adding text joins it.
      const revenue = dayOrders.reduce((sum, order) => sum + Number(order.totalAmount), 0);

      return {
        // The day is a UTC date; formatting it in Brazil's time would show the day before.
        date: new Date(date).toLocaleDateString(dateLocaleFor(language), {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }),
        revenue,
        orders: dayOrders.length,
      };
    });
  };

  // Generate pie chart data for order status
  const generateStatusPieData = () => {
    if (!transactionData?.ordersByStatus) return [];

    const colors = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

    return Object.entries(transactionData.ordersByStatus).map(([status, count], index) => ({
      name: orderStatusLabel(t, status),
      value: count,
      fill: colors[index % colors.length],
    }));
  };

  const handleExportData = () => {
    if (!transactionData) return;

    const csv = toCsv(
      [
        t('transactionMonitoring.csv.orderId'),
        t('transactionMonitoring.csv.company'),
        t('transactionMonitoring.csv.status'),
        t('transactionMonitoring.csv.totalValue'),
        t('transactionMonitoring.csv.createdAt'),
        t('transactionMonitoring.csv.deliveryDate'),
        t('transactionMonitoring.csv.trackingNumber'),
      ],
      transactionData.orders.map(order => [
        order.id,
        order.user.companyName,
        orderStatusLabel(t, order.status),
        Number(order.totalAmount),
        formatDate.dateTime(order.createdAt),
        order.estimatedDeliveryDate ? formatDate.date(order.estimatedDeliveryDate) : '',
        order.trackingNumber ?? '',
      ])
    );
    downloadCsv(csv, `transacoes_${dateRange.startDate}_${dateRange.endDate}.csv`);

    toast.success(t('transactionMonitoring.exportSuccess'));
  };

  if (loading && !transactionData) {
    return (
      <Container maxWidth='lg'>
        <Box display='flex' justifyContent='center' alignItems='center' minHeight='50vh'>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  const revenueChartData = generateRevenueChartData();
  const statusPieData = generateStatusPieData();

  return (
    <Container maxWidth='lg'>
      <Box sx={{ mb: 4 }}>
        {/* Wraps rather than overflowing: the title and the two actions do not
            fit one line on a phone, and neither of them shrinks. */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 1,
            mb: 2,
          }}
        >
          <Typography variant='h4' component='h1'>
            {t('transactionMonitoring.title')}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button
              variant='outlined'
              startIcon={<Refresh />}
              onClick={loadTransactionData}
              disabled={loading}
            >
              {t('common.update')}
            </Button>
            <Button
              variant='contained'
              startIcon={<FileDownload />}
              onClick={handleExportData}
              disabled={!transactionData?.orders.length}
            >
              {t('transactionMonitoring.export')}
            </Button>
          </Box>
        </Box>
        <Typography variant='body1' color='text.secondary'>
          {t('transactionMonitoring.subtitle')}
        </Typography>
      </Box>

      {error && (
        <Alert severity='error' sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Filters */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography
            variant='h6'
            gutterBottom
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <FilterList /> {t('transactionMonitoring.filters')}
          </Typography>
          <Grid container spacing={3} alignItems='center'>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                fullWidth
                label={t('transactionMonitoring.startDate')}
                type='date'
                value={dateRange.startDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setDateRange(prev => ({ ...prev, startDate: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                fullWidth
                label={t('transactionMonitoring.endDate')}
                type='date'
                value={dateRange.endDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setDateRange(prev => ({ ...prev, endDate: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <FormControl fullWidth>
                <InputLabel id='transaction-status-label'>Status</InputLabel>
                <Select
                  labelId='transaction-status-label'
                  value={statusFilter}
                  label='Status'
                  onChange={e => setStatusFilter(e.target.value)}
                >
                  <MenuItem value=''>{t('common.all')}</MenuItem>
                  {ORDER_STATUSES.map(status => (
                    <MenuItem key={status} value={status}>
                      {orderStatusLabel(t, status)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Metrics Cards */}
      {metrics && (
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Box>
                    <Typography color='textSecondary' gutterBottom variant='body2'>
                      {t('transactionMonitoring.totalRevenue')}
                    </Typography>
                    <Typography variant='h4'>{formatBRL(metrics.totalRevenue)}</Typography>
                  </Box>
                  <AttachMoney sx={{ fontSize: 40, color: 'primary.main' }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Box>
                    <Typography color='textSecondary' gutterBottom variant='body2'>
                      {t('transactionMonitoring.totalOrders')}
                    </Typography>
                    <Typography variant='h4'>{metrics.totalOrders}</Typography>
                    <Typography variant='body2' color='text.secondary' sx={{ mt: 1 }}>
                      {metrics.pendingOrders === 1
                        ? t('transactionMonitoring.pendingOne')
                        : t('transactionMonitoring.pendingOther', { count: metrics.pendingOrders })}
                    </Typography>
                  </Box>
                  <ShoppingCart sx={{ fontSize: 40, color: 'info.main' }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Box>
                    <Typography color='textSecondary' gutterBottom variant='body2'>
                      {t('transactionMonitoring.averageOrderValue')}
                    </Typography>
                    <Typography variant='h4'>{formatBRL(metrics.averageOrderValue)}</Typography>
                    <Typography variant='body2' color='text.secondary' sx={{ mt: 1 }}>
                      {t('transactionMonitoring.perOrder')}
                    </Typography>
                  </Box>
                  <Timeline sx={{ fontSize: 40, color: 'warning.main' }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Box>
                    <Typography color='textSecondary' gutterBottom variant='body2'>
                      {t('transactionMonitoring.completionRate')}
                    </Typography>
                    <Typography variant='h4'>
                      {metrics.totalOrders > 0
                        ? Math.round((metrics.completedOrders / metrics.totalOrders) * 100)
                        : 0}
                      %
                    </Typography>
                    <Typography variant='body2' color='text.secondary' sx={{ mt: 1 }}>
                      {metrics.completedOrders === 1
                        ? t('transactionMonitoring.deliveredOne')
                        : t('transactionMonitoring.deliveredOther', {
                            count: metrics.completedOrders,
                          })}
                    </Typography>
                  </Box>
                  <TrendingUp sx={{ fontSize: 40, color: 'success.main' }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Charts */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card>
            <CardContent>
              <Typography variant='h6' gutterBottom>
                {t('transactionMonitoring.revenueLast30Days')}
              </Typography>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer width='100%' height='100%'>
                  <LineChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray='3 3' />
                    <XAxis dataKey='date' />
                    <YAxis tickFormatter={(value: number) => `R$ ${(value / 1000).toFixed(0)}k`} />
                    <Tooltip
                      formatter={(value: unknown) => [
                        formatBRL(value as number),
                        t('transactionMonitoring.revenue'),
                      ]}
                    />
                    <Line type='monotone' dataKey='revenue' stroke='#1976d2' strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Typography variant='h6' gutterBottom>
                {t('transactionMonitoring.ordersByStatus')}
              </Typography>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer width='100%' height='100%'>
                  <PieChart>
                    {/* Counts go in the legend: labels drawn outside the slices
                        were clipped at the card's edge ("nviado: 1"). */}
                    <Pie data={statusPieData} cx='50%' cy='45%' outerRadius={80} dataKey='value'>
                      {statusPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend
                      formatter={(value, entry) =>
                        `${value}: ${(entry.payload as { value?: number } | undefined)?.value ?? 0}`
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Orders Table */}
      <Card>
        <CardContent>
          <Typography variant='h6' gutterBottom>
            {t('transactionMonitoring.recentTransactions')}
          </Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>{t('transactionMonitoring.csv.orderId')}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                    {t('transactionMonitoring.csv.company')}
                  </TableCell>
                  <TableCell>{t('transactionMonitoring.csv.status')}</TableCell>
                  <TableCell align='right'>{t('transactionMonitoring.value')}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                    {t('transactionMonitoring.date')}
                  </TableCell>
                  <TableCell align='center'>{t('common.actions')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {transactionData?.orders.slice(0, 10).map(order => (
                  <TableRow key={order.id} hover>
                    <TableCell>
                      <Typography variant='body2' fontFamily='monospace'>
                        {formatOrderNumber(order.id)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Box>
                        <Typography variant='subtitle2'>{order.user.companyName}</Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {order.user.email}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={orderStatusLabel(t, order.status)}
                        size='small'
                        color={getStatusColor(order.status)}
                      />
                    </TableCell>
                    <TableCell align='right'>
                      <Typography variant='subtitle2' color='primary'>
                        {formatBRL(order.totalAmount)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                      <Typography variant='body2'>
                        {formatDate.dateTime(order.createdAt)}
                      </Typography>
                    </TableCell>
                    <TableCell align='center'>
                      <IconButton
                        size='small'
                        onClick={() => {
                          setSelectedOrder(order);
                          setOrderDetailDialog(true);
                        }}
                        title={t('transactionMonitoring.viewDetails')}
                        aria-label={t('transactionMonitoring.viewDetailsAria', {
                          order: formatOrderNumber(order.id),
                        })}
                      >
                        <Visibility />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {(!transactionData?.orders || transactionData.orders.length === 0) && (
            <Box textAlign='center' py={4}>
              <ShoppingCart sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant='h6' color='text.secondary' gutterBottom>
                {t('transactionMonitoring.emptyTitle')}
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                {t('transactionMonitoring.emptySubtitle')}
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Order Detail Dialog */}
      <Dialog
        open={orderDetailDialog}
        onClose={() => setOrderDetailDialog(false)}
        maxWidth='md'
        fullWidth
      >
        <DialogTitle>
          {t('transactionMonitoring.orderDetailsTitle', {
            order: selectedOrder ? formatOrderNumber(selectedOrder.id) : '',
          })}
        </DialogTitle>
        <DialogContent>
          {selectedOrder && (
            <Box sx={{ mt: 1 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>
                    {t('transactionMonitoring.csv.company')}
                  </Typography>
                  <Typography variant='body2' sx={{ mb: 2 }}>
                    {selectedOrder.user.companyName}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>Email</Typography>
                  <Typography variant='body2' sx={{ mb: 2 }}>
                    {selectedOrder.user.email}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>Status</Typography>
                  <Chip
                    label={orderStatusLabel(t, selectedOrder.status)}
                    size='small'
                    color={getStatusColor(selectedOrder.status)}
                    sx={{ mb: 2 }}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>
                    {t('transactionMonitoring.csv.totalValue')}
                  </Typography>
                  <Typography variant='h6' color='primary' sx={{ mb: 2 }}>
                    {formatBRL(selectedOrder.totalAmount)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>
                    {t('transactionMonitoring.createdAt')}
                  </Typography>
                  <Typography variant='body2' sx={{ mb: 2 }}>
                    {formatDate.dateTime(selectedOrder.createdAt)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>
                    {t('transactionMonitoring.estimatedDelivery')}
                  </Typography>
                  <Typography variant='body2' sx={{ mb: 2 }}>
                    {selectedOrder.estimatedDeliveryDate
                      ? formatDate.dateTime(selectedOrder.estimatedDeliveryDate)
                      : t('common.notDefined')}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>
                    {t('transactionMonitoring.trackingNumber')}
                  </Typography>
                  <Typography variant='body2' sx={{ mb: 2 }}>
                    {selectedOrder.trackingNumber || t('common.notAvailable')}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant='subtitle2'>
                    {t('transactionMonitoring.quotationId')}
                  </Typography>
                  <Typography variant='body2' sx={{ mb: 2 }}>
                    #{selectedOrder.quotationId}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOrderDetailDialog(false)}>{t('common.close')}</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminTransactionMonitoringPage;
