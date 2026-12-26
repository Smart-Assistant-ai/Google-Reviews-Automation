import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import { useId, type ReactNode } from 'react';

// Questions or problems to scan down, each opened with a click for its answer.
export default function Questions({ items }: { items: { q: string; a: ReactNode }[] }) {
  // Names each question and its answer, so a screen reader can tell which belongs to which. A page
  // can have more than one list.
  const list = useId();
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.25,
        // Each one opens without stretching the one beside it.
        alignItems: 'start',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
      }}
    >
      {items.map(({ q, a }, i) => (
        <Accordion
          key={q}
          disableGutters
          sx={{
            border: 1,
            borderColor: 'divider',
            borderRadius: '12px !important',
            bgcolor: 'background.default',
            '&::before': { display: 'none' },
            '&.Mui-expanded': { borderColor: 'primary.main' },
          }}
        >
          <AccordionSummary
            id={`${list}-question-${i}`}
            aria-controls={`${list}-answer-${i}`}
            expandIcon={<ExpandMoreRoundedIcon />}
            sx={{ px: 2 }}
          >
            <Typography component="span" sx={{ fontWeight: 600 }}>
              {q}
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 2, pt: 0, pb: 2 }}>
            <Typography component="div" color="text.secondary" sx={{ lineHeight: 1.65 }}>
              {a}
            </Typography>
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
}
