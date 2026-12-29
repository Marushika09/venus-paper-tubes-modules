import { Card, CardContent, Typography, Chip, Stack } from '@mui/material';
import ConstructionOutlinedIcon from '@mui/icons-material/ConstructionOutlined';
import { PageHeader, EmptyState } from '../../components/common';

export default function ModulePlaceholderPage({ title, description, allowedRoles = [] }) {
  return (
    <>
      <PageHeader title={title} subtitle={description} />
      <Card>
        <CardContent>
          <EmptyState
            icon={ConstructionOutlinedIcon}
            title={`${title} Module Scheduled`}
            description="Authentication, layout, and role-based routing are active. Business schemas, APIs, and UI views for this module will be implemented in the next step."
            action={
              allowedRoles.length > 0 && (
                <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="center">
                  {allowedRoles.map((role) => (
                    <Chip key={role} label={role} size="small" variant="outlined" color="primary" />
                  ))}
                </Stack>
              )
            }
          />
          <Typography variant="caption" color="text.secondary" display="block" textAlign="center">
            Venus Paper Tubes — Step-by-Step Implementation Shell
          </Typography>
        </CardContent>
      </Card>
    </>
  );
}
