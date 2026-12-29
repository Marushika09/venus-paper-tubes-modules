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
  Tabs,
  Tab,
  Typography,
  Divider,
} from '@mui/material';
import AddBoxOutlinedIcon from '@mui/icons-material/AddBoxOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import ErrorOutlineOutlinedIcon from '@mui/icons-material/ErrorOutlineOutlined';
import {
  PageHeader,
  DataTable,
  FormDialog,
  StatusChip,
  StatCard,
} from '../../components/common';
import inventoryService from '../../services/inventoryService';
import {
  ROLES,
  PRODUCTION_UNITS,
  INVENTORY_CATEGORIES,
  UNITS_OF_MEASURE,
  MOVEMENT_TYPE_LABELS,
} from '../../utils/constants';
import { useAuth } from '../../context/AuthContext';

const INITIAL_ITEM_FORM = {
  name: '',
  category: INVENTORY_CATEGORIES.RAW_MATERIAL,
  materialSubType: '',
  productionUnit: PRODUCTION_UNITS[0],
  unitOfMeasure: 'kg',
  initialStock: 0,
  reorderLevel: 10,
  lengthMm: '',
  innerDiameterMm: '',
  thicknessMm: '',
  gsm: '',
  sheetSize: '',
  grade: '',
};

const INITIAL_ADJUST_FORM = {
  quantityDelta: '',
  notes: '',
};

