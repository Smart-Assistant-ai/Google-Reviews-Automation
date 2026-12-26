import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import { Box, Button, Stack, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Page from '../../components/Page';
import { useActiveSection } from '../../components/useActiveSection';
import Contents from '../manual/Contents';
import { GUIDE_PDF_URL } from './links';
import Section from '../manual/Section';
import SetupPrompt from './SetupPrompt';
import TopicPicker from '../manual/TopicPicker';
import { TOPICS } from '../manual/topics';
import TourCard from './TourCard';
import { useTopicScroll } from '../manual/useTopicScroll';

const TOPIC_IDS = TOPICS.map((topic) => topic.id);

export default function GuidePage() {
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('lg'));
  const active = useActiveSection(TOPIC_IDS, true);
  useTopicScroll();

  return (
    <Page
      title="User guide"
      subtitle="Watch the short tour, or look up any step below."
      actions={
        <Button
          variant="outlined"
          size="small"
          href={GUIDE_PDF_URL}
          target="_blank"
          rel="noopener noreferrer"
          startIcon={<PictureAsPdfOutlinedIcon />}
        >
          Open as PDF
        </Button>
      }
    >
      <SetupPrompt />
      <TourCard />
      <Box
        sx={{
          mt: { xs: 2, lg: 5 },
          display: { lg: 'grid' },
          gridTemplateColumns: 'minmax(0, 1fr) 240px',
          gap: 6,
        }}
      >
        {!wide && <TopicPicker active={active} />}
        <Stack spacing={6} sx={{ mt: { xs: 3, lg: 0 }, maxWidth: 760 }}>
          {TOPICS.map(({ id, title, Body }) => (
            <Section key={id} id={id} title={title}>
              <Body />
            </Section>
          ))}
        </Stack>
        {wide && <Contents active={active} />}
      </Box>
    </Page>
  );
}
