import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  MenuItem,
  Stack,
  Alert,
  IconButton,
  Tooltip,
  Grid,
  Chip,
  FormControl,
  InputLabel,
  Select,
  OutlinedInput,
  Checkbox,
  ListItemText,
  FormControlLabel,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
} from '@mui/material';
import AddBusinessOutlinedIcon from '@mui/icons-material/AddBusinessOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import ToggleOffOutlinedIcon from '@mui/icons-material/ToggleOffOutlined';
import ToggleOnOutlinedIcon from '@mui/icons-material/ToggleOnOutlined';
import {
  PageHeader,
  DataTable,
  FormDialog,
  ConfirmDialog,
  StatusChip,
  AddressFields,
  EMPTY_ADDRESS,
  formatAddress,
} from '../../components/common';
import customerService from '../../services/customerService';
import {
  ROLES,
  PAYMENT_TERMS,
  CUSTOMER_PRODUCT_LINES,
} from '../../utils/constants';
import { validateBasePartyFields } from '../../utils/partyValidation';
import { useAuth } from '../../context/AuthContext';

const INITIAL_FORM = {
  companyName: '',
  contactPerson: '',
  phone: '',
  alternatePhone: '',
  email: '',
  gstNumber: '',
  preferredProductLines: [],
  paymentTerms: 'Net 30',
  creditLimit: 0,
  billingAddress: { ...EMPTY_ADDRESS },
  shippingAddress: { ...EMPTY_ADDRESS },
  notes: '',
};

