import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { TOUR_VIDEO } from './links';
import VideoPlayer from './VideoPlayer';

const COVERS = [
  'Connecting Google and choosing locations',
  'Checking, rewriting and posting a reply',
  'Setting the voice replies are written in',
  'The dashboard, your team and billing',
];

// The quickest way in, so it comes before the written guide.
export default function TourCard() {
  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: { xs: 2, md: 3 } } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.7fr) minmax(0, 1fr)' },
            gap: { xs: 2.5, lg: 4 },
            alignItems: 'center',
          }}
        >
          <VideoPlayer />
          <Stack spacing={1.5} useFlexGap alignItems="flex-start">
            <Typography variant="h6" component="h2">
              Watch the {TOUR_VIDEO.minutes}-minute tour
            </Typography>
            <Typography variant="body2" color="text.secondary">
              See everything once, from connecting Google to your first posted reply.
            </Typography>
            <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
              {COVERS.map((item) => (
                <Stack component="li" direction="row" spacing={1} key={item}>
                  <CheckRoundedIcon color="primary" sx={{ fontSize: 20 }} />
                  <Typography variant="body2">{item}</Typography>
                </Stack>
              ))}
            </Stack>
            <Button
              size="small"
              href={TOUR_VIDEO.url}
              target="_blank"
              rel="noopener noreferrer"
              endIcon={<OpenInNewRoundedIcon />}
              sx={{ ml: '-5px' }}
            >
              Not playing? Open it in a new tab
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
