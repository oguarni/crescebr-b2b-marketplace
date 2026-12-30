import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Button,
  Chip,
  Grid,
  Divider,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  ArrowBack,
  Visibility,
  Schedule,
  CheckCircle,
  Cancel,
  HourglassEmpty,
  ShoppingCart,
} from '@mui/icons-material';
import { ordersService } from '../services/ordersService';
import { useDateFormat } from '../hooks/useDateFormat';
import { getStatusColor, translateStatus } from '../utils/quotationStatus';
import { useAuth } from '../contexts/AuthContext';
import { useQuotations } from '../hooks';
import toast from 'react-hot-toast';
import { useT } from '../contexts/LanguageContext';
import { ProductThumbnail } from '../components/ProductThumbnail';

const MyQuotationsPage: React.FC = () => {
  const t = useT();
  const formatDate = useDateFormat();
  const [creatingOrder, setCreatingOrder] = useState<number | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { quotations, loading, error: quotationsError } = useQuotations();

  useEffect(() => {
    if (quotationsError) toast.error(quotationsError);
  }, [quotationsError]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <HourglassEmpty />;
      case 'processed':
        return <Schedule />;
      case 'completed':
        return <CheckCircle />;
      case 'rejected':
        return <Cancel />;
      default:
        return undefined;
    }
  };

  const handleCreateOrder = async (quotationId: number) => {
    setCreatingOrder(quotationId);
    try {
      await ordersService.createOrderFromQuotation({ quotationId });
      toast.success(t('quotationDetail.createOrderSuccess'));
      navigate('/my-orders');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : t('quotationDetail.createOrderError');
      toast.error(errorMessage);
    } finally {
      setCreatingOrder(null);
    }
  };

  if (user?.role !== 'customer') {
    return (
      <Container maxWidth='md'>
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Alert severity='error' sx={{ mb: 4 }}>
            {t('access.customerOnlyQuotations')}
          </Alert>
          <Button variant='contained' component={Link} to='/' startIcon={<ArrowBack />}>
            {t('common.backHome')}
          </Button>
        </Box>
      </Container>
    );
  }

  if (loading) {
    return (
      <Container maxWidth='md'>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (quotations.length === 0) {
    return (
      <Container maxWidth='md'>
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography variant='h4' component='h1' gutterBottom>
            {t('myQuotations.emptyTitle')}
          </Typography>
          <Typography variant='body1' color='text.secondary' sx={{ mb: 4 }}>
            {t('myQuotations.emptySubtitle')}
          </Typography>
          <Button variant='contained' component={Link} to='/' startIcon={<ArrowBack />}>
            {t('common.browseProducts')}
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth='lg'>
      <Box sx={{ mb: 4 }}>
        <Typography variant='h4' component='h1' gutterBottom>
          {t('myQuotations.title')}
        </Typography>
        <Typography variant='body1' color='text.secondary'>
          {quotations.length === 1
            ? t('myQuotations.countFoundOne')
            : t('myQuotations.countFound', { count: quotations.length })}
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {quotations.map(quotation => (
          <Grid size={{ xs: 12 }} key={quotation.id}>
            <Card>
              <CardContent>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    mb: 2,
                  }}
                >
                  <Box>
                    <Typography variant='h6' gutterBottom>
                      {t('myQuotations.quotationLabel', { id: quotation.id })}
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                      {t('myQuotations.requestedOn', {
                        date: quotation.createdAt
                          ? formatDate.date(quotation.createdAt)
                          : t('common.notAvailable'),
                      })}
                    </Typography>
                  </Box>
                  <Chip
                    icon={getStatusIcon(quotation.status)}
                    label={translateStatus(t, quotation.status)}
                    color={getStatusColor(quotation.status)}
                  />
                </Box>

                <Divider sx={{ my: 2 }} />

                <Typography variant='subtitle2' gutterBottom>
                  {t('myQuotations.itemsLabel')}
                </Typography>
                <Grid container spacing={2} sx={{ mb: 2 }}>
                  {quotation.items.slice(0, 3).map((item, index) => (
                    <Grid size={{ xs: 12, sm: 4 }} key={index}>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <ProductThumbnail product={item.product} size={40} sx={{ mr: 1 }} />
                        <Box>
                          <Typography variant='body2' fontWeight='medium'>
                            {item.product.name}
                          </Typography>
                          <Typography variant='caption' color='text.secondary'>
                            {t('common.quantityShort', { count: item.quantity })}
                          </Typography>
                        </Box>
                      </Box>
                    </Grid>
                  ))}
                  {quotation.items.length > 3 && (
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant='body2' color='text.secondary'>
                        {quotation.items.length === 4
                          ? t('myQuotations.moreItemsOne')
                          : t('myQuotations.moreItems', { count: quotation.items.length - 3 })}
                      </Typography>
                    </Grid>
                  )}
                </Grid>

                {quotation.adminNotes && (
                  <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                    <Typography variant='subtitle2' gutterBottom>
                      {t('myQuotations.adminNotesLabel')}
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                      {quotation.adminNotes}
                    </Typography>
                  </Box>
                )}

                <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                  <Button
                    variant='outlined'
                    startIcon={<Visibility />}
                    component={Link}
                    to={`/quotations/${quotation.id}`}
                  >
                    {t('myQuotations.viewDetails')}
                  </Button>
                  {quotation.status === 'processed' && (
                    <Button
                      variant='contained'
                      color='success'
                      startIcon={
                        creatingOrder === quotation.id ? (
                          <CircularProgress size={20} color='inherit' />
                        ) : (
                          <ShoppingCart />
                        )
                      }
                      onClick={() => handleCreateOrder(quotation.id)}
                      disabled={creatingOrder !== null}
                    >
                      {creatingOrder === quotation.id
                        ? t('quotationDetail.creatingOrder')
                        : t('quotationDetail.createOrder')}
                    </Button>
                  )}
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Box sx={{ mt: 4, textAlign: 'center' }}>
        <Button variant='outlined' component={Link} to='/' startIcon={<ArrowBack />}>
          {t('myQuotations.continueBrowsing')}
        </Button>
      </Box>
    </Container>
  );
};

export default MyQuotationsPage;
