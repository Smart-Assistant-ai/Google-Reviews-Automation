import {
  APP_NAME,
  GOOGLE_REPLY_MAX_BYTES as MAX_BYTES,
  byteLength,
  hasAtLeast,
  type Review,
} from '@replypilot/shared';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  AlertTitle,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  Menu,
  MenuItem,
  Skeleton,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
  type ChipProps,
} from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import OutlinedFlagRoundedIcon from '@mui/icons-material/OutlinedFlagRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import Highlight from './Highlight';
import Stars from './Stars';
import StatusChip from './StatusChip';
import { afterReplyChange } from './replyBox';
import { LANGUAGE_NAMES, capitalize, timeAgo } from './format';
import { ApiError, api } from '../api/client';
import { useRefreshWorkspaceData, useWorkspaceId, wsPath } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';

const REWRITES = [
  { label: 'Regenerate', instructions: undefined },
  { label: 'Make it shorter', instructions: 'Make it shorter, 1-2 sentences.' },
  { label: 'More apologetic', instructions: 'Be more apologetic and empathetic.' },
  { label: 'More formal', instructions: 'Use a more formal, professional tone.' },
  { label: 'Mention a return visit', instructions: 'Warmly invite them to visit again.' },
];
// What to change for the reasons Google gives most often. Any other reason falls back to a plain retry.
const VIOLATIONS: Record<string, string> = {
  ADVERTISING_AND_SOLICITATION:
    'Remove any offers, discounts, contact details or links, then post again.',
  PERSONAL_INFO: 'Remove any personal details, then post again.',
  OBSCENITY_AND_PROFANITY: 'Remove any swearing, then post again.',
  OFFENSIVE: 'Rewrite it politely, then post again.',
  HARASSMENT: 'Keep it about the experience, not the person, then post again.',
  OFF_TOPIC: 'Keep it about what the review says, then post again.',
};
const ON_GOOGLE = ['pending', 'live', 'posting'];
const SENTIMENT_COLOR: Record<string, ChipProps['color']> = {
  positive: 'success',
  neutral: 'default',
  negative: 'error',
};

interface Props {
  review: Review;
  // The inbox search, marked in the review so it's clear why it matched.
  highlight?: string;
  onUpdated: (review: Review) => void;
  onBack: (() => void) | null;
}

