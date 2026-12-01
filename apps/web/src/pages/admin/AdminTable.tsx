import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import {
  Alert,
  Box,
  Divider,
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
  // Text past this width wraps, even inside one long word such as a business name with no spaces.
  maxWidth?: number;
  // Keeps an email address or date on one line rather than breaking it at a hyphen.
  nowrap?: boolean;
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
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        spacing={1.5}
        sx={{ px: 2, py: 1.5 }}
      >
        <TextField
          size="small"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{ width: { sm: 320 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <Box sx={{ flex: 1 }} />
        <Typography variant="body2" color="text.secondary">
          {query ? `${shown.length} match${shown.length === 1 ? '' : 'es'} · ` : ''}
          {total !== undefined && total > loaded
            ? `Showing the newest ${loaded.toLocaleString()} of ${total.toLocaleString()}`
            : `${loaded.toLocaleString()} in all`}
        </Typography>
      </Stack>
      <Divider />
      {loading && <LinearProgress />}
      <TableContainer sx={{ maxHeight: '70vh' }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  align={column.align}
                  sx={{ minWidth: column.minWidth }}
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
                  <TableCell
                    key={column.key}
                    align={column.align}
                    sx={{
                      minWidth: column.minWidth,
                      maxWidth: column.maxWidth,
                      overflowWrap: column.maxWidth ? 'anywhere' : undefined,
                      whiteSpace: column.nowrap ? 'nowrap' : undefined,
                    }}
                  >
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
                    sx={{ py: 4, textAlign: 'center' }}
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
  );
}