export default function CustomersPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole([ROLES.ADMIN, ROLES.SALES_STAFF]);

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [productLineFilter, setProductLineFilter] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [sameAsBilling, setSameAsBilling] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const [viewCustomer, setViewCustomer] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await customerService.list({
        page: page + 1,
        limit: rowsPerPage,
        search,
        isActive: statusFilter,
        productLine: productLineFilter,
      });
      setCustomers(result.customers || []);
      setTotalCount(result.meta?.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load customers.');
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, search, statusFilter, productLineFilter]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const openCreateDialog = () => {
    setEditingCustomer(null);
    setForm({
      ...INITIAL_FORM,
      billingAddress: { ...EMPTY_ADDRESS },
      shippingAddress: { ...EMPTY_ADDRESS },
    });
    setSameAsBilling(false);
    setFormErrors({});
    setSubmitError('');
    setDialogOpen(true);
  };

  const openEditDialog = (row) => {
    setEditingCustomer(row);
    setForm({
      companyName: row.companyName || '',
      contactPerson: row.contactPerson || '',
      phone: row.phone || '',
      alternatePhone: row.alternatePhone || '',
      email: row.email || '',
      gstNumber: row.gstNumber || '',
      preferredProductLines: row.preferredProductLines || [],
      paymentTerms: row.paymentTerms || 'Net 30',
      creditLimit: row.creditLimit ?? 0,
      billingAddress: { ...EMPTY_ADDRESS, ...(row.billingAddress || {}) },
      shippingAddress: { ...EMPTY_ADDRESS, ...(row.shippingAddress || {}) },
      notes: row.notes || '',
    });
    setSameAsBilling(false);
    setFormErrors({});
    setSubmitError('');
    setDialogOpen(true);
  };

  const handleFieldChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validateForm = () => {
    const errors = validateBasePartyFields(form);
    if (Number(form.creditLimit) < 0) {
      errors.creditLimit = 'Credit limit cannot be negative.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    setSubmitError('');
    const payload = {
      companyName: form.companyName.trim(),
      contactPerson: form.contactPerson.trim(),
      phone: form.phone.trim(),
      alternatePhone: form.alternatePhone.trim(),
      email: form.email.trim(),
      gstNumber: form.gstNumber.trim().toUpperCase(),
      preferredProductLines: form.preferredProductLines,
      paymentTerms: form.paymentTerms,
      creditLimit: Number(form.creditLimit) || 0,
      billingAddress: form.billingAddress,
      shippingAddress: sameAsBilling ? { ...form.billingAddress } : form.shippingAddress,
      notes: form.notes.trim(),
    };

    try {
      if (editingCustomer) {
        await customerService.update(editingCustomer._id, payload);
        setFeedback(`Customer "${payload.companyName}" updated successfully.`);
      } else {
        await customerService.create(payload);
        setFeedback(`Customer "${payload.companyName}" created successfully.`);
      }
      setDialogOpen(false);
      await fetchCustomers();
    } catch (err) {
      setSubmitError(err.message || 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmTarget) return;
    setToggling(true);
    try {
      const nextStatus = !confirmTarget.isActive;
      await customerService.toggleStatus(confirmTarget._id, nextStatus);
      setFeedback(
        `Customer "${confirmTarget.companyName}" ${nextStatus ? 'activated' : 'deactivated'}.`
      );
      setConfirmTarget(null);
      await fetchCustomers();
    } catch (err) {
      setError(err.message || 'Failed to update customer status.');
      setConfirmTarget(null);
    } finally {
      setToggling(false);
    }
  };

  const columns = [
    {
      field: 'customerCode',
      headerName: 'Code',
      render: (row) => (
        <Typography variant="body2" fontWeight={600} color="primary.main">
          {row.customerCode}
        </Typography>
      ),
    },
    {
      field: 'companyName',
      headerName: 'Company / Customer',
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>
            {row.companyName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {row.billingAddress?.city || 'City not specified'}
          </Typography>
        </Box>
      ),
    },
    { field: 'contactPerson', headerName: 'Contact Person' },
    { field: 'phone', headerName: 'Phone' },
    {
      field: 'preferredProductLines',
      headerName: 'Product Lines',
      render: (row) =>
        row.preferredProductLines?.length ? (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {row.preferredProductLines.slice(0, 2).map((line) => (
              <Chip key={line} label={line} size="small" variant="outlined" />
            ))}
            {row.preferredProductLines.length > 2 && (
              <Chip
                label={`+${row.preferredProductLines.length - 2}`}
                size="small"
                variant="outlined"
              />
            )}
          </Stack>
        ) : (
          '—'
        ),
    },
    { field: 'paymentTerms', headerName: 'Terms' },
    {
      field: 'isActive',
      headerName: 'Status',
      render: (row) => <StatusChip label={row.isActive ? 'Active' : 'Inactive'} />,
    },
    {
      field: 'actions',
      headerName: 'Actions',
      align: 'right',
      render: (row) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
          <Tooltip title="View Details">
            <IconButton size="small" onClick={() => setViewCustomer(row)}>
              <VisibilityOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {canManage && (
            <>
              <Tooltip title="Edit Customer">
                <IconButton size="small" onClick={() => openEditDialog(row)}>
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={row.isActive ? 'Deactivate' : 'Activate'}>
                <IconButton
                  size="small"
                  color={row.isActive ? 'warning' : 'success'}
                  onClick={() => setConfirmTarget(row)}
                >
                  {row.isActive ? (
                    <ToggleOffOutlinedIcon fontSize="small" />
                  ) : (
                    <ToggleOnOutlinedIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
            </>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Customer Management"
        subtitle="Maintain customer profiles, addresses, and product requirements for tubes and paper sheets."
        action={
          canManage && (
            <Button
              variant="contained"
              startIcon={<AddBusinessOutlinedIcon />}
              onClick={openCreateDialog}
            >
              Add Customer
            </Button>
          )
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {feedback && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setFeedback('')}>
          {feedback}
        </Alert>
      )}

      <Card sx={{ mb: 2.5 }}>
        <CardContent sx={{ py: 2 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              size="small"
              label="Search by code, company, contact, phone, GST, or city"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              sx={{ flex: 1 }}
            />
            <TextField
              select
              size="small"
              label="Product Line"
              value={productLineFilter}
              onChange={(e) => {
                setProductLineFilter(e.target.value);
                setPage(0);
              }}
              sx={{ minWidth: 220 }}
            >
              <MenuItem value="">All Product Lines</MenuItem>
              {CUSTOMER_PRODUCT_LINES.map((line) => (
                <MenuItem key={line} value={line}>
                  {line}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="true">Active</MenuItem>
              <MenuItem value="false">Inactive</MenuItem>
            </TextField>
          </Stack>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        rows={customers}
        loading={loading}
        emptyTitle="No customers found"
        emptyDescription="Add a customer record or adjust your search and filter criteria."
        emptyAction={
          canManage && (
            <Button variant="outlined" onClick={openCreateDialog}>
              Add First Customer
            </Button>
          )
        }
        page={page}
        rowsPerPage={rowsPerPage}
        totalCount={totalCount}
        onPageChange={(_e, nextPage) => setPage(nextPage)}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10));
          setPage(0);
        }}
      />

      <FormDialog
        open={dialogOpen}
        title={editingCustomer ? `Edit Customer (${editingCustomer.customerCode})` : 'Add New Customer'}
        submitText={editingCustomer ? 'Update Customer' : 'Create Customer'}
        loading={saving}
        maxWidth="md"
        onSubmit={handleSave}
        onClose={() => setDialogOpen(false)}
      >
        <Stack spacing={2.5} sx={{ pt: 0.5 }}>
          {submitError && <Alert severity="error">{submitError}</Alert>}

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Company / Customer Name"
                required
                fullWidth
                size="small"
                value={form.companyName}
                onChange={handleFieldChange('companyName')}
                error={Boolean(formErrors.companyName)}
                helperText={formErrors.companyName}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Contact Person"
                required
                fullWidth
                size="small"
                value={form.contactPerson}
                onChange={handleFieldChange('contactPerson')}
                error={Boolean(formErrors.contactPerson)}
                helperText={formErrors.contactPerson}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Phone Number"
                required
                fullWidth
                size="small"
                value={form.phone}
                onChange={handleFieldChange('phone')}
                error={Boolean(formErrors.phone)}
                helperText={formErrors.phone}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Alternate Phone"
                fullWidth
                size="small"
                value={form.alternatePhone}
                onChange={handleFieldChange('alternatePhone')}
                error={Boolean(formErrors.alternatePhone)}
                helperText={formErrors.alternatePhone}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Email Address"
                type="email"
                fullWidth
                size="small"
                value={form.email}
                onChange={handleFieldChange('email')}
                error={Boolean(formErrors.email)}
                helperText={formErrors.email}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="GSTIN / Tax ID"
                fullWidth
                size="small"
                value={form.gstNumber}
                onChange={handleFieldChange('gstNumber')}
                inputProps={{ style: { textTransform: 'uppercase' } }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Preferred Product Lines</InputLabel>
                <Select
                  multiple
                  value={form.preferredProductLines}
                  onChange={handleFieldChange('preferredProductLines')}
                  input={<OutlinedInput label="Preferred Product Lines" />}
                  renderValue={(selected) => selected.join(', ')}
                >
                  {CUSTOMER_PRODUCT_LINES.map((line) => (
                    <MenuItem key={line} value={line}>
                      <Checkbox checked={form.preferredProductLines.includes(line)} size="small" />
                      <ListItemText primary={line} />
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                select
                label="Payment Terms"
                fullWidth
                size="small"
                value={form.paymentTerms}
                onChange={handleFieldChange('paymentTerms')}
              >
                {PAYMENT_TERMS.map((term) => (
                  <MenuItem key={term} value={term}>
                    {term}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                label="Credit Limit (₹)"
                type="number"
                fullWidth
                size="small"
                inputProps={{ min: 0 }}
                value={form.creditLimit}
                onChange={handleFieldChange('creditLimit')}
                error={Boolean(formErrors.creditLimit)}
                helperText={formErrors.creditLimit}
              />
            </Grid>
          </Grid>

          <Divider />

          <AddressFields
            title="Billing Address"
            value={form.billingAddress}
            onChange={(addr) => setForm((prev) => ({ ...prev, billingAddress: addr }))}
          />

          <Box>
            <FormControlLabel
              control={
                <Checkbox
                  checked={sameAsBilling}
                  onChange={(e) => setSameAsBilling(e.target.checked)}
                  size="small"
                />
              }
              label="Shipping address is the same as billing address"
            />
            {!sameAsBilling && (
              <Box sx={{ mt: 1 }}>
                <AddressFields
                  title="Shipping Address"
                  value={form.shippingAddress}
                  onChange={(addr) => setForm((prev) => ({ ...prev, shippingAddress: addr }))}
                />
              </Box>
            )}
          </Box>

          <TextField
            label="Notes"
            multiline
            rows={2}
            fullWidth
            size="small"
            value={form.notes}
            onChange={handleFieldChange('notes')}
          />
        </Stack>
      </FormDialog>

      <Dialog
        open={Boolean(viewCustomer)}
        onClose={() => setViewCustomer(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 600 }}>
          {viewCustomer?.companyName} ({viewCustomer?.customerCode})
        </DialogTitle>
        <DialogContent dividers>
          {viewCustomer && (
            <Stack spacing={1.5}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="body2" color="text.secondary">
                  Status
                </Typography>
                <StatusChip label={viewCustomer.isActive ? 'Active' : 'Inactive'} />
              </Stack>
              <Typography variant="body2">
                <strong>Contact Person:</strong> {viewCustomer.contactPerson}
              </Typography>
              <Typography variant="body2">
                <strong>Phone:</strong> {viewCustomer.phone}
                {viewCustomer.alternatePhone ? ` / ${viewCustomer.alternatePhone}` : ''}
              </Typography>
              <Typography variant="body2">
                <strong>Email:</strong> {viewCustomer.email || '—'}
              </Typography>
              <Typography variant="body2">
                <strong>GSTIN:</strong> {viewCustomer.gstNumber || '—'}
              </Typography>
              <Typography variant="body2">
                <strong>Payment Terms:</strong> {viewCustomer.paymentTerms} |{' '}
                <strong>Credit Limit:</strong> ₹{Number(viewCustomer.creditLimit || 0).toLocaleString()}
              </Typography>
              <Typography variant="body2">
                <strong>Preferred Product Lines:</strong>{' '}
                {viewCustomer.preferredProductLines?.length
                  ? viewCustomer.preferredProductLines.join(', ')
                  : '—'}
              </Typography>
              <Divider />
              <Typography variant="body2">
                <strong>Billing Address:</strong> {formatAddress(viewCustomer.billingAddress)}
              </Typography>
              <Typography variant="body2">
                <strong>Shipping Address:</strong> {formatAddress(viewCustomer.shippingAddress)}
              </Typography>
              {viewCustomer.notes && (
                <Typography variant="body2">
                  <strong>Notes:</strong> {viewCustomer.notes}
                </Typography>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button onClick={() => setViewCustomer(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.isActive ? 'Deactivate Customer' : 'Activate Customer'}
        message={`Are you sure you want to ${
          confirmTarget?.isActive ? 'deactivate' : 'activate'
        } "${confirmTarget?.companyName || ''}"?`}
        confirmText={confirmTarget?.isActive ? 'Deactivate' : 'Activate'}
        confirmColor={confirmTarget?.isActive ? 'warning' : 'success'}
        loading={toggling}
        onConfirm={handleConfirmToggleStatus}
        onCancel={() => setConfirmTarget(null)}
      />
    </Box>
  );
}
