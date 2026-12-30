import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Typography,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  Alert,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { Add, Edit, Delete, Save, Cancel } from '@mui/icons-material';
import { Product } from '@shared/types';
import { productsService } from '../services/productsService';
import toast from 'react-hot-toast';
import { useT } from '../contexts/LanguageContext';
import { ProductThumbnail } from '../components/ProductThumbnail';
import { browserLogger } from '../utils/browserLogger';
import { optimizeImageUrl } from '../utils/imageUrl';
import { formatBRL } from '../utils/currency';
import { categoryLabel } from '../utils/catalogLabels';

interface ProductFormData {
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  category: string;
}

// Menu values. Stored names carry a prefix, so none can equal the action entry.
const NEW_CATEGORY = 'new';
const STORED_CATEGORY = 'stored:';

const AdminProductsPage: React.FC = () => {
  const t = useT();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormData>({
    name: '',
    description: '',
    price: '',
    imageUrl: '',
    category: '',
  });
  const [formLoading, setFormLoading] = useState(false);
  // Kept apart from the category itself: the name field used to be shown only
  // while the category equalled the menu entry, so the first letter typed hid it.
  const [addingCategory, setAddingCategory] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await productsService.getAllProducts({ limit: 100 });
      setProducts(response.products);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t('adminProducts.loadError');
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [t]);

  const loadCategories = useCallback(async () => {
    try {
      const categoriesData = await productsService.getCategories();
      setCategories(categoriesData);
    } catch (err) {
      browserLogger.error('Failed to load categories', { error: err });
    }
  }, []);

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, [loadProducts, loadCategories]);

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      price: '',
      imageUrl: '',
      category: '',
    });
    setEditingProduct(null);
    setAddingCategory(false);
  };

  const handleOpenDialog = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setAddingCategory(false);
      setFormData({
        name: product.name,
        description: product.description,
        price: product.price.toString(),
        imageUrl: product.imageUrl,
        category: product.category,
      });
    } else {
      resetForm();
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    resetForm();
  };

  const handleFormSubmit = async () => {
    if (
      !formData.name ||
      !formData.description ||
      !formData.price ||
      !formData.imageUrl ||
      !formData.category
    ) {
      toast.error(t('adminProducts.toast.allFieldsRequired'));
      return;
    }

    const price = parseFloat(formData.price);
    if (isNaN(price) || price <= 0) {
      toast.error(t('adminProducts.toast.invalidPrice'));
      return;
    }

    setFormLoading(true);
    try {
      const productData = {
        name: formData.name,
        description: formData.description,
        price,
        imageUrl: formData.imageUrl,
        category: formData.category,
      };

      if (editingProduct) {
        await productsService.updateProduct(editingProduct.id, productData);
        toast.success(t('adminProducts.toast.updated'));
      } else {
        await productsService.createProduct({
          ...productData,
          supplierId: 0,
          unitPrice: price,
          minimumOrderQuantity: 1,
          leadTime: 7,
          availability: 'in_stock',
          specifications: {},
          tierPricing: [],
        });
        toast.success(t('adminProducts.toast.created'));
      }

      handleCloseDialog();
      loadProducts();
      loadCategories();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t('adminProducts.toast.saveError');
      toast.error(errorMessage);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(t('adminProducts.confirmDelete', { name: product.name }))) {
      return;
    }

    try {
      await productsService.deleteProduct(product.id);
      toast.success(t('adminProducts.toast.deleted'));
      loadProducts();
      loadCategories();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : t('adminProducts.toast.deleteError');
      toast.error(errorMessage);
    }
  };

  return (
    <Container maxWidth='lg'>
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant='h4' component='h1'>
            {t('adminProducts.title')}
          </Typography>
          <Button variant='contained' startIcon={<Add />} onClick={() => handleOpenDialog()}>
            {t('adminProducts.create')}
          </Button>
        </Box>
        <Typography variant='body1' color='text.secondary'>
          {t('adminProducts.subtitle')}
        </Typography>
      </Box>

      {error && (
        <Alert severity='error' sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box display='flex' justifyContent='center' py={4}>
          <CircularProgress />
        </Box>
      ) : (
        <Card>
          <CardContent>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                      {t('adminProducts.imageColumn')}
                    </TableCell>
                    <TableCell>{t('adminProducts.nameColumn')}</TableCell>
                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                      {t('adminProducts.categoryColumn')}
                    </TableCell>
                    <TableCell>{t('adminProducts.priceColumn')}</TableCell>
                    <TableCell>{t('common.actions')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {products.map(product => (
                    <TableRow key={product.id}>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                        <ProductThumbnail product={product} size={50} />
                      </TableCell>
                      <TableCell>
                        <Typography variant='subtitle2'>{product.name}</Typography>
                        <Typography
                          variant='body2'
                          color='text.secondary'
                          sx={{ display: { xs: 'none', sm: 'block' } }}
                          noWrap
                        >
                          {product.description.length > 50
                            ? `${product.description.substring(0, 50)}...`
                            : product.description}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                        <Chip label={categoryLabel(t, product.category)} size='small' />
                      </TableCell>
                      <TableCell>
                        <Typography variant='subtitle2' color='primary'>
                          {formatBRL(product.price)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <IconButton
                            size='small'
                            onClick={() => handleOpenDialog(product)}
                            title={t('adminProducts.edit')}
                            aria-label={t('adminProducts.editAria', { name: product.name })}
                          >
                            <Edit />
                          </IconButton>
                          <IconButton
                            size='small'
                            color='error'
                            onClick={() => handleDeleteProduct(product)}
                            title={t('adminProducts.delete')}
                            aria-label={t('adminProducts.deleteAria', { name: product.name })}
                          >
                            <Delete />
                          </IconButton>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {products.length === 0 && (
              <Box textAlign='center' py={4}>
                <Typography variant='body1' color='text.secondary'>
                  {t('adminProducts.empty')}
                </Typography>
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {/* Product Form Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth='md' fullWidth>
        <DialogTitle>
          {editingProduct ? t('adminProducts.editTitle') : t('adminProducts.create')}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label={t('adminProducts.productName')}
                value={formData.name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, name: e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label={t('adminProducts.descriptionLabel')}
                multiline
                rows={3}
                value={formData.description}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                label={t('adminProducts.priceLabel')}
                type='number'
                inputProps={{ min: 0, step: 0.01 }}
                value={formData.price}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, price: e.target.value })
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl fullWidth>
                <InputLabel id='product-category-label'>
                  {t('adminProducts.categoryColumn')}
                </InputLabel>
                <Select
                  labelId='product-category-label'
                  value={
                    addingCategory
                      ? NEW_CATEGORY
                      : formData.category && `${STORED_CATEGORY}${formData.category}`
                  }
                  label={t('adminProducts.categoryColumn')}
                  onChange={e => {
                    const isNew = e.target.value === NEW_CATEGORY;
                    setAddingCategory(isNew);
                    setFormData({
                      ...formData,
                      category: isNew ? '' : e.target.value.slice(STORED_CATEGORY.length),
                    });
                  }}
                >
                  {categories.map(category => (
                    <MenuItem key={category} value={`${STORED_CATEGORY}${category}`}>
                      {categoryLabel(t, category)}
                    </MenuItem>
                  ))}
                  <MenuItem value={NEW_CATEGORY}>
                    <em>{t('adminProducts.newCategory')}</em>
                  </MenuItem>
                </Select>
              </FormControl>
            </Grid>
            {addingCategory && (
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  label={t('adminProducts.newCategoryName')}
                  value={formData.category}
                  placeholder={t('adminProducts.newCategoryPlaceholder')}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                />
              </Grid>
            )}
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                label={t('adminProducts.imageUrl')}
                value={formData.imageUrl}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setFormData({ ...formData, imageUrl: e.target.value })
                }
                placeholder='https://exemplo.com/imagem.jpg'
              />
            </Grid>
            {formData.imageUrl && (
              <Grid size={{ xs: 12 }}>
                <Box sx={{ textAlign: 'center' }}>
                  <img
                    src={optimizeImageUrl(formData.imageUrl, { width: 400 })}
                    alt={t('adminProducts.imagePreview')}
                    style={{
                      maxWidth: '200px',
                      maxHeight: '200px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                    }}
                    onError={e => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </Box>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog} startIcon={<Cancel />}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleFormSubmit}
            variant='contained'
            startIcon={<Save />}
            disabled={formLoading}
          >
            {formLoading ? <CircularProgress size={20} /> : t('common.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminProductsPage;