export default function InventoryPage() {
  const { hasRole } = useAuth();
  const canManageItems = hasRole([
    ROLES.ADMIN,
    ROLES.PURCHASE_STAFF,
    ROLES.PRODUCTION_STAFF,
  ]);
  const isAdmin = hasRole([ROLES.ADMIN]);

  const [tab, setTab] = useState(0); // 0: Raw Material, 1: Finished Good, 2: Stock Ledger

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    rawMaterialCount: 0,
    finishedGoodCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('');
  const [stockStatusFilter, setStockStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(INITIAL_ITEM_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState(INITIAL_ADJUST_FORM);
  const [adjustError, setAdjustError] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const activeCategory =
    tab === 0 ? INVENTORY_CATEGORIES.RAW_MATERIAL : INVENTORY_CATEGORIES.FINISHED_GOOD;

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 2) {
        const res = await inventoryService.listMovements({
          page: page + 1,
          limit: rowsPerPage,
        });
        setMovements(res.movements || []);
        setTotalCount(res.meta?.total || 0);
      } else {
        const res = await inventoryService.list({
          page: page + 1,
          limit: rowsPerPage,
          search,
          category: activeCategory,
          productionUnit: unitFilter,
          stockStatus: stockStatusFilter,
        });
        setItems(res.items || []);
        if (res.summary) setSummary(res.summary);
        setTotalCount(res.meta?.total || 0);
      }
    } catch (err) {
      setError(err.message || 'Failed to load inventory data.');
    } finally {
      setLoading(false);
    }
  }, [tab, page, rowsPerPage, search, activeCategory, unitFilter, stockStatusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleTabChange = (_e, nextTab) => {
    setTab(nextTab);
    setPage(0);
  };

  const openCreateDialog = () => {
    setEditingItem(null);
    setForm({
      ...INITIAL_ITEM_FORM,
      category:
        tab === 1
          ? INVENTORY_CATEGORIES.FINISHED_GOOD
          : INVENTORY_CATEGORIES.RAW_MATERIAL,
      unitOfMeasure: tab === 1 ? 'pieces' : 'kg',
    });
    setFormErrors({});
    setSubmitError('');
    setItemDialogOpen(true);
  };

  const openEditDialog = (row) => {
    setEditingItem(row);
    const specs = row.specifications || {};
    setForm({
      name: row.name || '',
      category: row.category,
      materialSubType: row.materialSubType || '',
      productionUnit: row.productionUnit || PRODUCTION_UNITS[0],
      unitOfMeasure: row.unitOfMeasure || 'kg',
      initialStock: row.currentStock ?? 0,
      reorderLevel: row.reorderLevel ?? 0,
      lengthMm: specs.lengthMm ?? '',
      innerDiameterMm: specs.innerDiameterMm ?? '',
      thicknessMm: specs.thicknessMm ?? '',
      gsm: specs.gsm ?? '',
      sheetSize: specs.sheetSize || '',
      grade: specs.grade || '',
    });
    setFormErrors({});
    setSubmitError('');
    setItemDialogOpen(true);
  };

  const validateItemForm = () => {
    const errors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      errors.name = 'Item name must be at least 2 characters.';
    }
    if (!editingItem && Number(form.initialStock) < 0) {
      errors.initialStock = 'Initial stock cannot be negative.';
    }
    if (Number(form.reorderLevel) < 0) {
      errors.reorderLevel = 'Reorder level cannot be negative.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveItem = async (event) => {
    event.preventDefault();
    if (!validateItemForm()) return;

    setSaving(true);
    setSubmitError('');

    const specifications = {
      lengthMm: form.lengthMm === '' ? null : Number(form.lengthMm),
      innerDiameterMm:
        form.innerDiameterMm === '' ? null : Number(form.innerDiameterMm),
      thicknessMm: form.thicknessMm === '' ? null : Number(form.thicknessMm),
      gsm: form.gsm === '' ? null : Number(form.gsm),
      sheetSize: form.sheetSize.trim(),
      grade: form.grade.trim(),
    };

    try {
      if (editingItem) {
        await inventoryService.update(editingItem._id, {
          name: form.name.trim(),
          materialSubType: form.materialSubType.trim(),
          productionUnit: form.productionUnit,
          unitOfMeasure: form.unitOfMeasure,
          reorderLevel: Number(form.reorderLevel) || 0,
          specifications,
        });
        setFeedback(`Inventory item "${form.name.trim()}" updated.`);
      } else {
        await inventoryService.create({
          name: form.name.trim(),
          category: form.category,
          materialSubType: form.materialSubType.trim(),
          productionUnit: form.productionUnit,
          unitOfMeasure: form.unitOfMeasure,
          initialStock: Number(form.initialStock) || 0,
          reorderLevel: Number(form.reorderLevel) || 0,
          specifications,
        });
        setFeedback(`Inventory item "${form.name.trim()}" created.`);
      }
      setItemDialogOpen(false);
      await fetchData();
    } catch (err) {
      setSubmitError(err.message || 'Failed to save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  const openAdjustDialog = (row) => {
    setAdjustTarget(row);
    setAdjustForm(INITIAL_ADJUST_FORM);
    setAdjustError('');
  };

  const handleAdjustStock = async (event) => {
    event.preventDefault();
    const delta = Number(adjustForm.quantityDelta);
    if (!delta || Number.isNaN(delta)) {
      setAdjustError('Enter a non-zero positive or negative quantity.');
      return;
    }
    if (!adjustForm.notes.trim() || adjustForm.notes.trim().length < 3) {
      setAdjustError('Provide a reason (at least 3 characters).');
      return;
    }

    setAdjusting(true);
    setAdjustError('');
    try {
      await inventoryService.adjustStock(adjustTarget._id, {
        quantityDelta: delta,
        notes: adjustForm.notes.trim(),
      });
      setFeedback(`Stock adjusted for "${adjustTarget.name}".`);
      setAdjustTarget(null);
      await fetchData();
    } catch (err) {
      setAdjustError(err.message || 'Failed to adjust stock.');
    } finally {
      setAdjusting(false);
    }
  };

  const itemColumns = [
    {
      field: 'sku',
      headerName: 'SKU',
      render: (row) => (
        <Typography variant="body2" fontWeight={600} color="primary.main">
          {row.sku}
        </Typography>
      ),
    },
    {
      field: 'name',
      headerName: 'Item Name',
      render: (row) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>
            {row.name}
          </Typography>
          {row.materialSubType && (
            <Typography variant="caption" color="text.secondary">
              {row.materialSubType}
            </Typography>
          )}
        </Box>
      ),
    },
    { field: 'productionUnit', headerName: 'Production Unit' },
    {
      field: 'currentStock',
      headerName: 'Current Stock',
      render: (row) => (
        <Typography variant="body2" fontWeight={600}>
          {Number(row.currentStock || 0).toLocaleString()} {row.unitOfMeasure}
        </Typography>
      ),
    },
    {
      field: 'reorderLevel',
      headerName: 'Reorder Level',
      render: (row) => `${Number(row.reorderLevel || 0).toLocaleString()} ${row.unitOfMeasure}`,
    },
    {
      field: 'stockStatus',
      headerName: 'Stock Status',
      render: (row) => <StatusChip label={row.stockStatus || 'In Stock'} />,
    },
    {
      field: 'actions',
      headerName: 'Actions',
      align: 'right',
      render: (row) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
          {canManageItems && (
            <Tooltip title="Edit Item Metadata">
              <IconButton size="small" onClick={() => openEditDialog(row)}>
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {isAdmin && (
            <Tooltip title="Manual Stock Adjustment">
              <IconButton size="small" color="primary" onClick={() => openAdjustDialog(row)}>
                <TuneOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  const movementColumns = [
    {
      field: 'movementCode',
      headerName: 'Ref #',
      render: (row) => (
        <Typography variant="body2" fontWeight={600}>
          {row.movementCode}
        </Typography>
      ),
    },
    {
      field: 'createdAt',
      headerName: 'Date & Time',
      render: (row) => new Date(row.createdAt).toLocaleString(),
    },
    {
      field: 'inventoryItemId',
      headerName: 'Item',
      render: (row) =>
        row.inventoryItemId
          ? `${row.inventoryItemId.sku} — ${row.inventoryItemId.name}`
          : '—',
    },
    {
      field: 'movementType',
      headerName: 'Type',
      render: (row) => (
        <StatusChip
          label={MOVEMENT_TYPE_LABELS[row.movementType] || row.movementType}
          color={row.quantityDelta >= 0 ? 'success' : 'warning'}
          variant="outlined"
        />
      ),
    },
    {
      field: 'quantityDelta',
      headerName: 'Change',
      render: (row) => (
        <Typography
          variant="body2"
          fontWeight={600}
          color={row.quantityDelta >= 0 ? 'success.main' : 'error.main'}
        >
          {row.quantityDelta >= 0 ? `+${row.quantityDelta}` : row.quantityDelta}{' '}
          {row.inventoryItemId?.unitOfMeasure || ''}
        </Typography>
      ),
    },
    {
      field: 'balanceAfter',
      headerName: 'Balance After',
      render: (row) =>
        `${Number(row.balanceAfter).toLocaleString()} ${
          row.inventoryItemId?.unitOfMeasure || ''
        }`,
    },
    {
      field: 'referenceCode',
      headerName: 'Source Ref',
      render: (row) => row.referenceCode || row.referenceModel || '—',
    },
    { field: 'notes', headerName: 'Notes' },
  ];

  return (
    <Box>
      <PageHeader
        title="Inventory Management"
        subtitle="Separate raw material and finished goods tracking with automated stock movement audit logs."
        action={
          canManageItems &&
          tab !== 2 && (
            <Button
              variant="contained"
              startIcon={<AddBoxOutlinedIcon />}
              onClick={openCreateDialog}
            >
              Add Inventory Item
            </Button>
          )
        }
      />

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Raw Material SKUs"
            value={summary.rawMaterialCount}
            subtitle="Cardboard sheets, used cardboard & consumables"
            icon={CategoryOutlinedIcon}
            accent="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Finished Good SKUs"
            value={summary.finishedGoodCount}
            subtitle="Tubes & recycled paper sheets"
            icon={Inventory2OutlinedIcon}
            accent="secondary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Low Stock Alerts"
            value={summary.lowStockCount}
            subtitle="At or below reorder level"
            icon={WarningAmberOutlinedIcon}
            accent="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Out of Stock"
            value={summary.outOfStockCount}
            subtitle="Items requiring restock or production"
            icon={ErrorOutlineOutlinedIcon}
            accent="neutral"
          />
        </Grid>
      </Grid>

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
        <Tabs
          value={tab}
          onChange={handleTabChange}
          sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 2 }}
        >
          <Tab label="Raw Materials" />
          <Tab label="Finished Goods" />
          <Tab label="Stock Movement Ledger" />
        </Tabs>

        {tab !== 2 && (
          <CardContent sx={{ py: 2 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                size="small"
                label="Search by SKU, item name, or material type"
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
                label="Production Unit"
                value={unitFilter}
                onChange={(e) => {
                  setUnitFilter(e.target.value);
                  setPage(0);
                }}
                sx={{ minWidth: 250 }}
              >
                <MenuItem value="">All Units</MenuItem>
                {PRODUCTION_UNITS.map((unit) => (
                  <MenuItem key={unit} value={unit}>
                    {unit}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                size="small"
                label="Stock Status"
                value={stockStatusFilter}
                onChange={(e) => {
                  setStockStatusFilter(e.target.value);
                  setPage(0);
                }}
                sx={{ minWidth: 160 }}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="In Stock">In Stock</MenuItem>
                <MenuItem value="Low Stock">Low Stock</MenuItem>
                <MenuItem value="Out of Stock">Out of Stock</MenuItem>
              </TextField>
            </Stack>
          </CardContent>
        )}
      </Card>

      {tab === 2 ? (
        <DataTable
          columns={movementColumns}
          rows={movements}
          loading={loading}
          emptyTitle="No stock movements recorded yet"
          emptyDescription="Purchases, production batches, dispatches, and manual adjustments will appear here automatically."
          page={page}
          rowsPerPage={rowsPerPage}
          totalCount={totalCount}
          onPageChange={(_e, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
        />
      ) : (
        <DataTable
          columns={itemColumns}
          rows={items}
          loading={loading}
          emptyTitle={`No ${activeCategory.toLowerCase()} items found`}
          emptyDescription="Add an item to track stock quantities and reorder thresholds."
          emptyAction={
            canManageItems && (
              <Button variant="outlined" onClick={openCreateDialog}>
                Add {activeCategory}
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
      )}

      <FormDialog
        open={itemDialogOpen}
        title={
          editingItem ? `Edit Item (${editingItem.sku})` : 'Add Inventory Item'
        }
        submitText={editingItem ? 'Update Item' : 'Create Item'}
        loading={saving}
        maxWidth="md"
        onSubmit={handleSaveItem}
        onClose={() => setItemDialogOpen(false)}
      >
        <Stack spacing={2.5} sx={{ pt: 0.5 }}>
          {submitError && <Alert severity="error">{submitError}</Alert>}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Item Name"
                required
                fullWidth
                size="small"
                value={form.name}
                onChange={(e) => {
                  setForm((p) => ({ ...p, name: e.target.value }));
                  if (formErrors.name) setFormErrors((p) => ({ ...p, name: '' }));
                }}
                error={Boolean(formErrors.name)}
                helperText={formErrors.name}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Category"
                required
                fullWidth
                size="small"
                disabled={Boolean(editingItem)}
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                <MenuItem value={INVENTORY_CATEGORIES.RAW_MATERIAL}>
                  Raw Material
                </MenuItem>
                <MenuItem value={INVENTORY_CATEGORIES.FINISHED_GOOD}>
                  Finished Good
                </MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Production Unit"
                required
                fullWidth
                size="small"
                value={form.productionUnit}
                onChange={(e) =>
                  setForm((p) => ({ ...p, productionUnit: e.target.value }))
                }
              >
                {PRODUCTION_UNITS.map((unit) => (
                  <MenuItem key={unit} value={unit}>
                    {unit}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Material / Product Sub-Type"
                fullWidth
                size="small"
                placeholder="e.g., Cardboard Sheets, Used Cardboard, Spiral Tube"
                value={form.materialSubType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, materialSubType: e.target.value }))
                }
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Unit of Measure"
                required
                fullWidth
                size="small"
                value={form.unitOfMeasure}
                onChange={(e) =>
                  setForm((p) => ({ ...p, unitOfMeasure: e.target.value }))
                }
              >
                {UNITS_OF_MEASURE.map((uom) => (
                  <MenuItem key={uom} value={uom}>
                    {uom}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            {!editingItem && (
              <Grid item xs={12} sm={4}>
                <TextField
                  label="Opening Stock"
                  type="number"
                  fullWidth
                  size="small"
                  inputProps={{ min: 0, step: 'any' }}
                  value={form.initialStock}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, initialStock: e.target.value }))
                  }
                  error={Boolean(formErrors.initialStock)}
                  helperText={formErrors.initialStock}
                />
              </Grid>
            )}
            <Grid item xs={12} sm={4}>
              <TextField
                label="Reorder Alert Level"
                type="number"
                fullWidth
                size="small"
                inputProps={{ min: 0, step: 'any' }}
                value={form.reorderLevel}
                onChange={(e) =>
                  setForm((p) => ({ ...p, reorderLevel: e.target.value }))
                }
                error={Boolean(formErrors.reorderLevel)}
                helperText={formErrors.reorderLevel}
              />
            </Grid>
          </Grid>

          <Divider />
          <Typography variant="subtitle2" color="text.secondary">
            Technical Specifications (Optional)
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={6} sm={4}>
              <TextField
                label="Length (mm)"
                type="number"
                fullWidth
                size="small"
                inputProps={{ min: 0, step: 'any' }}
                value={form.lengthMm}
                onChange={(e) => setForm((p) => ({ ...p, lengthMm: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField
                label="Inner Diameter (mm)"
                type="number"
                fullWidth
                size="small"
                inputProps={{ min: 0, step: 'any' }}
                value={form.innerDiameterMm}
                onChange={(e) =>
                  setForm((p) => ({ ...p, innerDiameterMm: e.target.value }))
                }
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField
                label="Thickness (mm)"
                type="number"
                fullWidth
                size="small"
                inputProps={{ min: 0, step: 'any' }}
                value={form.thicknessMm}
                onChange={(e) =>
                  setForm((p) => ({ ...p, thicknessMm: e.target.value }))
                }
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField
                label="GSM"
                type="number"
                fullWidth
                size="small"
                inputProps={{ min: 0, step: 'any' }}
                value={form.gsm}
                onChange={(e) => setForm((p) => ({ ...p, gsm: e.target.value }))}
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField
                label="Sheet Size"
                fullWidth
                size="small"
                placeholder="e.g., 24 x 36 in"
                value={form.sheetSize}
                onChange={(e) =>
                  setForm((p) => ({ ...p, sheetSize: e.target.value }))
                }
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField
                label="Grade"
                fullWidth
                size="small"
                value={form.grade}
                onChange={(e) => setForm((p) => ({ ...p, grade: e.target.value }))}
              />
            </Grid>
          </Grid>
        </Stack>
      </FormDialog>

      <FormDialog
        open={Boolean(adjustTarget)}
        title={`Adjust Stock — ${adjustTarget?.name || ''}`}
        submitText="Apply Adjustment"
        loading={adjusting}
        maxWidth="xs"
        onSubmit={handleAdjustStock}
        onClose={() => setAdjustTarget(null)}
      >
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          {adjustError && <Alert severity="error">{adjustError}</Alert>}
          <Typography variant="body2" color="text.secondary">
            Current stock:{' '}
            <strong>
              {adjustTarget?.currentStock} {adjustTarget?.unitOfMeasure}
            </strong>
          </Typography>
          <TextField
            label="Quantity Change (+ to add, - to deduct)"
            type="number"
            required
            fullWidth
            size="small"
            inputProps={{ step: 'any' }}
            value={adjustForm.quantityDelta}
            onChange={(e) =>
              setAdjustForm((p) => ({ ...p, quantityDelta: e.target.value }))
            }
          />
          <TextField
            label="Reason / Audit Notes"
            required
            multiline
            rows={2}
            fullWidth
            size="small"
            value={adjustForm.notes}
            onChange={(e) =>
              setAdjustForm((p) => ({ ...p, notes: e.target.value }))
            }
          />
        </Stack>
      </FormDialog>
    </Box>
  );
}
