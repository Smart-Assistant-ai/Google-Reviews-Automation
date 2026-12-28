import { plansWith } from '@replypilot/shared';
import { useState, type ReactNode } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import FileDownloadRoundedIcon from '@mui/icons-material/FileDownloadRounded';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { chartColors } from '../theme/chartColors';
import { brand } from '../theme';
import { useBilling, useStats } from '../api/hooks';
import { useGoogleCheck } from '../api/useGoogleCheck';
import LoadFailed from '../components/LoadFailed';
import { managedLocations, useShell } from '../layout/ShellContext';
import Kpi from '../components/Kpi';
import Page, { SectionTitle } from '../components/Page';
import PlanUpsell from '../components/PlanUpsell';
import SentimentCard from '../components/SentimentCard';
import { downloadCsv, slug } from '../components/csv';
import { capitalize, plural } from '../components/format';

const RANGES = [
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
  { value: 365, label: '12m' },
];

const weekLabel = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

interface ChartCardProps {
  title: string;
  subtitle?: string;
  legend?: ReactNode;
  children: ReactNode;
  height?: number;
}

function ChartCard({ title, subtitle, legend, children, height = 260 }: ChartCardProps) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          spacing={1}
          sx={{ mb: 2 }}
        >
          <Box>
            <SectionTitle>{title}</SectionTitle>
            {subtitle && (
              <Typography variant="caption" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          {legend}
        </Stack>
        <Box sx={{ height }}>{children}</Box>
      </CardContent>
    </Card>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    // Kept on one line: beside a long title, the title wraps instead.
    <Stack direction="row" spacing={2} sx={{ flexShrink: 0 }}>
      {items.map((i) => (
        <Stack key={i.label} direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: i.color }} />
          <Typography variant="caption" color="text.secondary">
            {i.label}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}

interface TooltipEntry {
  dataKey?: string | number;
  name?: string;
  value?: number | string;
  color?: string;
  fill?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
  formatLabel?: (label: string) => string;
}

function ChartTooltip({ active, payload, label, formatLabel }: ChartTooltipProps) {
  const theme = useTheme();
  if (!active || !payload?.length) return null;
  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1.5,
        p: 1.25,
        boxShadow: theme.shadows[3],
      }}
    >
      <Typography variant="caption" sx={{ fontWeight: 600 }} component="div">
        {formatLabel && label ? formatLabel(label) : label}
      </Typography>
      {payload.map((p) => (
        <Stack key={p.dataKey} direction="row" spacing={1} alignItems="center">
          <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: p.color || p.fill }} />
          <Typography variant="caption" color="text.secondary">
            {p.name}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 600, ml: 'auto', pl: 2 }}>
            {p.value}
          </Typography>
        </Stack>
      ))}
    </Box>
  );
}

