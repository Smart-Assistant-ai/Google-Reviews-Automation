import { Box } from '@mui/material';
import type { ReactNode } from 'react';
import { brand } from '../../theme';
import { accentColour, accentWash, type Accent } from '../manual/parts/accents';

const TABS: Accent[] = ['green', 'blue', 'purple', 'pink', 'amber'];

// The manual in miniature: its banner, its coloured tabs, and steps beside a picture. Drawn rather
// than photographed, so it is sharp at any size and follows light and dark mode.
export default function ManualCover() {
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        position: 'relative',
        height: '100%',
        overflow: 'hidden',
        background:
          theme.palette.mode === 'dark'
            ? 'linear-gradient(135deg, #4A3410, #2A1E0C)'
            : `linear-gradient(135deg, #FFE7B8, ${brand.star})`,
      })}
    >
      <Box
        sx={{
          position: 'absolute',
          top: '14%',
          left: '12%',
          right: '12%',
          bottom: 0,
          p: '3.5%',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.25,
          borderRadius: '10px 10px 0 0',
          bgcolor: 'background.paper',
          boxShadow: '0 12px 40px rgba(64, 40, 0, 0.28)',
        }}
      >
        <Box
          sx={{
            p: 1.5,
            borderRadius: '8px',
            background: `linear-gradient(120deg, #0B3028, ${brand.main})`,
          }}
        >
          <Line width="38%" height={9} colour="#fff" />
          <Line width="56%" height={5} colour="rgba(255,255,255,0.55)" top={0.75} />
        </Box>
        <Box sx={{ display: 'flex', gap: 0.75 }}>
          {TABS.map((accent, i) => (
            <Box
              key={accent}
              sx={(theme) => ({
                flex: 1,
                height: 14,
                borderRadius: 999,
                bgcolor: i === 0 ? accentColour(theme, accent) : accentWash(theme, accent),
              })}
            />
          ))}
        </Box>
        <Box sx={{ flex: 1, display: 'flex', gap: 2, minHeight: 0 }}>
          <Box sx={{ flex: 1, display: 'grid', gap: 1, alignContent: 'start' }}>
            {['82%', '64%', '74%'].map((width) => (
              <Box key={width} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box
                  sx={{
                    flexShrink: 0,
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    bgcolor: 'primary.main',
                  }}
                />
                <Box sx={{ flex: 1 }}>
                  <Line width={width} height={6} />
                </Box>
              </Box>
            ))}
          </Box>
          <Box
            sx={(theme) => ({
              flex: 1,
              p: 1.25,
              display: 'grid',
              gap: 0.75,
              alignContent: 'start',
              borderRadius: '8px 8px 0 0',
              bgcolor: accentWash(theme, 'green'),
            })}
          >
            <Bubble width="78%" colour="background.paper">
              <Box sx={{ display: 'flex', gap: 0.375 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Box
                    key={star}
                    sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: brand.star }}
                  />
                ))}
              </Box>
              <Line width="84%" height={4} top={0.625} />
            </Bubble>
            <Bubble width="78%" colour="primary.main" right>
              <Line width="90%" height={4} colour="rgba(255,255,255,0.85)" />
              <Line width="60%" height={4} colour="rgba(255,255,255,0.85)" top={0.5} />
            </Bubble>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

// A line of writing, too small to read.
function Line({
  width,
  height,
  colour = 'action.disabledBackground',
  top = 0,
}: {
  width: string;
  height: number;
  colour?: string;
  top?: number;
}) {
  return <Box sx={{ width, height, mt: top, borderRadius: 999, bgcolor: colour }} />;
}

// A review, or the reply to it on the right.
function Bubble({
  width,
  colour,
  right = false,
  children,
}: {
  width: string;
  colour: string;
  right?: boolean;
  children: ReactNode;
}) {
  return (
    <Box
      sx={{
        width,
        ml: right ? 'auto' : 0,
        p: 0.875,
        borderRadius: right ? '8px 8px 2px 8px' : '8px 8px 8px 2px',
        bgcolor: colour,
      }}
    >
      {children}
    </Box>
  );
}
