import { useNavigate } from 'react-router-dom';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Stack,
  Button,
  Divider,
} from '@mui/material';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturingOutlined';
import LayersIcon from '@mui/icons-material/LayersOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { PageHeader, StatCard, StatusChip } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { ALL_NAV_ITEMS } from '../../config/navigation';

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const navigate = useNavigate();

  const accessibleModules = ALL_NAV_ITEMS.filter(
    (item) => item.key !== 'dashboard' && hasRole(item.roles)
  );

  return (
    <Box>
      <PageHeader
        title={`Welcome, ${user?.name || 'User'}`}
        subtitle="Venus Paper Tubes — Centralized Manufacturing & Inventory Operations"
        action={<StatusChip label={user?.role || 'Staff'} color="primary" />}
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Production Unit 1"
            value="Tube Unit"
            subtitle="Cardboard sheets to custom tubes"
            icon={PrecisionManufacturingIcon}
            accent="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Production Unit 2"
            value="Sheet Unit"
            subtitle="Used cardboard to thin paper sheets"
            icon={LayersIcon}
            accent="secondary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Inventory Separation"
            value="Raw & Finished"
            subtitle="Automated stock tracking ready"
            icon={Inventory2OutlinedIcon}
            accent="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Access Role"
            value={user?.role || 'Staff'}
            subtitle={`${accessibleModules.length} accessible workspace modules`}
            icon={VerifiedUserOutlinedIcon}
            accent="secondary"
          />
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Manufacturing Units Overview
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Venus Paper Tubes operates two dedicated production workflows with separate raw material inputs and finished product inventories.
              </Typography>
              <Divider sx={{ my: 1.5 }} />
              <Stack spacing={1.5}>
                <Box>
                  <Typography variant="subtitle2" color="primary.main">
                    1. Cardboard Tube Manufacturing
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Converts purchased cardboard sheets into custom cardboard tubes tailored by length, diameter, wall thickness, and order quantity.
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="subtitle2" color="secondary.main">
                    2. Recycled Paper Sheet Manufacturing
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Converts used cardboard into thin recycled paper sheets for incense stick covers, clothing packaging, and currency note covers.
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Accessible Modules
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Modules available for your current role ({user?.role}).
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {accessibleModules.map((mod) => (
                  <Button
                    key={mod.key}
                    variant="outlined"
                    size="small"
                    endIcon={<ArrowForwardIcon fontSize="small" />}
                    onClick={() => navigate(mod.path)}
                  >
                    {mod.label}
                  </Button>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
