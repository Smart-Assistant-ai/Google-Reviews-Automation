import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';

// A block, so it sits in the middle of its row rather than on the line text would.
const ICON = { display: 'block', fontSize: 20 };

// Whether a plan has something, quicker to scan than the words. Screen readers get the words.
export default function YesNo({ yes }: { yes: boolean }) {
  return yes ? (
    <CheckCircleRoundedIcon color="primary" titleAccess="Yes" sx={ICON} />
  ) : (
    <RemoveRoundedIcon color="disabled" titleAccess="No" sx={ICON} />
  );
}
