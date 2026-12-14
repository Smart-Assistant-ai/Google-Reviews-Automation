import { APP_NAME } from '@replypilot/shared';
import type { BillingInvoice, InvoiceKind, InvoiceList, InvoiceState } from '@replypilot/shared';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  MenuItem,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { useBillingTimeZone } from '../../../components/billingZone';
import { downloadCsv, slug } from '../../../components/csv';
import { plural } from '../../../components/format';
import { SectionTitle } from '../../../components/Page';
import {
  KIND_LABELS,
  STATE_LABELS,
  invoiceDescription,
  invoiceStatus,
  money,
  shortDate,
} from './format';
import {
  NO_FILTER,
  RANGE_LABELS,
  filterInvoices,
  invoiceCsvRows,
  isFiltered,
  summarize,
  type DateRange,
  type HistoryFilter,
} from './history';

const today = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Box
      sx={(theme) => ({
        p: { xs: 1.25, sm: 2 },
        minWidth: 0,
        // A label that wraps on a phone pushes its figure down; this keeps the figures in line.
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderRadius: 1.5,
        border: 1,
        borderColor: 'divider',
        bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.06 : 0.03),
      })}
    >
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.3 }}>
        {label}
      </Typography>
      <Typography
        component="p"
        fontWeight={700}
        sx={{ mt: 0.5, fontSize: { xs: '1.05rem', sm: '1.5rem' }, lineHeight: 1.3 }}
        noWrap
        title={value}
      >
        {value}
      </Typography>
      {/* On a phone the three sit in one row, so only the figures show. */}
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: { xs: 'none', sm: 'block' } }}
      >
        {hint}
      </Typography>
    </Box>
  );
}

function Summary({ invoices }: { invoices: BillingInvoice[] }) {
  const summary = summarize(invoices);
  const paid = summary.paid.length
    ? summary.paid.map((total) => money(total.amount, total.currency)).join(' + ')
    : money(0, invoices[0]?.currency ?? 'usd');
  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 1, sm: 1.5 },
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      }}
    >
      <Stat
        label="Total paid"
        value={paid}
        hint={summary.refunded ? 'After refunds' : `Across ${plural(summary.payments, 'payment')}`}
      />
      <Stat
        label="Transactions"
        value={String(invoices.length)}
        hint={summary.owing ? `${summary.owing} still to pay` : 'Nothing owed'}
      />
      <Stat
        label="Success rate"
        value={summary.successRate === null ? '—' : `${summary.successRate}%`}
        hint={summary.successRate === null ? 'No charges yet' : 'Of charges that went through'}
      />
    </Box>
  );
}

