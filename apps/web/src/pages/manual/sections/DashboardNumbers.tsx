import { plansWith } from '@replypilot/shared';
import BarChartRoundedIcon from '@mui/icons-material/BarChartRounded';
import ForumRoundedIcon from '@mui/icons-material/ForumRounded';
import QuickreplyRoundedIcon from '@mui/icons-material/QuickreplyRounded';
import RateReviewRoundedIcon from '@mui/icons-material/RateReviewRounded';
import SentimentSatisfiedAltRoundedIcon from '@mui/icons-material/SentimentSatisfiedAltRounded';
import SpeedRoundedIcon from '@mui/icons-material/SpeedRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import dashboard from '../images/dashboard.webp';
import topics from '../images/topics.webp';
import InfoCards from '../parts/InfoCards';
import Lead from '../parts/Lead';
import Note from '../parts/Note';
import Part from '../parts/Part';
import Picture from '../parts/Picture';
import Go from '../parts/Go';

const DASHBOARD = {
  src: dashboard,
  width: 1920,
  height: 1140,
  alt: 'The Dashboard, with ratings, response rate and how reviews feel',
};

const TOPICS = {
  src: topics,
  width: 1536,
  height: 670,
  alt: 'Reviews per week, and what customers praise and complain about',
};

export default function DashboardNumbers() {
  return (
    <>
      <Lead>
        <strong>
          The <Go to="/dashboard">Dashboard</Go> shows how you&apos;re doing at a glance.
        </strong>{' '}
        Pick <strong>30d</strong>, <strong>90d</strong> or <strong>12m</strong> at the top, and use{' '}
        <strong>Location</strong> on the left to look at one place.
      </Lead>
      <Picture picture={DASHBOARD} />
      <Part title="What each number tells you">
        <InfoCards
          columns={4}
          cards={[
            {
              icon: <StarRoundedIcon />,
              title: 'Average rating',
              body: 'Your star average for the period.',
            },
            {
              icon: <RateReviewRoundedIcon />,
              title: 'New reviews',
              body: 'How many arrived, compared with the period before.',
            },
            {
              icon: <QuickreplyRoundedIcon />,
              title: 'Response rate',
              body: "The share you've answered, and how many are waiting.",
            },
            {
              icon: <SpeedRoundedIcon />,
              title: 'Avg. response time',
              body: 'Hours from a review arriving to your reply.',
            },
            {
              icon: <SentimentSatisfiedAltRoundedIcon />,
              title: 'How reviews feel',
              body: 'Positive, neutral or negative, from the words people wrote.',
            },
            {
              icon: <TrendingUpRoundedIcon />,
              title: 'Average rating by week',
              body: "Whether you're going up or down.",
            },
            {
              icon: <BarChartRoundedIcon />,
              title: 'Rating breakdown',
              body: 'How many reviews have each star rating.',
            },
            {
              icon: <ForumRoundedIcon />,
              title: 'What customers talk about',
              body: 'What they praise and complain about most.',
            },
          ]}
        />
      </Part>
      <Part
        title="See what customers talk about"
        intro="Praise shows what to keep doing. Complaints that come up again and again show what to fix first."
      >
        <Picture picture={TOPICS} />
      </Part>
      <Note kind="info" title="Which plan has what:">
        how reviews feel and what customers talk about come with the {plansWith('sentiment')}.{' '}
        <strong>Download report</strong>, which saves the numbers as a spreadsheet file, comes with
        the {plansWith('reportDownloads')}.
      </Note>
    </>
  );
}
