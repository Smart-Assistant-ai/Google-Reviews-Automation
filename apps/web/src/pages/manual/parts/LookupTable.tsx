import { Box, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { accentWash, useAccent } from './accents';

// Two columns are too tight on a phone, so there each answer goes under its question.
const STACKED: SxProps<Theme> = (theme) => ({
  [theme.breakpoints.down('sm')]: {
    '& thead': { display: 'none' },
    '& tr, & th, & td': { display: 'block' },
    '& tbody tr': { borderBottom: 1, borderColor: 'divider', py: 1.25 },
    '& tbody tr:last-child': { borderBottom: 0 },
    '& tbody th, & tbody td': { borderBottom: 0, py: 0.25 },
  },
});

// More columns scroll sideways instead, with the first one staying in view.
const SCROLLING: SxProps<Theme> = {
  minWidth: { xs: 560, sm: 680 },
  // The only heading in a row, and the first one in the top row.
  '& th:first-of-type': {
    position: 'sticky',
    left: 0,
    zIndex: 1,
    width: { xs: 132, sm: 280 },
    // Solid, so the columns passing under it don't show through.
    bgcolor: 'background.paper',
  },
};

// "To do this, click that." The first column is what someone looks for, so it heads its row.
export default function LookupTable({
  label,
  head,
  rows,
}: {
  label: string;
  head: string[];
  rows: ReactNode[][];
}) {
  const accent = useAccent();
  const scrolls = head.length > 2;
  return (
    <Box
      // Reached with the Tab key, so it can be scrolled without a mouse.
      {...(scrolls && { tabIndex: 0, role: 'region', 'aria-label': label })}
      sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: '12px' }}
    >
      <Table aria-label={label} sx={scrolls ? SCROLLING : STACKED}>
        <TableHead>
          <TableRow>
            {head.map((name) => (
              <TableCell
                key={name}
                scope="col"
                sx={(theme) => ({
                  py: 1.25,
                  fontSize: '0.8125rem',
                  color: 'text.primary',
                  backgroundImage: `linear-gradient(${accentWash(theme, accent)}, ${accentWash(theme, accent)})`,
                })}
              >
                {name}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((cells, row) => (
            <TableRow key={row} sx={{ '&:last-child > *': { borderBottom: 0 } }}>
              {cells.map((cell, i) => (
                <TableCell
                  key={i}
                  {...(i === 0 && { component: 'th', scope: 'row' })}
                  sx={{
                    py: 1.5,
                    lineHeight: 1.6,
                    ...(i === 0 ? { fontWeight: 600 } : { color: 'text.secondary' }),
                    '& strong': { color: 'text.primary' },
                  }}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
