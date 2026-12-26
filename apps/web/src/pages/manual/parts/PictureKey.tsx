import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { brand } from '../../../theme';

// What the numbers drawn on a picture point at. The badges look the same as the ones on it.
export default function PictureKey({ items }: { items: { title: string; body: ReactNode }[] }) {
  return (
    <Box
      component="ol"
      sx={{
        m: 0,
        p: 0,
        listStyle: 'none',
        display: 'grid',
        columnGap: 4,
        rowGap: 2,
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
      }}
    >
      {items.map((item, i) => (
        <Box component="li" key={item.title} sx={{ display: 'flex', gap: 1.5 }}>
          <Box
            sx={{
              flexShrink: 0,
              width: 26,
              height: 26,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              fontSize: 13,
              fontWeight: 700,
              color: '#1B1300',
              bgcolor: brand.star,
            }}
          >
            {i + 1}
          </Box>
          <Box>
            <Typography component="div" sx={{ fontWeight: 600, lineHeight: 1.6 }}>
              {item.title}
            </Typography>
            <Typography
              variant="body2"
              component="div"
              color="text.secondary"
              sx={{ lineHeight: 1.6 }}
            >
              {item.body}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
