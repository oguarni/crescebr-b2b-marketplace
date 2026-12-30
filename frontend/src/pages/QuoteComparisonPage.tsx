import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Button,
  Grid,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  CircularProgress,
  Rating,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  Compare,
  Search,
  Business,
  ExpandMore,
  ExpandLess,
  RequestQuote,
} from '@mui/icons-material';
import { SelectChangeEvent } from '@mui/material/Select';
import { quotationsService, type SupplierQuote } from '../services/quotationsService';
import { productsService } from '../services/productsService';
import { Product } from '@shared/types';
import { useProducts } from '../hooks';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useQuotationRequest } from '../contexts/QuotationContext';
import { QuantityField } from '../components/QuantityField';
import { ProductThumbnail } from '../components/ProductThumbnail';
import { usePricingPolicy } from '../hooks/usePricingPolicy';
import { categoryLabel } from '../utils/catalogLabels';
import { formatBRL, formatPercent } from '../utils/currency';
import { sectorLabel } from '../utils/companyVerification';
import type { TranslationKey } from '../locales';

const SHIPPING_LABEL_KEYS: Record<'standard' | 'express' | 'economy', TranslationKey> = {
  standard: 'quoteComparison.shippingStandard',
  express: 'quoteComparison.shippingExpress',
  economy: 'quoteComparison.shippingEconomy',
};

