import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Button,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Paper,
} from '@mui/material';
import {
  ArrowBack,
  Edit,
  Visibility,
  Schedule,
  CheckCircle,
  Cancel,
  HourglassEmpty,
  Check,
  Close,
} from '@mui/icons-material';
import { Quotation } from '@shared/types';
import { quotationsService } from '../services/quotationsService';
import { useDateFormat } from '../hooks/useDateFormat';
import { getStatusColor, QUOTATION_STATUSES, translateStatus } from '../utils/quotationStatus';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { useT } from '../contexts/LanguageContext';
import { ProductThumbnail } from '../components/ProductThumbnail';

const AdminQuotationsPage: React.FC = () => {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null);
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string>('');
  const [updateNotes, setUpdateNotes] = useState<string>('');
  const [updating, setUpdating] = useState(false);
  const { user } = useAuth();
  const t = useT();
  const formatDate = useDateFormat();

  useEffect(() => {
    const fetchQuotations = async () => {
      try {
        const data = await quotationsService.getAllQuotations();
        setQuotations(data);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : t('adminQuotations.toast.loadError');
        toast.error(errorMessage);
      } finally {
        setLoading(false);
      }
    };

    if (user?.role === 'admin') {
      fetchQuotations();
    } else {
      setLoading(false);
    }
  }, [user, t]);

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

  const handleEditQuotation = (quotation: Quotation) => {
    setSelectedQuotation(quotation);
    setUpdateStatus(quotation.status);
    setUpdateNotes(quotation.adminNotes || '');
    setUpdateDialogOpen(true);
  };

  const handleUpdateQuotation = async () => {
    if (!selectedQuotation) return;

    setUpdating(true);
    try {
      const updatedQuotation = await quotationsService.updateQuotation(selectedQuotation.id, {
        status: updateStatus as 'pending' | 'processed' | 'completed' | 'rejected',
        adminNotes: updateNotes,
      });

      // Update the quotation in the list
      setQuotations(prev => prev.map(q => (q.id === selectedQuotation.id ? updatedQuotation : q)));

      toast.success(t('adminQuotations.toast.updateSuccess'));
      setUpdateDialogOpen(false);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : t('adminQuotations.toast.updateError');
      toast.error(errorMessage);
    } finally {
      setUpdating(false);
    }
  };

  const handleCloseDialog = () => {
    setUpdateDialogOpen(false);
    setSelectedQuotation(null);
    setUpdateStatus('');
    setUpdateNotes('');
  };

  const handleAcceptQuotation = async (quotation: Quotation) => {
    if (!window.confirm(t('adminQuotations.confirmAccept'))) {
      return;
    }

    try {
      const updatedQuotation = await quotationsService.updateQuotation(quotation.id, {
        status: 'completed',
        adminNotes: quotation.adminNotes || '',
      });

      setQuotations(prev => prev.map(q => (q.id === quotation.id ? updatedQuotation : q)));

      toast.success(t('adminQuotations.toast.acceptSuccess'));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : t('adminQuotations.toast.acceptError');
      toast.error(errorMessage);
    }
  };

  const handleRejectQuotation = async (quotation: Quotation) => {
    if (!window.confirm(t('adminQuotations.confirmReject'))) {
      return;
    }

    try {
      const updatedQuotation = await quotationsService.updateQuotation(quotation.id, {
        status: 'rejected',
        adminNotes: quotation.adminNotes || '',
      });

      setQuotations(prev => prev.map(q => (q.id === quotation.id ? updatedQuotation : q)));

      toast.success(t('adminQuotations.toast.rejectSuccess'));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : t('adminQuotations.toast.rejectError');
      toast.error(errorMessage);
    }
  };

  if (user?.role !== 'admin') {
    return (
      <Container maxWidth='md'>
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Alert severity='error' sx={{ mb: 4 }}>
            {t('access.adminOnlyQuotations')}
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

  return (
    <Container maxWidth='xl'>
      <Box sx={{ mb: 4 }}>
        <Typography variant='h4' component='h1' gutterBottom>
          {t('adminQuotations.title')}
        </Typography>
        <Typography variant='body1' color='text.secondary'>
          {quotations.length === 1
            ? t('adminQuotations.countFoundOne')
            : t('adminQuotations.countFound', { count: quotations.length })}
        </Typography>
      </Box>

      {quotations.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography variant='h6' color='text.secondary' gutterBottom>
            {t('adminQuotations.emptyTitle')}
          </Typography>
          <Typography variant='body2' color='text.secondary'>
            {t('adminQuotations.emptySubtitle')}
          </Typography>
        </Box>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>{t('adminQuotations.columns.customer')}</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>{t('adminQuotations.columns.items')}</TableCell>
                <TableCell>{t('adminQuotations.columns.date')}</TableCell>
                <TableCell align='center'>{t('adminQuotations.columns.actions')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {quotations.map(quotation => (
                <TableRow key={quotation.id} hover>
                  <TableCell>#{quotation.id}</TableCell>
                  <TableCell>
                    <Box>
                      <Typography variant='body2' fontWeight='medium'>
                        {quotation.company?.email}
                      </Typography>
                      <Typography variant='caption' color='text.secondary'>
                        CNPJ: {quotation.company?.cnpj}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip
                      icon={getStatusIcon(quotation.status)}
                      label={translateStatus(t, quotation.status)}
                      color={getStatusColor(quotation.status)}
                      size='small'
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      {quotation.items.slice(0, 2).map((item, index) => (
                        <ProductThumbnail
                          key={index}
                          product={item.product}
                          size={30}
                          sx={{ mr: 0.5 }}
                        />
                      ))}
                      {quotation.items.length > 2 && (
                        <Typography variant='caption' color='text.secondary'>
                          +{quotation.items.length - 2}
                        </Typography>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant='body2'>
                      {quotation.createdAt
                        ? formatDate.dateTime(quotation.createdAt)
                        : t('common.notAvailable')}
                    </Typography>
                  </TableCell>
                  <TableCell align='center'>
                    <Box
                      sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}
                    >
                      <Button
                        size='small'
                        variant='outlined'
                        startIcon={<Visibility />}
                        component={Link}
                        to={`/quotations/${quotation.id}`}
                      >
                        {t('adminQuotations.view')}
                      </Button>

                      {quotation.status === 'pending' && (
                        <>
                          <Button
                            size='small'
                            variant='contained'
                            color='success'
                            startIcon={<Check />}
                            onClick={() => handleAcceptQuotation(quotation)}
                          >
                            {t('adminQuotations.accept')}
                          </Button>
                          <Button
                            size='small'
                            variant='contained'
                            color='error'
                            startIcon={<Close />}
                            onClick={() => handleRejectQuotation(quotation)}
                          >
                            {t('adminQuotations.reject')}
                          </Button>
                        </>
                      )}

                      <Button
                        size='small'
                        variant='outlined'
                        startIcon={<Edit />}
                        onClick={() => handleEditQuotation(quotation)}
                      >
                        {t('common.edit')}
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Box sx={{ mt: 4, textAlign: 'center' }}>
        <Button variant='outlined' component={Link} to='/' startIcon={<ArrowBack />}>
          {t('adminQuotations.backToDashboard')}
        </Button>
      </Box>

      {/* Update Quotation Dialog */}
      <Dialog open={updateDialogOpen} onClose={handleCloseDialog} maxWidth='sm' fullWidth>
        <DialogTitle>
          {t('adminQuotations.updateTitle', { id: selectedQuotation?.id ?? '' })}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <FormControl fullWidth sx={{ mb: 3 }}>
              <InputLabel id='quotation-status-label'>Status</InputLabel>
              <Select
                labelId='quotation-status-label'
                value={updateStatus}
                label='Status'
                onChange={e => setUpdateStatus(e.target.value)}
              >
                {QUOTATION_STATUSES.map(status => (
                  <MenuItem key={status} value={status}>
                    {translateStatus(t, status)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label={t('adminQuotations.adminNotesLabel')}
              multiline
              rows={4}
              fullWidth
              value={updateNotes}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUpdateNotes(e.target.value)}
              placeholder={t('adminQuotations.adminNotesPlaceholder')}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>{t('common.cancel')}</Button>
          <Button onClick={handleUpdateQuotation} variant='contained' disabled={updating}>
            {updating ? <CircularProgress size={20} /> : t('common.update')}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminQuotationsPage;
