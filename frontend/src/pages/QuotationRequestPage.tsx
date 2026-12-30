import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Grid,
  Button,
  IconButton,
  Divider,
  Alert,
  CircularProgress,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tooltip,
} from '@mui/material';
import { Remove, Add, Delete, Send, ArrowBack, Info, TrendingDown } from '@mui/icons-material';
import { useQuotationRequest } from '../contexts/QuotationContext';
import { useAuth } from '../contexts/AuthContext';
import { quotationsService } from '../services/quotationsService';
import { getOrderStep } from '../utils/orderQuantity';
import { categoryLabel } from '../utils/catalogLabels';
import toast from 'react-hot-toast';
import { useLanguage, useT } from '../contexts/LanguageContext';
import { QuantityField } from '../components/QuantityField';
import { ProductThumbnail } from '../components/ProductThumbnail';
import { formatBRL, formatPercent } from '../utils/currency';
import { browserLogger } from '../utils/browserLogger';

interface QuoteCalculation {
  productId: number;
  basePrice: number;
  quantity: number;
  tierDiscount: number;
  unitPriceAfterDiscount: number;
  subtotal: number;
  savings: number;
  appliedTier: {
    minQuantity: number;
    maxQuantity: number | null;
    discount: number;
  } | null;
}

interface QuoteComparisonResult {
  items: QuoteCalculation[];
  totalSubtotal: number;
  totalShipping: number;
  totalTax: number;
  /** The rate the API priced the tax with, from the admin-editable settings. */
  taxRate: number;
  totalSavings: number;
  grandTotal: number;
}