const QuoteComparisonPage: React.FC = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addItem } = useQuotationRequest();
  // The page is also open to administrators, who never place a request.
  const canRequestQuote = user?.role === 'customer';
  const productFilters = useMemo(() => ({ limit: 100 }), []);
  const {
    products,
    loading: loadingProducts,
    error: productsError,
  } = useProducts({
    filters: productFilters,
  });

  useEffect(() => {
    if (productsError) toast.error(t('quoteComparison.toast.productsError'));
  }, [productsError, t]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [buyerLocation, setBuyerLocation] = useState<string>('');
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express' | 'economy'>(
    'standard'
  );
  const [quotes, setQuotes] = useState<SupplierQuote[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedQuote, setExpandedQuote] = useState<number | null>(null);

  const handleCompareQuotes = async () => {
    if (!selectedProduct) {
      toast.error(t('quoteComparison.toast.selectProduct'));
      return;
    }

    if (selectedProduct.minimumOrderQuantity && quantity < selectedProduct.minimumOrderQuantity) {
      toast.error(
        t('quoteComparison.toast.minQuantity', {
          quantity: selectedProduct.minimumOrderQuantity,
        })
      );
      return;
    }

    discardQuotes();
    setLoading(true);
    try {
      const response = await quotationsService.compareSupplierQuotes({
        productId: selectedProduct.id,
        quantity,
        buyerLocation: buyerLocation || undefined,
        shippingMethod,
      });

      setQuotes(response.quotes);

      if (response.quotes.length === 0) {
        toast(t('quoteComparison.toast.noSuppliers'));
      } else {
        toast.success(
          response.quotes.length === 1
            ? t('quoteComparison.toast.foundOne')
            : t('quoteComparison.toast.found', { count: response.quotes.length })
        );
      }
    } catch (_error) {
      toast.error(t('quoteComparison.toast.loadError'));
    } finally {
      setLoading(false);
    }
  };

  // Delivery times come from the admin-editable settings, so the label always
  // states the time the quote was priced with.
  const policy = usePricingPolicy();

  const getShippingMethodLabel = (method: 'standard' | 'express' | 'economy') => {
    const name = t(SHIPPING_LABEL_KEYS[method]);
    const days = policy?.shippingMethods[method].deliveryDays;
    return days ? t('quoteComparison.shippingWithDays', { name, days }) : name;
  };

  const tierLabel = (tier: { minQuantity: number; maxQuantity: number | null }) =>
    tier.maxQuantity
      ? t('productDetail.tierRange', { min: tier.minQuantity, max: tier.maxQuantity })
      : t('productDetail.tierFrom', { min: tier.minQuantity });

  // One request at a time. Bumping the id makes a pending one stale, so it can no
  // longer add or navigate after the buyer edits the criteria, leaves or signs out.
  const requestId = useRef(0);
  const [requesting, setRequesting] = useState(false);
  const cancelRequest = () => {
    requestId.current += 1;
    setRequesting(false);
  };
  useEffect(
    () => () => {
      requestId.current += 1;
    },
    [user?.id]
  );

  /** Offers belong to the criteria they were priced with, so an edit discards them. */
  const discardQuotes = () => {
    cancelRequest();
    setQuotes([]);
    setExpandedQuote(null);
  };

  /** Adds the offered product, in the amount the offer was priced for, to the buyer's request. */
  const handleRequestQuote = async (quote: NonNullable<SupplierQuote['quote']>) => {
    const id = ++requestId.current;
    setRequesting(true);
    try {
      // Offers cover the whole category, which can go past the products listed above.
      const product =
        products.find(candidate => candidate.id === quote.productId) ??
        (await productsService.getProductById(quote.productId));
      if (id !== requestId.current) return;
      addItem(product, quote.quantity);
      navigate('/quotation-request');
    } catch {
      if (id !== requestId.current) return;
      setRequesting(false);
      toast.error(t('productDetail.loadError'));
    }
  };

  /** The API explains a refused offer in English; only a minimum order is worth detailing. */
  const quoteErrorLabel = (error: string | undefined) => {
    const minimum = error?.match(/minimum order quantity is (\d+)/i)?.[1];
    return minimum
      ? t('quoteComparison.toast.minQuantity', { quantity: minimum })
      : t('quoteComparison.quoteError');
  };

  const getBestQuote = () => {
    const validQuotes = quotes.filter(q => q.quote !== null);
    if (validQuotes.length === 0) return null;

    return validQuotes.reduce((best, current) =>
      current.quote!.total < best.quote!.total ? current : best
    );
  };

  const bestQuote = getBestQuote();

  if (loadingProducts) {
    return (
      <Container maxWidth='lg'>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            py: 8,
          }}
        >
          <CircularProgress />
          <Typography sx={{ mt: 2 }} color='text.secondary'>
            {t('quoteComparison.loadingProducts')}
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth='lg'>
      <Box sx={{ mb: 4 }}>
        <Typography variant='h4' component='h1' gutterBottom>
          {t('quoteComparison.title')}
        </Typography>
        <Typography variant='body1' color='text.secondary'>
          {t('quoteComparison.subtitle')}
        </Typography>
      </Box>

      {/* Search Form */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 4 }}>
              <FormControl fullWidth>
                <InputLabel id='comparison-product-label'>
                  {t('quoteComparison.product')}
                </InputLabel>
                <Select
                  labelId='comparison-product-label'
                  value={selectedProduct?.id || ''}
                  label={t('quoteComparison.product')}
                  onChange={e => {
                    const product = products.find(p => p.id === e.target.value);
                    discardQuotes();
                    setSelectedProduct(product || null);
                    if (product?.minimumOrderQuantity && quantity < product.minimumOrderQuantity) {
                      setQuantity(product.minimumOrderQuantity);
                    }
                  }}
                  disabled={loading}
                >
                  {products.map(product => (
                    <MenuItem key={product.id} value={product.id}>
                      {product.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12, md: 2 }}>
              <QuantityField
                form
                value={quantity}
                step={1}
                label={t('quoteComparison.quantity')}
                onCommit={next => {
                  discardQuotes();
                  setQuantity(next);
                }}
                disabled={loading}
              />
              {selectedProduct?.minimumOrderQuantity && (
                <Typography variant='caption' color='text.secondary'>
                  {t('quoteComparison.minQuantity', {
                    quantity: selectedProduct.minimumOrderQuantity,
                  })}
                </Typography>
              )}
            </Grid>

            <Grid size={{ xs: 12, md: 2 }}>
              <TextField
                fullWidth
                label={t('quoteComparison.locationLabel')}
                value={buyerLocation}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  discardQuotes();
                  setBuyerLocation(e.target.value);
                }}
                disabled={loading}
                placeholder={t('quoteComparison.locationPlaceholder')}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 2 }}>
              <FormControl fullWidth>
                <InputLabel id='comparison-shipping-label'>
                  {t('quoteComparison.shippingMethod')}
                </InputLabel>
                <Select
                  labelId='comparison-shipping-label'
                  value={shippingMethod}
                  label={t('quoteComparison.shippingMethod')}
                  disabled={loading}
                  onChange={(e: SelectChangeEvent<string>) => {
                    discardQuotes();
                    switch (e.target.value) {
                      case 'standard':
                      case 'express':
                      case 'economy':
                        setShippingMethod(e.target.value);
                        break;
                    }
                  }}
                >
                  <MenuItem value='economy'>{getShippingMethodLabel('economy')}</MenuItem>
                  <MenuItem value='standard'>{getShippingMethodLabel('standard')}</MenuItem>
                  <MenuItem value='express'>{getShippingMethodLabel('express')}</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12, md: 2 }}>
              <Button
                fullWidth
                variant='contained'
                size='large'
                startIcon={<Compare />}
                onClick={handleCompareQuotes}
                disabled={loading || !selectedProduct}
                sx={{ height: '56px' }}
              >
                {loading ? <CircularProgress size={20} /> : t('quoteComparison.compare')}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Selected Product Info */}
      {selectedProduct && (
        <Card sx={{ mb: 4 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <ProductThumbnail product={selectedProduct} size={80} />
              <Box sx={{ flex: 1 }}>
                <Typography variant='h6'>{selectedProduct.name}</Typography>
                <Typography variant='body2' color='text.secondary' sx={{ mb: 1 }}>
                  {selectedProduct.description}
                </Typography>
                <Chip label={categoryLabel(t, selectedProduct.category)} size='small' />
                {selectedProduct.minimumOrderQuantity && (
                  <Chip
                    label={`MOQ: ${selectedProduct.minimumOrderQuantity}`}
                    size='small'
                    sx={{ ml: 1 }}
                    color='info'
                  />
                )}
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant='h6' color='primary'>
                  {formatBRL(selectedProduct.price)}
                </Typography>
                <Typography variant='caption' color='text.secondary'>
                  {t('quoteComparison.basePrice')}
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Quote Results */}
      {quotes.length > 0 && (
        <>
          {/* Summary */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant='h6' gutterBottom>
                {t('quoteComparison.summaryTitle')}
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant='h4' color='primary'>
                      {quotes.filter(q => q.quote !== null).length}
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                      {t('quoteComparison.validQuotes')}
                    </Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant='h4' color='success.main'>
                      {bestQuote ? formatBRL(bestQuote.quote!.total) : '—'}
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                      {t('quoteComparison.bestPrice')}
                    </Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant='h4' color='info.main'>
                      {bestQuote ? formatBRL(bestQuote.quote!.savings) : '—'}
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                      {t('quoteComparison.biggestSavings')}
                    </Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant='h4' color='warning.main'>
                      {getShippingMethodLabel(shippingMethod)}
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                      {t('quoteComparison.shippingMethod')}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          {/* Quotes Table */}
          <Card>
            <CardContent>
              <Typography variant='h6' gutterBottom>
                {t('quoteComparison.supplierQuotes')}
              </Typography>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('quoteComparison.supplierColumn')}</TableCell>
                      <TableCell align='center' sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        {t('quoteComparison.ratingColumn')}
                      </TableCell>
                      <TableCell align='right' sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        {t('quoteComparison.unitPriceColumn')}
                      </TableCell>
                      <TableCell align='right' sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        {t('quoteComparison.discountColumn')}
                      </TableCell>
                      <TableCell align='right' sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        {t('quoteComparison.subtotalColumn')}
                      </TableCell>
                      <TableCell align='right' sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                        {t('quoteComparison.shippingColumn')}
                      </TableCell>
                      <TableCell align='right'>{t('quoteComparison.totalColumn')}</TableCell>
                      <TableCell align='center'>{t('common.actions')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {quotes.map((supplierQuote, index) => (
                      <React.Fragment key={index}>
                        <TableRow
                          hover
                          sx={{
                            backgroundColor:
                              supplierQuote === bestQuote ? 'success.50' : 'transparent',
                            '&:hover': {
                              backgroundColor:
                                supplierQuote === bestQuote ? 'success.100' : 'grey.50',
                            },
                          }}
                        >
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Business />
                              <Box>
                                <Typography variant='subtitle2'>
                                  {supplierQuote.supplier.companyName}
                                  {supplierQuote === bestQuote && (
                                    <Chip
                                      label={t('quoteComparison.bestOffer')}
                                      size='small'
                                      color='success'
                                      sx={{ ml: 1 }}
                                    />
                                  )}
                                </Typography>
                                <Typography variant='caption' color='text.secondary'>
                                  {supplierQuote.supplier.industrySector
                                    ? sectorLabel(t, supplierQuote.supplier.industrySector)
                                    : ''}
                                </Typography>
                              </Box>
                            </Box>
                          </TableCell>

                          <TableCell
                            align='center'
                            sx={{ display: { xs: 'none', md: 'table-cell' } }}
                          >
                            {supplierQuote.supplier.averageRating ? (
                              <Box
                                sx={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 0.5,
                                }}
                              >
                                <Rating
                                  value={supplierQuote.supplier.averageRating}
                                  readOnly
                                  size='small'
                                />
                                <Typography variant='caption' color='text.secondary'>
                                  ({supplierQuote.supplier.totalRatings})
                                </Typography>
                              </Box>
                            ) : (
                              <Typography variant='caption' color='text.secondary'>
                                {t('quoteComparison.noRatings')}
                              </Typography>
                            )}
                          </TableCell>

                          {supplierQuote.quote ? (
                            <>
                              <TableCell
                                align='right'
                                sx={{ display: { xs: 'none', md: 'table-cell' } }}
                              >
                                {formatBRL(supplierQuote.quote.unitPriceAfterDiscount)}
                              </TableCell>
                              <TableCell
                                align='right'
                                sx={{ display: { xs: 'none', md: 'table-cell' } }}
                              >
                                <Chip
                                  label={formatPercent(supplierQuote.quote.tierDiscount, language)}
                                  size='small'
                                  color={
                                    supplierQuote.quote.tierDiscount > 0 ? 'success' : 'default'
                                  }
                                />
                              </TableCell>
                              <TableCell
                                align='right'
                                sx={{ display: { xs: 'none', md: 'table-cell' } }}
                              >
                                {formatBRL(supplierQuote.quote.subtotal)}
                              </TableCell>
                              <TableCell
                                align='right'
                                sx={{ display: { xs: 'none', md: 'table-cell' } }}
                              >
                                {formatBRL(supplierQuote.quote.shippingCost)}
                              </TableCell>
                              <TableCell align='right'>
                                <Typography
                                  variant='subtitle1'
                                  fontWeight='bold'
                                  color={supplierQuote === bestQuote ? 'success.main' : 'inherit'}
                                >
                                  {formatBRL(supplierQuote.quote.total)}
                                </Typography>
                              </TableCell>
                            </>
                          ) : (
                            <>
                              <TableCell align='center' {...{ colSpan: 5 }}>
                                <Alert severity='error' sx={{ width: 'fit-content', mx: 'auto' }}>
                                  {quoteErrorLabel(supplierQuote.error)}
                                </Alert>
                              </TableCell>
                            </>
                          )}

                          <TableCell align='center'>
                            <IconButton
                              onClick={() =>
                                setExpandedQuote(expandedQuote === index ? null : index)
                              }
                              disabled={!supplierQuote.quote}
                              aria-expanded={expandedQuote === index}
                              aria-label={t('quoteComparison.showDetails', {
                                supplier: supplierQuote.supplier.companyName,
                              })}
                            >
                              {expandedQuote === index ? <ExpandLess /> : <ExpandMore />}
                            </IconButton>
                          </TableCell>
                        </TableRow>

                        {/* Expanded Details */}
                        <TableRow>
                          <TableCell {...{ colSpan: 8 }} sx={{ p: 0 }}>
                            <Collapse in={expandedQuote === index} timeout='auto' unmountOnExit>
                              {supplierQuote.quote && (
                                <Box sx={{ p: 2, backgroundColor: 'grey.50' }}>
                                  <Grid container spacing={2}>
                                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                      <Typography variant='caption' color='text.secondary'>
                                        {t('quoteComparison.basePriceTitle')}
                                      </Typography>
                                      <Typography variant='body2' fontWeight='medium'>
                                        {formatBRL(supplierQuote.quote.basePrice)}
                                      </Typography>
                                    </Grid>
                                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                      <Typography variant='caption' color='text.secondary'>
                                        {t('quoteComparison.totalSavings')}
                                      </Typography>
                                      <Typography
                                        variant='body2'
                                        fontWeight='medium'
                                        color='success.main'
                                      >
                                        {formatBRL(supplierQuote.quote.savings)}
                                      </Typography>
                                    </Grid>
                                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                      <Typography variant='caption' color='text.secondary'>
                                        {t('quoteComparison.taxes')}
                                      </Typography>
                                      <Typography variant='body2' fontWeight='medium'>
                                        {formatBRL(supplierQuote.quote.tax)}
                                      </Typography>
                                    </Grid>
                                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                      <Typography variant='caption' color='text.secondary'>
                                        {t('quoteComparison.discountTier')}
                                      </Typography>
                                      <Typography variant='body2' fontWeight='medium'>
                                        {supplierQuote.quote.appliedTier
                                          ? tierLabel(supplierQuote.quote.appliedTier)
                                          : t('quoteComparison.noTier')}
                                      </Typography>
                                    </Grid>
                                  </Grid>
                                  {canRequestQuote && (
                                    <Button
                                      variant='contained'
                                      startIcon={<RequestQuote />}
                                      size='small'
                                      disabled={requesting}
                                      onClick={() => handleRequestQuote(supplierQuote.quote!)}
                                      sx={{ mt: 2 }}
                                    >
                                      {t('quoteComparison.requestQuote')}
                                    </Button>
                                  )}
                                </Box>
                              )}
                            </Collapse>
                          </TableCell>
                        </TableRow>
                      </React.Fragment>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </>
      )}

      {/* Empty State */}
      {quotes.length === 0 && !loading && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 8 }}>
            <Search sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant='h6' color='text.secondary' gutterBottom>
              {t('quoteComparison.emptyTitle')}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {t('quoteComparison.emptySubtitle')}
            </Typography>
          </CardContent>
        </Card>
      )}
    </Container>
  );
};

export default QuoteComparisonPage;
