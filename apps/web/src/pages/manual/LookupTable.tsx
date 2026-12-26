import { Card, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import type { ReactNode } from 'react';

// "To do this, click that." The first column is what someone looks for, so it heads its row.
export default function LookupTable({
  label,
  head,
  rows,
  minWidth,
}: {
  label: string;
  head: string[];
  rows: ReactNode[][];
  // A table with many columns scrolls sideways on a phone rather than squeezing its words.
  minWidth?: number;
}) {
  return (
    <Card sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={label} sx={{ minWidth }}>
        <TableHead>
          <TableRow>
            {head.map((name, i) => (
              <TableCell key={i} scope="col">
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
                    verticalAlign: 'top',
                    lineHeight: 1.6,
                    ...(i === 0 && { fontWeight: 500 }),
                  }}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