function Filters({
  filter,
  onChange,
}: {
  filter: HistoryFilter;
  onChange: (next: HistoryFilter) => void;
}) {
  const set = (patch: Partial<HistoryFilter>) => onChange({ ...filter, ...patch });
  return (
    <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1.5} alignItems="center">
      <TextField
        select
        size="small"
        label="Dates"
        value={filter.range}
        onChange={(event) => set({ range: event.target.value as DateRange })}
        sx={{ minWidth: 150 }}
      >
        {(Object.keys(RANGE_LABELS) as DateRange[]).map((range) => (
          <MenuItem key={range} value={range}>
            {RANGE_LABELS[range]}
          </MenuItem>
        ))}
      </TextField>
      {filter.range === 'custom' && (
        <>
          <TextField
            type="date"
            size="small"
            label="From"
            value={filter.from}
            onChange={(event) => set({ from: event.target.value })}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: filter.to || today() }}
          />
          <TextField
            type="date"
            size="small"
            label="To"
            value={filter.to}
            onChange={(event) => set({ to: event.target.value })}
            InputLabelProps={{ shrink: true }}
            inputProps={{ min: filter.from || undefined, max: today() }}
          />
        </>
      )}
      <TextField
        select
        size="small"
        label="Status"
        value={filter.state}
        onChange={(event) => set({ state: event.target.value as InvoiceState | 'all' })}
        sx={{ minWidth: 150 }}
      >
        <MenuItem value="all">All statuses</MenuItem>
        {(Object.keys(STATE_LABELS) as InvoiceState[]).map((state) => (
          <MenuItem key={state} value={state}>
            {STATE_LABELS[state]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        size="small"
        label="Type"
        value={filter.kind}
        onChange={(event) => set({ kind: event.target.value as InvoiceKind | 'all' })}
        sx={{ minWidth: 140 }}
      >
        <MenuItem value="all">All types</MenuItem>
        {(Object.keys(KIND_LABELS) as InvoiceKind[]).map((kind) => (
          <MenuItem key={kind} value={kind}>
            {KIND_LABELS[kind]}
          </MenuItem>
        ))}
      </TextField>
      {isFiltered(filter) && (
        <Button size="small" onClick={() => onChange(NO_FILTER)}>
          Clear filters
        </Button>
      )}
    </Stack>
  );
}

function StatusCell({ invoice }: { invoice: BillingInvoice }) {
  const status = invoiceStatus(invoice);
  let note = '';
  if (invoice.state === 'failed' && invoice.nextAttemptAt) {
    note = `Retrying ${shortDate(invoice.nextAttemptAt)}`;
  } else if (status.label === 'Partly refunded') {
    note = `${money(invoice.refunded, invoice.currency)} back`;
  } else if (invoice.state === 'paid' && invoice.paidAt && invoice.total > 0) {
    note = `On ${shortDate(invoice.paidAt)}`;
  }
  return (
    <Stack spacing={0.25} alignItems="flex-start">
      <Chip
        size="small"
        label={status.label}
        color={status.tone}
        variant={status.tone === 'default' ? 'outlined' : 'filled'}
      />
      {note && (
        <Typography variant="caption" color="text.secondary" noWrap>
          {note}
        </Typography>
      )}
    </Stack>
  );
}

const owes = (invoice: BillingInvoice) =>
  invoice.amountDue > 0 && invoice.state !== 'void' && invoice.state !== 'paid';

// Pay now while something is owed, else a link to the invoice and receipt; the PDF either way.
function InvoiceActions({ invoice }: { invoice: BillingInvoice }) {
  const owing = owes(invoice);
  return (
    <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
      {owing && invoice.hostedUrl && (
        <Button
          size="small"
          variant="contained"
          color="error"
          href={invoice.hostedUrl}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ whiteSpace: 'nowrap' }}
        >
          Pay now
        </Button>
      )}
      {!owing && invoice.hostedUrl && (
        <Tooltip title="View invoice and receipt">
          <IconButton
            size="small"
            href={invoice.hostedUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View invoice ${invoice.number ?? ''}`}
          >
            <OpenInNewRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      {invoice.pdfUrl && (
        <Tooltip title="Download PDF">
          <IconButton
            size="small"
            href={invoice.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Download invoice ${invoice.number ?? ''} as PDF`}
          >
            <PictureAsPdfOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
}

function Amount({ invoice }: { invoice: BillingInvoice }) {
  return (
    <Box sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
      <Typography variant="body2" fontWeight={500}>
        {money(invoice.total, invoice.currency)}
      </Typography>
      {owes(invoice) && invoice.amountDue !== invoice.total && (
        <Typography variant="caption" color="error.main">
          {money(invoice.amountDue, invoice.currency)} due
        </Typography>
      )}
    </Box>
  );
}

function InvoiceRow({ invoice }: { invoice: BillingInvoice }) {
  return (
    <TableRow hover>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{shortDate(invoice.createdAt)}</TableCell>
      <TableCell>
        <Typography variant="body2">{invoiceDescription(invoice)}</Typography>
        {invoice.number && (
          <Typography variant="caption" color="text.secondary">
            {invoice.number}
          </Typography>
        )}
      </TableCell>
      <TableCell align="right">
        <Amount invoice={invoice} />
      </TableCell>
      <TableCell>
        <StatusCell invoice={invoice} />
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        <InvoiceActions invoice={invoice} />
      </TableCell>
    </TableRow>
  );
}

// The same invoice on a phone, where five columns don't fit: stacked, with nothing off-screen.
function InvoiceItem({ invoice }: { invoice: BillingInvoice }) {
  return (
    <Stack spacing={1} sx={{ py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
      <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="flex-start">
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" fontWeight={500}>
            {invoiceDescription(invoice)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {shortDate(invoice.createdAt)}
            {invoice.number ? ` · ${invoice.number}` : ''}
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Amount invoice={invoice} />
        </Box>
      </Stack>
      <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="center">
        <StatusCell invoice={invoice} />
        <InvoiceActions invoice={invoice} />
      </Stack>
    </Stack>
  );
}

const COLUMNS = ['Date', 'Description', 'Amount', 'Status', ''];

export default function BillingHistory({
  data,
  loading,
  failed,
  onRetry,
  workspaceName,
}: {
  data: InvoiceList | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  workspaceName: string;
}) {
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  const [filter, setFilter] = useState<HistoryFilter>(NO_FILTER);
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(10);
  const all = useMemo(() => data?.invoices ?? [], [data]);
  // Not kept between draws: the calendar ranges count days in Stripe's zone, which can arrive
  // after the invoices, and filtering a few hundred rows is quick.
  useBillingTimeZone();
  const shown = filterInvoices(all, filter);
  // The page asked for, or the last one there is when the invoices have changed underneath it.
  const current = Math.min(page, Math.max(0, Math.ceil(shown.length / perPage) - 1));
  const pageRows = shown.slice(current * perPage, current * perPage + perPage);

  const changeFilter = (next: HistoryFilter) => {
    setFilter(next);
    setPage(0);
  };

  const exportCsv = () =>
    downloadCsv(
      `${slug(APP_NAME)}-invoices-${slug(workspaceName) || 'workspace'}-${today()}.csv`,
      invoiceCsvRows(shown),
    );

  return (
    <Card>
      <CardContent>
        <Stack spacing={2.5}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <SectionTitle>Billing history</SectionTitle>
            <Box sx={{ flex: 1 }} />
            <Tooltip
              title={
                shown.length
                  ? `Download ${plural(shown.length, 'invoice')} as a spreadsheet`
                  : 'Nothing to export'
              }
            >
              <span>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DownloadRoundedIcon />}
                  disabled={!shown.length}
                  onClick={exportCsv}
                >
                  Export CSV
                </Button>
              </span>
            </Tooltip>
          </Stack>

          {failed && !data ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={onRetry}>
                  Try again
                </Button>
              }
            >
              Your invoices couldn&apos;t be loaded from Stripe just now.
            </Alert>
          ) : loading && !data ? (
            <Stack spacing={1}>
              <Skeleton variant="rounded" height={88} />
              {[0, 1, 2, 3].map((n) => (
                <Skeleton key={n} height={36} />
              ))}
            </Stack>
          ) : all.length === 0 ? (
            <Stack alignItems="center" spacing={1} sx={{ py: 4, textAlign: 'center' }}>
              <ReceiptLongRoundedIcon sx={{ fontSize: 36, color: 'text.disabled' }} />
              <Typography fontWeight={500}>No invoices yet</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
                Each one appears here as soon as Stripe makes it, starting with the plan&apos;s
                first, with a PDF to download.
              </Typography>
            </Stack>
          ) : (
            <>
              <Filters filter={filter} onChange={changeFilter} />
              <Summary invoices={shown} />
              {shown.length === 0 ? (
                <Stack alignItems="center" spacing={1} sx={{ py: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    No invoices match these filters.
                  </Typography>
                  <Button size="small" onClick={() => changeFilter(NO_FILTER)}>
                    Clear filters
                  </Button>
                </Stack>
              ) : (
                <Box>
                  {phone ? (
                    <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
                      {pageRows.map((invoice) => (
                        <InvoiceItem key={invoice.id} invoice={invoice} />
                      ))}
                    </Box>
                  ) : (
                    <TableContainer sx={{ overflowX: 'auto' }}>
                      <Table size="small" sx={{ minWidth: 600 }}>
                        <TableHead>
                          <TableRow>
                            {COLUMNS.map((label, i) => (
                              <TableCell
                                key={label || 'actions'}
                                align={i === 2 || i === 4 ? 'right' : 'left'}
                              >
                                {label}
                              </TableCell>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {pageRows.map((invoice) => (
                            <InvoiceRow key={invoice.id} invoice={invoice} />
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                  {shown.length > 10 && (
                    <TablePagination
                      component="div"
                      count={shown.length}
                      page={current}
                      onPageChange={(_, next) => setPage(next)}
                      rowsPerPage={perPage}
                      onRowsPerPageChange={(event) => {
                        setPerPage(Number(event.target.value));
                        setPage(0);
                      }}
                      rowsPerPageOptions={[10, 25, 50]}
                    />
                  )}
                </Box>
              )}
              {data?.more && (
                <Typography variant="caption" color="text.secondary">
                  Showing the latest {all.length} invoices. Older ones are in Manage on Stripe.
                </Typography>
              )}
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