export default function Dashboard() {
  const theme = useTheme();
  const c = chartColors(theme.palette.mode);
  const [days, setDays] = useState(90);
  const { locationId, status } = useShell();
  const { data, error, isError, isFetching, refetch } = useStats(days, locationId);
  useGoogleCheck({ enabled: managedLocations(status).length > 0, locationId });
  // Waits for the plan, so the button never shows and then goes on a plan without it.
  const canDownload = useBilling().data?.limits.reportDownloads === true;

  // The weekly numbers behind the charts, for a spreadsheet or a report.
  const downloadReport = () => {
    if (!data) return;
    const place = status?.locations.find((l) => l.id === locationId)?.title;
    const range = RANGES.find((r) => r.value === days)?.label ?? `${days}d`;
    const today = new Date().toISOString().slice(0, 10);
    downloadCsv(`reviews-by-week-${range}-${place ? slug(place) : 'all-locations'}-${today}.csv`, [
      [
        'Week starting',
        'Reviews',
        'Average rating',
        '1 star',
        '2 stars',
        '3 stars',
        '4 stars',
        '5 stars',
      ],
      ...data.weekly.map((w) => [
        w.week.slice(0, 10),
        w.total,
        w.avgRating,
        w[1],
        w[2],
        w[3],
        w[4],
        w[5],
      ]),
    ]);
  };

  const axis = { fontSize: 12, fill: theme.palette.text.secondary };
  const weekly = (data?.weekly ?? []).map((w) => ({
    ...w,
    negative: w[1] + w[2],
    neutral: w[3],
    positive: w[4] + w[5],
  }));
  const topics = (data?.topics ?? []).map((t) => ({
    ...t,
    topic: capitalize(t.topic),
    complained: -t.negative,
    praised: t.positive,
  }));
  const maxStar = Math.max(1, ...(data?.starDistribution ?? []).map((s) => s.count));

  return (
    <Page
      title="Dashboard"
      subtitle="Your ratings, your reviews, and how fast you respond."
      actions={
        <>
          {canDownload && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<FileDownloadRoundedIcon />}
              onClick={downloadReport}
              disabled={!data?.weekly.length}
            >
              Download report
            </Button>
          )}
          <ToggleButtonGroup
            size="small"
            exclusive
            value={days}
            onChange={(_, v: number | null) => v && setDays(v)}
          >
            {RANGES.map((r) => (
              <ToggleButton key={r.value} value={r.value} sx={{ px: 2 }}>
                {r.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </>
      }
    >
      {!data && isError ? (
        <LoadFailed
          what="the dashboard"
          error={error}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : !data ? (
        <Box sx={{ p: 8, textAlign: 'center' }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={2}>
          <Grid item xs={6} md={3}>
            <Kpi
              label="Average rating"
              value={data.kpis.avgRating}
              suffix="/ 5"
              delta={data.kpis.avgRatingDelta}
            />
          </Grid>
          <Grid item xs={6} md={3}>
            <Kpi
              // The label reads with the number under it, so one review is "New review".
              label={data.kpis.totalReviews === 1 ? 'New review' : 'New reviews'}
              value={data.kpis.totalReviews}
              delta={data.kpis.totalReviews - data.kpis.previousTotal || null}
            />
          </Grid>
          <Grid item xs={6} md={3}>
            <Kpi
              label="Response rate"
              value={data.kpis.responseRate}
              suffix="%"
              hint={`${data.kpis.awaitingReply} awaiting reply`}
            />
          </Grid>
          <Grid item xs={6} md={3}>
            <Kpi
              label="Avg. response time"
              value={data.kpis.avgResponseHours}
              suffix="hrs"
              hint="From review to reply posted"
            />
          </Grid>

          {data.sentiment && (
            <Grid item xs={12}>
              <SentimentCard sentiment={data.sentiment} />
            </Grid>
          )}

          <Grid item xs={12} md={7}>
            <ChartCard title="Average rating by week" subtitle="1–5 stars">
              <ResponsiveContainer>
                <LineChart data={weekly} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke={c.grid} vertical={false} />
                  <XAxis
                    dataKey="week"
                    tickFormatter={weekLabel}
                    tick={axis}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    tick={axis}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip formatLabel={(l: string) => `Week of ${weekLabel(l)}`} />
                    }
                    cursor={{ stroke: theme.palette.text.secondary, strokeDasharray: '3 3' }}
                  />
                  <Line
                    animationDuration={500}
                    type="monotone"
                    dataKey="avgRating"
                    name="Avg rating"
                    stroke={c.line}
                    strokeWidth={2}
                    dot={{ r: 4, fill: c.line, stroke: c.surface, strokeWidth: 2 }}
                    activeDot={{ r: 6, stroke: c.surface, strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          </Grid>

          <Grid item xs={12} md={5}>
            <ChartCard title="Rating breakdown" subtitle={plural(data.kpis.totalReviews, 'review')}>
              <Stack spacing={1.75} sx={{ pt: 1 }}>
                {data.starDistribution.map((s) => (
                  <Stack key={s.stars} direction="row" spacing={1.5} alignItems="center">
                    <Typography variant="body2" sx={{ width: 28 }}>
                      {s.stars}★
                    </Typography>
                    <Box
                      sx={{
                        flex: 1,
                        height: 14,
                        bgcolor: 'action.hover',
                        borderRadius: 1,
                        overflow: 'hidden',
                      }}
                    >
                      <Box
                        sx={{
                          width: `${(s.count / maxStar) * 100}%`,
                          height: '100%',
                          bgcolor: brand.star,
                          borderRadius: 1,
                          transition: 'width .4s',
                        }}
                      />
                    </Box>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ width: 28, textAlign: 'right' }}
                    >
                      {s.count}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </ChartCard>
          </Grid>

          <Grid item xs={12} md={7}>
            <ChartCard
              title="Reviews per week"
              legend={
                <Legend
                  items={[
                    { label: '4–5★', color: c.positive },
                    { label: '3★', color: c.neutral },
                    { label: '1–2★', color: c.negative },
                  ]}
                />
              }
            >
              <ResponsiveContainer>
                <BarChart
                  data={weekly}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  barCategoryGap="30%"
                >
                  <CartesianGrid stroke={c.grid} vertical={false} />
                  <XAxis
                    dataKey="week"
                    tickFormatter={weekLabel}
                    tick={axis}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
                  <Tooltip
                    content={
                      <ChartTooltip formatLabel={(l: string) => `Week of ${weekLabel(l)}`} />
                    }
                    cursor={{ fill: theme.palette.action.hover }}
                  />
                  <Bar
                    animationDuration={500}
                    dataKey="negative"
                    name="1–2★"
                    stackId="s"
                    fill={c.negative}
                    stroke={c.surface}
                    strokeWidth={2}
                  />
                  <Bar
                    animationDuration={500}
                    dataKey="neutral"
                    name="3★"
                    stackId="s"
                    fill={c.neutral}
                    stroke={c.surface}
                    strokeWidth={2}
                  />
                  <Bar
                    animationDuration={500}
                    dataKey="positive"
                    name="4–5★"
                    stackId="s"
                    fill={c.positive}
                    stroke={c.surface}
                    strokeWidth={2}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </Grid>

          <Grid item xs={12} md={5}>
            {data.topics ? (
              <ChartCard
                title="What customers talk about"
                subtitle="Mentions in negative vs positive reviews"
                legend={
                  <Legend
                    items={[
                      { label: 'Complained', color: c.negative },
                      { label: 'Praised', color: c.positive },
                    ]}
                  />
                }
              >
                {topics.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Topics appear once reviews are analysed.
                  </Typography>
                ) : (
                  <ResponsiveContainer>
                    <BarChart
                      data={topics}
                      layout="vertical"
                      stackOffset="sign"
                      margin={{ top: 0, right: 8, left: 8, bottom: 0 }}
                      barCategoryGap="25%"
                    >
                      <CartesianGrid stroke={c.grid} horizontal={false} />
                      <XAxis
                        type="number"
                        tick={axis}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                        tickFormatter={(v: number) => String(Math.abs(v))}
                      />
                      <YAxis
                        type="category"
                        dataKey="topic"
                        tick={axis}
                        axisLine={false}
                        tickLine={false}
                        width={100}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => (
                          <ChartTooltip
                            active={active}
                            label={String(label)}
                            payload={payload?.map((p) => ({
                              dataKey: p.dataKey as string,
                              name: String(p.name),
                              color: p.color,
                              value: Math.abs(Number(p.value)),
                            }))}
                          />
                        )}
                        cursor={{ fill: theme.palette.action.hover }}
                      />
                      <Bar
                        animationDuration={500}
                        dataKey="complained"
                        name="Complained"
                        stackId="t"
                        fill={c.negative}
                        radius={[4, 0, 0, 4]}
                      />
                      <Bar
                        animationDuration={500}
                        dataKey="praised"
                        name="Praised"
                        stackId="t"
                        fill={c.positive}
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            ) : (
              <PlanUpsell title="What customers praise and complain about">
                See how each review feels, and the topics that come up most in good and bad ones.
                Sentiment analysis comes with the {plansWith('sentiment')}.
              </PlanUpsell>
            )}
          </Grid>
        </Grid>
      )}
    </Page>
  );
}
