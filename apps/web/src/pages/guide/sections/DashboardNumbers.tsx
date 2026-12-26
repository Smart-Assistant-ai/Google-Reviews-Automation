import { plansWith } from '@replypilot/shared';
import LookupTable from '../LookupTable';
import { Go, Text } from '../Text';

export default function DashboardNumbers() {
  return (
    <>
      <Text>
        The <Go to="/dashboard">Dashboard</Go> shows your rating, how fast you answer, and what
        customers talk about. Pick <strong>30d</strong>, <strong>90d</strong> or{' '}
        <strong>12m</strong> at the top, and use <strong>Location</strong> on the left to look at
        one place.
      </Text>
      <LookupTable
        label="What each dashboard number tells you"
        head={['On the Dashboard', 'What it tells you']}
        rows={[
          ['Average rating', 'Your star average for the period'],
          ['New reviews', 'How many arrived, compared with the period before'],
          ['Response rate', "The share you've answered, and how many are waiting"],
          ['Avg. response time', 'Hours from a review arriving to your reply'],
          ['How reviews feel', 'Positive, neutral and negative, from the words people wrote'],
          ['Average rating by week', "Whether you're going up or down"],
          ['Rating breakdown', 'How many reviews have each star rating'],
          ['What customers talk about', 'The topics they praise and complain about most'],
        ]}
      />
      <Text>
        How reviews feel and what customers talk about come with the {plansWith('sentiment')}.{' '}
        <strong>Download report</strong>, on the {plansWith('reportDownloads')}, saves the numbers
        as a spreadsheet file.
      </Text>
    </>
  );
}