export default function ReviewDetail({ review, highlight, onUpdated, onBack }: Props) {
  const workspaceId = useWorkspaceId();
  const path = wsPath(workspaceId, `/reviews/${review.id}/reply`);
  const [text, setText] = useState(review.reply?.text ?? '');
  const [busy, setBusy] = useState('');
  // One action at a time. A second click on Delete reply, while its box was closing, sent a second
  // delete for a reply the first had already removed.
  const running = useRef(false);
  const [error, setError] = useState('');
  // "Write my own" opens an empty box, so its hint shows until the owner starts typing.
  const [writing, setWriting] = useState(false);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [editingPosted, setEditingPosted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState('');
  // Google refused the account just now, before the review on screen could know it.
  const [refused, setRefused] = useState(false);
  // Google said just now that the review is gone, before the review on screen could know it.
  const [gone, setGone] = useState(false);
  // The reply on Google changed while the person was typing here.
  const [changedMeanwhile, setChangedMeanwhile] = useState(false);
  const refresh = useRefreshWorkspaceData();
  const { workspace } = useAuth();
  const isAdmin = !!workspace && hasAtLeast(workspace.role, 'admin');

  const reply = review.reply;
  const status = review.status;
  const posted = ON_GOOGLE.includes(status);
  const saved = reply?.text ?? '';
  // A draft waits here while Google shows another reply.
  const onGoogle = reply?.onGoogle ?? null;
  // The saved text the box started from, to tell the person's own typing from it.
  const startedFrom = useRef(saved);
  const box = useRef({ text, editing: editingPosted });
  box.current = { text, editing: editingPosted };
  const showSaved = (value: string) => {
    startedFrom.current = value;
    setText(value);
    setEditingPosted(false);
    setChangedMeanwhile(false);
    setWriting(false);
  };
  // The reply changed under the open review: a draft finished, or it changed on Google.
  useEffect(() => {
    const next = afterReplyChange(box.current, startedFrom.current, saved, posted);
    setChangedMeanwhile(next.editing && next.text !== saved && startedFrom.current !== saved);
    startedFrom.current = saved;
    setText(next.text);
    setEditingPosted(next.editing);
    setError('');
    if (!posted) setConfirmDelete(false);
    if (saved) setWriting(false);
  }, [saved, reply?.state, posted]);
  useEffect(() => setRefused(false), [review.id]);
  // The latest copy of the review decides once it arrives, so one Google lists again can be
  // answered without picking another review first.
  useEffect(() => setGone(false), [review.id, review.removedOnGoogle]);

  // done says what happened, from the review the API sent back, or nothing when there's no news.
  const run = async (
    key: string,
    fn: () => Promise<Review>,
    done?: (updated: Review) => string | null,
  ) => {
    if (running.current) return;
    running.current = true;
    setBusy(key);
    setError('');
    try {
      const updated = await fn();
      // What they asked for, so the box shows the outcome rather than what was typed before it.
      showSaved(updated.reply?.text ?? '');
      onUpdated(updated);
      const message = done?.(updated);
      if (message) setToast(message);
    } catch (err) {
      // The reconnect box below explains this one and shows where to fix it.
      if (err instanceof ApiError && err.code === 'google_reconnect_needed') setRefused(true);
      // So does the box for a review gone from Google. The inbox is read again so it drops out.
      else if (err instanceof ApiError && err.code === 'review_removed') {
        setGone(true);
        void refresh();
      } else if (err instanceof ApiError && err.code === 'answered_on_google') {
        // Nothing was sent. The box with the reply on Google comes with the fresh copy.
        setToast('Not posted. This review already has a reply on Google.');
        void refresh();
      } else {
        setError((err as Error).message);
        // The reply they wanted to keep has just gone, so the notice about it goes too.
        if (err instanceof ApiError && err.code === 'nothing_on_google') void refresh();
      }
    } finally {
      running.current = false;
      setBusy('');
    }
  };

  const regenerate = (instructions?: string) =>
    run('regen', () => api.post<Review>(`${path}/regenerate`, { instructions }));
  const post = () => {
    const updating = editingPosted;
    return run(
      'post',
      // With the reply on Google in front of them, posting means putting this one in its place.
      () => api.post<Review>(`${path}/post`, { text, ...(onGoogle ? { replace: true } : {}) }),
      // A post that Google refused comes back as rejected or failed, and the alert explains it.
      (updated) =>
        ON_GOOGLE.includes(updated.status)
          ? updating
            ? 'Reply updated on Google'
            : 'Reply sent to Google'
          : null,
    );
  };
  const saveDraft = () =>
    run(
      'save',
      () => api.put<Review>(path, { text }),
      () => 'Draft saved',
    );
  const remove = () =>
    run(
      'delete',
      () => api.delete<Review>(path),
      () => 'Reply deleted from Google',
    );
  const keepGoogle = () =>
    run(
      'keep',
      () => api.post<Review>(`${path}/keep-google`),
      () => 'Kept the reply on Google',
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.trim());
      setToast('Reply copied');
    } catch {
      setToast('Could not copy. Select the text and copy it instead.');
    }
  };

  const bytes = byteLength(text);
  const editable =
    ['draft', 'rejected', 'failed', 'needs_reply', 'backlog'].includes(status) || editingPosted;
  const dirty = text !== saved;
  // The reply on Google that posting from here would replace, when the person may not know of it.
  const theirs = onGoogle?.text ?? (editingPosted && changedMeanwhile ? saved : null);
  const reconnect = review.reconnectNeeded || refused;
  const removed = review.removedOnGoogle || gone;
  // Any of these and nothing can reach Google from here, though the reply can still be edited and saved.
  const postingOff = review.postingOff || reconnect || removed;

  return (
    <Stack sx={{ height: '100%', overflowY: 'auto' }}>
      <Box sx={{ p: { xs: 2, md: 4 } }}>
        {onBack && (
          <Button startIcon={<ArrowBackRoundedIcon />} onClick={onBack} sx={{ mb: 2, ml: -1 }}>
            All reviews
          </Button>
        )}
        <Stack direction="row" spacing={2} alignItems="center">
          <Avatar
            src={review.reviewerPhotoUrl || undefined}
            sx={{ bgcolor: 'primary.main', width: 44, height: 44 }}
          >
            {(review.reviewerName ?? '?')[0]}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" noWrap>
              <Highlight text={review.reviewerName ?? 'Reviewer'} query={highlight} />
            </Typography>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={{ xs: 0.25, sm: 1 }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
            >
              <Stars value={review.starRating} />
              <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: '100%' }}>
                {timeAgo(review.createTime)} · {review.location.title}
              </Typography>
            </Stack>
          </Box>
          <StatusChip status={status} size="medium" />
        </Stack>

        <Typography sx={{ mt: 3, fontSize: 17, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
          {review.comment ? (
            <Highlight text={review.comment} query={highlight} />
          ) : (
            <Box component="span" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>
              {review.purged
                ? 'Removed after 30 days, as Google requires. It comes back if Google still lists this review.'
                : 'Rating only, no written review.'}
            </Box>
          )}
        </Typography>

        <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
          {review.sentiment && (
            <Chip
              size="small"
              label={review.sentiment}
              color={SENTIMENT_COLOR[review.sentiment] ?? 'default'}
              variant="outlined"
            />
          )}
          {review.language && review.language !== 'en' && (
            <Chip
              size="small"
              label={LANGUAGE_NAMES[review.language] ?? review.language}
              variant="outlined"
            />
          )}
          {review.topics.map((t) => (
            <Chip key={t} size="small" label={capitalize(t)} />
          ))}
        </Stack>
      </Box>

      <Divider />

      <Box sx={{ p: { xs: 2, md: 4 }, flex: 1 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {reconnect && (editable || posted) && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={
              isAdmin && (
                <Button
                  color="inherit"
                  size="small"
                  component={RouterLink}
                  to="/settings?tab=google"
                >
                  Reconnect
                </Button>
              )
            }
          >
            Google no longer lets {APP_NAME} use the Google account connected to{' '}
            {review.location.title}, so replies can&apos;t be posted or deleted.{' '}
            {isAdmin
              ? 'Reconnect it, then try again. Your reply stays saved here.'
              : 'Ask an admin of this workspace to reconnect it. Your reply stays saved here.'}
          </Alert>
        )}

        {removed && (
          <Alert severity="info" sx={{ mb: 2 }}>
            This review is no longer on Google, so it can&apos;t be answered. The reviewer may have
            deleted or changed it, and it has left your inbox.
          </Alert>
        )}

        {review.postingOff && !removed && (editable || posted) && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Posting to Google is switched off on this server, so replies can&apos;t be posted,
            updated or deleted here. You can still edit, save and copy them.
          </Alert>
        )}

        {/* A review gone from Google has no reply there either, so its notice above says it all. */}
        {status === 'rejected' && !removed && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Google rejected this reply
            {reply?.policyViolation
              ? ` (${reply.policyViolation.replace(/_/g, ' ').toLowerCase()})`
              : ''}
            .{' '}
            {(reply?.policyViolation && VIOLATIONS[reply.policyViolation]) ||
              'Edit it and post again.'}
          </Alert>
        )}
        {status === 'failed' && !removed && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Couldn&apos;t post: {reply?.error}
          </Alert>
        )}

        {status === 'pending' && !removed && (
          <Alert severity="warning" variant="outlined" sx={{ mb: 2 }}>
            Posted. Google is reviewing the reply; this usually takes a few minutes.
          </Alert>
        )}
        {status === 'live' && !removed && (
          <Alert severity="success" variant="outlined" sx={{ mb: 2 }}>
            Live on Google{reply?.source === 'google' ? ` · not written in ${APP_NAME}` : ''}.
          </Alert>
        )}
        {review.changedAfterReply && !removed && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {review.reviewerName ?? 'The customer'} changed this review after your reply. Check that
            your reply still fits.
          </Alert>
        )}
        {theirs !== null && !removed && (
          <Alert severity="info" sx={{ mb: 2, '& .MuiAlert-message': { width: '100%' } }}>
            <AlertTitle>
              {onGoogle
                ? 'This review already has a reply on Google'
                : 'The reply on Google changed while you were typing'}
            </AlertTitle>
            <Typography
              variant="body2"
              sx={{ whiteSpace: 'pre-wrap', maxHeight: 160, overflowY: 'auto' }}
            >
              {theirs}
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              sx={{ mt: 1.5, flexWrap: 'wrap', columnGap: 1.5, rowGap: 1 }}
            >
              <Button
                size="small"
                color="inherit"
                variant="outlined"
                onClick={() => (onGoogle ? void keepGoogle() : showSaved(saved))}
                disabled={!!busy}
              >
                Keep this reply
              </Button>
              <Typography variant="caption">Or post yours below to replace it.</Typography>
            </Stack>
          </Alert>
        )}

        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
          <AutoAwesomeRoundedIcon fontSize="small" color="primary" />
          <Typography variant="subtitle2" sx={{ flex: 1 }}>
            {posted && !editingPosted
              ? 'Your reply'
              : editingPosted || reply?.source === 'human'
                ? 'Your draft'
                : 'AI draft'}
          </Typography>
          {!!text.trim() && status !== 'drafting' && busy !== 'regen' && (
            <Tooltip title="Copy reply">
              <IconButton size="small" onClick={() => void copy()} aria-label="Copy reply">
                <ContentCopyRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {editable && (
            <>
              <Button
                size="small"
                startIcon={<RefreshRoundedIcon />}
                onClick={(e) => setMenu(e.currentTarget)}
                disabled={!!busy || removed}
              >
                Rewrite
              </Button>
              <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
                {REWRITES.map((r) => (
                  <MenuItem
                    key={r.label}
                    onClick={() => {
                      setMenu(null);
                      void regenerate(r.instructions);
                    }}
                  >
                    {r.label}
                  </MenuItem>
                ))}
              </Menu>
            </>
          )}
          {posted && !editingPosted && (
            <>
              <Tooltip title="Edit reply">
                <IconButton size="small" onClick={() => setEditingPosted(true)}>
                  <EditRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Delete reply from Google">
                {/* A span, because a tooltip can't listen to a disabled button. */}
                <span>
                  <IconButton
                    size="small"
                    onClick={() => setConfirmDelete(true)}
                    disabled={!!busy || postingOff}
                    aria-label="Delete reply from Google"
                  >
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </>
          )}
        </Stack>

        {status === 'drafting' || busy === 'regen' ? (
          <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
            <Skeleton width="90%" />
            <Skeleton width="95%" />
            <Skeleton width="60%" />
            <Typography variant="caption" color="text.secondary">
              Writing a reply in your voice…
            </Typography>
          </Box>
        ) : !reply && !text && !editable ? null : (
          <>
            {!reply && (status === 'needs_reply' || status === 'backlog') && !text && !writing ? (
              <Stack direction="row" spacing={1.5}>
                <Button
                  variant="contained"
                  startIcon={<AutoAwesomeRoundedIcon />}
                  onClick={() => void regenerate()}
                  disabled={!!busy || removed}
                >
                  Draft reply with AI
                </Button>
                <Button onClick={() => setWriting(true)}>Write my own</Button>
              </Stack>
            ) : (
              <>
                <TextField
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  multiline
                  minRows={5}
                  fullWidth
                  disabled={!editable}
                  placeholder={`Write your reply to ${review.reviewerName ?? 'this reviewer'} here…`}
                  autoFocus={writing}
                />
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{ mt: 1.5, flexWrap: 'wrap', gap: 1 }}
                >
                  {/* Google's limit is in bytes, which means nothing to an owner, so it only
                      speaks up near the limit. */}
                  <Typography
                    variant="caption"
                    color={bytes > MAX_BYTES ? 'error' : 'text.secondary'}
                    sx={{ flex: 1 }}
                  >
                    {bytes > MAX_BYTES
                      ? 'Too long for Google. Please shorten it.'
                      : bytes > MAX_BYTES * 0.85
                        ? 'Close to the length Google allows.'
                        : ''}
                  </Typography>
                  {editable && (
                    <>
                      {dirty && (
                        <Button onClick={() => void saveDraft()} disabled={!!busy}>
                          Save draft
                        </Button>
                      )}
                      {editingPosted && (
                        <Button
                          onClick={() => {
                            setEditingPosted(false);
                            setText(saved);
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        variant="contained"
                        endIcon={<SendRoundedIcon />}
                        onClick={() => void post()}
                        disabled={!!busy || postingOff || !text.trim() || bytes > MAX_BYTES}
                      >
                        {theirs !== null
                          ? 'Replace reply'
                          : editingPosted
                            ? 'Update reply'
                            : 'Post reply'}
                      </Button>
                    </>
                  )}
                </Stack>
              </>
            )}
          </>
        )}

        <Link
          href="https://support.google.com/business/answer/4596773"
          target="_blank"
          rel="noopener"
          variant="body2"
          color="text.secondary"
          underline="hover"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 4 }}
        >
          <OutlinedFlagRoundedIcon fontSize="inherit" /> Report this review to Google
        </Link>
      </Box>

      {/* Deleting takes the reply off Google straight away, so it is never one click. */}
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete this reply from Google?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Customers will no longer see your reply to {review.reviewerName ?? 'this reviewer'}. You
            can write a new one afterwards.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>Keep it</Button>
          <Button
            color="error"
            variant="contained"
            disabled={!!busy}
            onClick={() => {
              setConfirmDelete(false);
              void remove();
            }}
          >
            Delete reply
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={!!toast}
        autoHideDuration={3000}
        onClose={() => setToast('')}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Stack>
  );
}