const QuotationRequestPage: React.FC = () => {
  const t = useT();
  const { language } = useLanguage();
  const { items, totalItems, updateQuantity, removeItem, clearRequest } = useQuotationRequest();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [priceCalculations, setPriceCalculations] = useState<QuoteComparisonResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [pricingFailed, setPricingFailed] = useState(false);

  useEffect(() => {
    // Shown prices must match the quantities beside them: the last estimate goes
    // away as soon as they change, and an answer to an older request is ignored.
    let current = true;
    setPriceCalculations(null);
    setPricingFailed(false);
    // The pricing API needs an account; a visitor sees list prices until signing in.
    const canPrice = items.length > 0 && isAuthenticated;
    setIsCalculating(canPrice);
    if (!canPrice) return;

    quotationsService
      .calculateQuote(items.map(({ productId, quantity }) => ({ productId, quantity })))
      .then(response => {
        if (current) setPriceCalculations(response.calculations);
      })
      .catch(error => {
        browserLogger.error('Failed to calculate pricing', { error });
        if (current) setPricingFailed(true);
      })
      .finally(() => {
        if (current) setIsCalculating(false);
      });

    return () => {
      current = false;
    };
  }, [items, isAuthenticated]);

  const decreaseQuantity = (itemId: number, quantity: number, step: number) => {
    const next = quantity - step;
    // An offer can start between multiples (12 with a minimum of 10); one step
    // down stops at the minimum, and only a step down from there removes the item.
    if (next > 0) updateQuantity(itemId, Math.max(next, step));
    else removeItem(itemId);
  };

  const getItemCalculation = (productId: number): QuoteCalculation | null => {
    return priceCalculations?.items.find(calc => calc.productId === productId) || null;
  };

  const handleSubmitQuotationRequest = async () => {
    if (user?.role !== 'customer') {
      toast.error(t('quotationRequest.toast.customersOnly'));
      return;
    }

    if (items.length === 0) {
      toast.error(t('quotationRequest.toast.addAtLeastOne'));
      return;
    }

    setIsSubmitting(true);
    try {
      const quotationData = {
        items: items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      };

      await quotationsService.createQuotation(quotationData);
      toast.success(t('quotationRequest.toast.success'));
      clearRequest();
      navigate('/my-quotations');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : t('quotationRequest.toast.error');
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <Container maxWidth='md'>
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography variant='h4' component='h1' gutterBottom>
            {t('quotationRequest.emptyTitle')}
          </Typography>
          <Typography variant='body1' color='text.secondary' sx={{ mb: 4 }}>
            {t('quotationRequest.emptySubtitle')}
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
          {t('quotationRequest.title')}
        </Typography>
        <Typography variant='body1' color='text.secondary'>
          {totalItems === 1
            ? t('quotationRequest.itemCountOne', { count: totalItems })
            : t('quotationRequest.itemCountOther', { count: totalItems })}
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Quotation Items */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Card>
            <CardContent>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 2,
                }}
              >
                <Typography variant='h6'>{t('quotationRequest.itemsTitle')}</Typography>
                {priceCalculations && priceCalculations.totalSavings > 0 && (
                  <Tooltip title={t('quotationRequest.savingsTooltip')}>
                    <Chip
                      icon={<TrendingDown />}
                      label={t('quotationRequest.savingsChip', {
                        amount: formatBRL(priceCalculations.totalSavings),
                      })}
                      color='success'
                      variant='outlined'
                    />
                  </Tooltip>
                )}
              </Box>
              {items.map((item, index) => {
                // Step the quantity in whole multiples of the product's MOQ.
                const step = getOrderStep(item.product);
                return (
                  <React.Fragment key={item.id}>
                    <Box
                      sx={{
                        display: 'flex',
                        flexWrap: { xs: 'wrap', sm: 'nowrap' },
                        py: 2,
                        alignItems: { xs: 'flex-start', sm: 'center' },
                        gap: { xs: 1.5, sm: 0 },
                      }}
                    >
                      <ProductThumbnail product={item.product} size={64} sx={{ mr: { sm: 2 } }} />

                      <Box sx={{ flex: { xs: '1 1 0', sm: '1 1 auto' }, minWidth: 0 }}>
                        <Typography
                          variant='h6'
                          gutterBottom
                          sx={{
                            fontSize: { xs: '1rem', sm: '1.125rem' },
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {item.product.name}
                        </Typography>
                        <Typography variant='body2' color='text.secondary' gutterBottom>
                          {item.product.description.length > 100
                            ? `${item.product.description.substring(0, 100)}...`
                            : item.product.description}
                        </Typography>
                        <Typography variant='body2' color='text.secondary'>
                          {t('common.categoryValue', {
                            category: categoryLabel(t, item.product.category),
                          })}
                        </Typography>
                        {(() => {
                          const calculation = getItemCalculation(item.productId);
                          return (
                            <Box sx={{ mt: 1 }}>
                              <Typography variant='body2' color='text.secondary'>
                                {t('quotationRequest.basePrice')} {formatBRL(item.product.price)}
                              </Typography>
                              {calculation && (
                                <>
                                  {calculation.tierDiscount > 0 && (
                                    <Box
                                      sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1,
                                        mt: 0.5,
                                      }}
                                    >
                                      <Chip
                                        icon={<TrendingDown />}
                                        label={t('quotationRequest.tierDiscount', {
                                          percent: formatPercent(
                                            calculation.tierDiscount,
                                            language
                                          ),
                                        })}
                                        color='success'
                                        size='small'
                                      />
                                      <Typography variant='caption' color='text.secondary'>
                                        {t('quotationRequest.volumeDiscount')}
                                      </Typography>
                                    </Box>
                                  )}
                                  <Typography
                                    variant='body2'
                                    color='primary'
                                    sx={{ fontWeight: 'bold', mt: 0.5 }}
                                  >
                                    {t('quotationRequest.unitPrice')}{' '}
                                    {formatBRL(calculation.unitPriceAfterDiscount)}
                                  </Typography>
                                  <Typography
                                    variant='body2'
                                    color='success.main'
                                    sx={{ fontWeight: 'medium' }}
                                  >
                                    {t('quotationRequest.subtotalLabel')}{' '}
                                    {formatBRL(calculation.subtotal)}
                                  </Typography>
                                  {calculation.savings > 0 && (
                                    <Typography variant='caption' color='success.main'>
                                      {t('quotationRequest.savingsLabel')}{' '}
                                      {formatBRL(calculation.savings)}
                                    </Typography>
                                  )}
                                </>
                              )}
                              {isCalculating && (
                                <Box
                                  sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}
                                >
                                  <CircularProgress size={16} />
                                  <Typography variant='caption'>
                                    {t('quotationRequest.calculating')}
                                  </Typography>
                                </Box>
                              )}
                            </Box>
                          );
                        })()}
                      </Box>

                      <Box
                        sx={{
                          display: 'flex',
                          flexDirection: { xs: 'row', sm: 'column' },
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: { xs: 'space-between', sm: 'center' },
                          width: { xs: '100%', sm: 'auto' },
                          columnGap: 1,
                          ml: { sm: 2 },
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: { sm: 1 } }}>
                          <IconButton
                            size='small'
                            onClick={() => decreaseQuantity(item.id, item.quantity, step)}
                            aria-label={t('quotationRequest.decreaseAria', {
                              product: item.product.name,
                            })}
                          >
                            <Remove />
                          </IconButton>
                          <QuantityField
                            value={item.quantity}
                            step={step}
                            label={t('quotationRequest.quantityAria', {
                              product: item.product.name,
                            })}
                            onCommit={quantity => updateQuantity(item.id, quantity)}
                          />
                          <IconButton
                            size='small'
                            onClick={() => updateQuantity(item.id, item.quantity + step)}
                            aria-label={t('quotationRequest.increaseAria', {
                              product: item.product.name,
                            })}
                          >
                            <Add />
                          </IconButton>
                        </Box>

                        <Typography
                          variant='body2'
                          color='text.secondary'
                          sx={{
                            mb: { sm: step > 1 ? 0.5 : 2 },
                            order: { xs: 3, sm: 0 },
                            flexBasis: { xs: '100%', sm: 'auto' },
                          }}
                        >
                          {item.quantity === 1
                            ? t('quotationRequest.unitsOne')
                            : t('quotationRequest.unitsOther', { count: item.quantity })}
                        </Typography>
                        {step > 1 && (
                          <Typography
                            variant='caption'
                            color='text.secondary'
                            sx={{
                              mb: { sm: 2 },
                              order: { xs: 4, sm: 0 },
                              flexBasis: { xs: '100%', sm: 'auto' },
                            }}
                          >
                            {t('quotationRequest.minimumOrder', { step })}
                          </Typography>
                        )}

                        <IconButton
                          color='error'
                          onClick={() => removeItem(item.id)}
                          aria-label={t('quotationRequest.removeAria', {
                            product: item.product.name,
                          })}
                        >
                          <Delete />
                        </IconButton>
                      </Box>
                    </Box>
                    {index < items.length - 1 && <Divider />}
                  </React.Fragment>
                );
              })}
            </CardContent>
          </Card>

          <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <Button variant='outlined' component={Link} to='/' startIcon={<ArrowBack />}>
              {t('quotationRequest.continueBrowsing')}
            </Button>
            <Button variant='outlined' color='error' onClick={clearRequest} startIcon={<Delete />}>
              {t('quotationRequest.clearRequest')}
            </Button>
          </Box>
        </Grid>

        {/* Quotation Summary */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card>
            <CardContent>
              <Typography variant='h6' gutterBottom>
                {t('quotationRequest.summaryTitle')}
              </Typography>

              {priceCalculations && (
                <Box sx={{ py: 2 }}>
                  <TableContainer component={Paper} variant='outlined' sx={{ mb: 2 }}>
                    <Table size='small'>
                      <TableHead>
                        <TableRow>
                          <TableCell>
                            <Typography variant='caption'>
                              {t('quotationRequest.metrics')}
                            </Typography>
                          </TableCell>
                          <TableCell align='right'>
                            <Typography variant='caption'>
                              {t('quotationRequest.values')}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        <TableRow>
                          <TableCell>{t('quotationRequest.totalItems')}</TableCell>
                          <TableCell align='right'>
                            <strong>{totalItems}</strong>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell>{t('quotationRequest.subtotal')}</TableCell>
                          <TableCell align='right'>
                            {formatBRL(priceCalculations.totalSubtotal)}
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell>{t('quotationRequest.estimatedShipping')}</TableCell>
                          <TableCell align='right'>
                            {formatBRL(priceCalculations.totalShipping)}
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell>
                            {t('quotationRequest.estimatedTax', {
                              rate: formatPercent(priceCalculations.taxRate, language),
                            })}
                          </TableCell>
                          <TableCell align='right'>
                            {formatBRL(priceCalculations.totalTax)}
                          </TableCell>
                        </TableRow>
                        {priceCalculations.totalSavings > 0 && (
                          <TableRow>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <TrendingDown color='success' fontSize='small' />
                                {t('quotationRequest.totalSavings')}
                              </Box>
                            </TableCell>
                            <TableCell align='right'>
                              <Typography color='success.main' fontWeight='bold'>
                                {formatBRL(priceCalculations.totalSavings)}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        )}
                        <TableRow>
                          <TableCell>
                            <strong>{t('quotationRequest.estimatedTotal')}</strong>
                          </TableCell>
                          <TableCell align='right'>
                            <Typography variant='h6' color='primary.main'>
                              {formatBRL(priceCalculations.grandTotal)}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Alert severity='info' icon={<Info />} sx={{ mb: 2 }}>
                    <Typography variant='body2'>
                      <strong>{t('quotationRequest.volumeDiscountTitle')}</strong>
                      <br />
                      {t('quotationRequest.volumeDiscountBody')}
                    </Typography>
                  </Alert>
                </Box>
              )}

              {!priceCalculations && items.length > 0 && (
                <Box sx={{ py: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                    <Typography>{t('quotationRequest.totalItems')}</Typography>
                    <Typography fontWeight='medium'>{totalItems}</Typography>
                  </Box>
                  {isCalculating && (
                    <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                      * {t('quotationRequest.calculatingVolume')}
                    </Typography>
                  )}
                </Box>
              )}

              {pricingFailed && (
                <Alert severity='warning'>{t('quotationDetail.pricingError')}</Alert>
              )}

              <Divider sx={{ my: 2 }} />

              {!isAuthenticated && (
                <Alert
                  severity='info'
                  sx={{ mb: 2 }}
                  action={
                    <Button
                      color='inherit'
                      size='small'
                      component={Link}
                      to='/login'
                      state={{ from: { pathname: '/quotation-request' } }}
                    >
                      {t('nav.login')}
                    </Button>
                  }
                >
                  {t('quotationRequest.loginToSubmit')}
                </Alert>
              )}

              {isAuthenticated && user?.role !== 'customer' && (
                <Alert severity='warning' sx={{ mb: 2 }}>
                  {t('quotationRequest.customersOnly')}
                </Alert>
              )}

              <Button
                variant='contained'
                fullWidth
                size='large'
                startIcon={isSubmitting ? <CircularProgress size={20} color='inherit' /> : <Send />}
                onClick={handleSubmitQuotationRequest}
                disabled={isSubmitting || !isAuthenticated || user?.role !== 'customer'}
              >
                {isSubmitting ? t('quotationRequest.submitting') : t('quotationRequest.submit')}
              </Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
};

export default QuotationRequestPage;
