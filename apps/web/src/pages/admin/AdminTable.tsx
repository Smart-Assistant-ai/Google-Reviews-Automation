import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import {
  Alert,
  InputAdornment,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from '@mui/material';
import { useMemo, useState, type ReactNode } from 'react';

export interface Column<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  // Columns with a value to sort by get a clickable header.
  sort?: (row: T) => string | number | null;
  align?: 'left' | 'right';
  minWidth?: number;
}

interface Props<T> {
  rows: T[] | undefined;
  total?: number;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  // Everything the search box should match for a row, such as its names and emails.
  searchText: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading: boolean;
  error: Error | null;
  empty: string;
}

type Direction = 'asc' | 'desc';

// Missing values go last whichever way the column is sorted.
function compare(a: string | number | null, b: string | number | null, direction: Direction) {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const order =
    typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
  return direction === 'asc' ? order : -order;
}

// A table of the rows the server sent, newest first, with a search box and sortable columns.
// Searching and sorting happen here, on the rows already loaded.
export default function AdminTable<T>({
  rows,
  total,
  columns,
  rowKey,
  searchText,
  onRowClick,
  loading,
  error,
  empty,
}: Props<T>) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: string; direction: Direction } | null>(null);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    let list = (rows ?? []).filter((row) => {
      const text = searchText(row).toLowerCase();
      return words.every((word) => text.includes(word));
    });
    const column = sort && columns.find((c) => c.key === sort.key);
    if (sort && column?.sort) {
      const value = column.sort;
      list = [...list].sort((a, b) => compare(value(a), value(b), sort.direction));
    }
    return list;
  }, [rows, query, sort, columns, searchText]);

  const toggleSort = (key: string) =>
    setSort((current) =>
      current?.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'desc' },
    );

  if (error) return <Alert severity="error">{error.message}</Alert>;
  const loaded = rows?.length ?? 0;
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" spacing={2}>
        <TextField
          size="small"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{ width: 320, maxWidth: '100%' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <Typography variant="body2" color="text.secondary">
          {query ? `${shown.length} match${shown.length === 1 ? '' : 'es'} · ` : ''}
          {total !== undefined && total > loaded
            ? `Showing the newest ${loaded.toLocaleString()} of ${total.toLocaleString()}`
            : `${loaded.toLocaleString()} in all`}
        </Typography>
      </Stack>
      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        {loading && <LinearProgress />}
        <TableContainer sx={{ maxHeight: '70vh' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    align={column.align}
                    sx={{ fontWeight: 600, whiteSpace: 'nowrap', minWidth: column.minWidth }}
                    sortDirection={sort?.key === column.key ? sort.direction : false}
                  >
                    {column.sort ? (
                      <TableSortLabel
                        active={sort?.key === column.key}
                        direction={sort?.key === column.key ? sort.direction : 'desc'}
                        onClick={() => toggleSort(column.key)}
                      >
                        {column.label}
                      </TableSortLabel>
                    ) : (
                      column.label
                    )}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((row) => (
                <TableRow
                  key={rowKey(row)}
                  hover
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  sx={{ cursor: onRowClick ? 'pointer' : 'default', verticalAlign: 'top' }}
                >
                  {columns.map((column) => (
                    <TableCell key={column.key} align={column.align}>
                      {column.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {!loading && shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columns.length}>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ py: 3, textAlign: 'center' }}
                    >
                      {query ? 'Nothing matches that search.' : empty}
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Stack>
  );
}
