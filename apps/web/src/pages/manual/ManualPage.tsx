import { Container } from '@mui/material';
import { useLocation } from 'react-router-dom';
import PublicLayout from '../../components/PublicLayout';
import ManualHero from './ManualHero';
import TopicPager from './TopicPager';
import TopicPanel from './TopicPanel';
import { topicIndex } from './topics';
import TopicTabs from './TopicTabs';

// The user manual, on the public site rather than inside the app, so it can be read next to the
// app, sent to a teammate or opened before signing up. The address says which topic is open.
export default function ManualPage() {
  const current = topicIndex(useLocation().hash);
  return (
    <PublicLayout>
      <ManualHero />
      <TopicTabs current={current} />
      <Container maxWidth="lg" sx={{ pt: { xs: 2, md: 3 }, pb: { xs: 7, md: 10 } }}>
        <TopicPanel current={current} />
        <TopicPager current={current} />
      </Container>
    </PublicLayout>
  );
}
