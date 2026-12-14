import { PLANS, dollars, type BillingInterval } from '@replypilot/shared';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import {
  Box,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { Fragment } from 'react';
import { CATALOG, isLive, SHOWN_PLANS, type Cell } from './catalog';

function Mark({ cell, soon }: { cell: Cell; soon: boolean }) {
  if (cell === false) {
    return (
      <RemoveRoundedIcon aria-label="Not included" sx={{ fontSize: 18, color: 'text.disabled' }} />
    );
  }
  if (cell === true) {
    return (
      <CheckRoundedIcon
        aria-label={soon ? 'Coming soon' : 'Included'}
        sx={{ fontSize: 20, color: soon ? 'text.disabled' : 'primary.main' }}
      />
    );
  }
  return (
    <Typography variant="body2" color={soon ? 'text.secondary' : 'text.primary'}>
      {cell}
    </Typography>
  );
}

const price = (
  plan: (typeof SHOWN_PLANS)[number],
  interval: BillingInterval,
  which: 'first' | 'extra',
) => {
  const rate = PLANS[plan].rates?.[interval];
  return rate
    ? dollars(rate[which])
    : plan === 'enterprise' && which === 'first'
      ? 'Contact us'
      : '—';
};

// Every line of every plan, in a table, with what is coming soon marked as such.
export default function CompareTable({
  interval,
  emails,
}: {
  interval: BillingInterval;
  emails: boolean;
}) {
  const per = interval === 'year' ? 'year' : 'month';
  return (
    <TableContainer
      sx={{ border: 1, borderColor: 'divider', borderRadius: '16px', bgcolor: 'background.paper' }}
    >
      <Table size="small" sx={{ minWidth: 720 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '36%' }} />
            {SHOWN_PLANS.map((plan) => (
              <TableCell key={plan} align="center" sx={{ py: 2 }}>
                <Typography variant="subtitle1" component="span" sx={{ fontWeight: 700 }}>
                  {PLANS[plan].name}
                </Typography>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell>
              <Typography variant="body2">First location, a {per}</Typography>
            </TableCell>
            {SHOWN_PLANS.map((plan) => (
              <TableCell key={plan} align="center">
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {price(plan, interval, 'first')}
                </Typography>
              </TableCell>
            ))}
          </TableRow>
          <TableRow>
            <TableCell>
              <Typography variant="body2">Each more location, a {per}</Typography>
            </TableCell>
            {SHOWN_PLANS.map((plan) => (
              <TableCell key={plan} align="center">
                <Typography variant="body2">{price(plan, interval, 'extra')}</Typography>
              </TableCell>
            ))}
          </TableRow>
          {CATALOG.map((group) => (
            <Fragment key={group.title}>
              <TableRow>
                <TableCell
                  colSpan={SHOWN_PLANS.length + 1}
                  sx={(theme) => ({
                    pt: 3,
                    pb: 1,
                    bgcolor: theme.palette.action.hover,
                  })}
                >
                  <Typography variant="overline" component="h4" sx={{ fontWeight: 700 }}>
                    {group.title}
                  </Typography>
                </TableCell>
              </TableRow>
              {group.lines.map((line) => {
                const soon = !isLive(line, emails);
                return (
                  <TableRow key={line.text}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <Typography
                          variant="body2"
                          color={soon ? 'text.secondary' : 'text.primary'}
                        >
                          {line.text}
                        </Typography>
                        {soon && (
                          <Chip
                            size="small"
                            label="Coming soon"
                            variant="outlined"
                            sx={{ height: 20, fontSize: '0.7rem' }}
                          />
                        )}
                      </Box>
                    </TableCell>
                    {SHOWN_PLANS.map((plan) => (
                      <TableCell key={plan} align="center">
                        <Mark cell={line.plans[plan]} soon={soon} />
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
