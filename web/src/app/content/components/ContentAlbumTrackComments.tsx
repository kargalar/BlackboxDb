'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { X } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useLoginRequired } from '@/components/atoms/LoginRequiredDialog';
import { useAuth } from '@/contexts/AuthContext';
import {
  ADD_MUSIC_TRACK_COMMENT,
  DELETE_MUSIC_TRACK_COMMENT,
  EDIT_MUSIC_TRACK_COMMENT,
  MUSIC_TRACK_COMMENTS,
  type MusicTrackTarget,
} from '@/services/graphql/musicTrackFeedback';

const buttonClass =
  'rounded-lg border border-white/15 px-3 py-1.5 text-sm text-white hover:bg-white/10 disabled:opacity-50';
const fieldClass = 'w-full rounded-lg border border-white/15 bg-neutral-900 p-2 text-sm text-white';

export function ContentAlbumTrackComments({
  track,
  onClose,
}: {
  track: MusicTrackTarget;
  onClose: () => void;
}) {
  const t = useTranslations('Music.feedback');
  const ui = useTranslations('Ui');
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-track`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-neutral-900 p-0 text-white shadow-xl backdrop:bg-black/70"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 p-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold">
              {t('commentsTab')}
            </h2>
            <p id={`${titleId}-track`} className="break-words text-sm text-white/70">
              {track.title}
            </p>
          </div>
          <button
            type="button"
            aria-label={ui('kapat_9e6ecd5')}
            onClick={close}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="overflow-y-auto overscroll-contain p-4">
          <TrackComments track={track} closeDialog={close} />
        </div>
      </div>
    </dialog>
  );
}

function TrackComments({
  track,
  closeDialog,
}: {
  track: MusicTrackTarget;
  closeDialog: () => void;
}) {
  const t = useTranslations('Music.feedback');
  const format = useFormatter();
  const { user, loading: authLoading, isPrivileged } = useAuth();
  const { showLoginDialog } = useLoginRequired();
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data, loading, error, fetchMore, refetch } = useQuery(MUSIC_TRACK_COMMENTS, {
    variables: { track },
    fetchPolicy: 'cache-and-network',
  });
  const [addComment] = useMutation(ADD_MUSIC_TRACK_COMMENT);
  const [editComment] = useMutation(EDIT_MUSIC_TRACK_COMMENT);
  const [deleteComment] = useMutation(DELETE_MUSIC_TRACK_COMMENT);
  const page = data?.musicTrackComments;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !body.trim()) return;
    setPending(true);
    setFailed(false);
    try {
      const text = body.trim();
      const success =
        editing === null
          ? (await addComment({ variables: { track, body: text } })).data?.addMusicTrackComment
          : (await editComment({ variables: { track, commentId: editing, body: text } })).data
              ?.editMusicTrackComment;
      if (!success) throw new Error('Comment was not saved');
      setBody('');
      setEditing(null);
      await refetch();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  async function remove(commentId: number) {
    setPending(true);
    setFailed(false);
    try {
      const { data } = await deleteComment({ variables: { track, commentId } });
      if (!data?.deleteMusicTrackComment) throw new Error('Comment was not deleted');
      setConfirmDelete(null);
      if (commentId === editing) {
        setEditing(null);
        setBody('');
      }
      await refetch();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  async function more(beforeId: number) {
    setPending(true);
    setFailed(false);
    try {
      await fetchMore({
        variables: { beforeId },
        updateQuery: (current, { fetchMoreResult }) => ({
          musicTrackComments: {
            ...fetchMoreResult.musicTrackComments,
            items: [
              ...current.musicTrackComments.items,
              ...fetchMoreResult.musicTrackComments.items,
            ],
          },
        }),
      });
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {user ? (
        <form onSubmit={(event) => void submit(event)} className="space-y-2">
          <textarea
            aria-label={t(editing === null ? 'writeComment' : 'editComment')}
            placeholder={t('writeComment')}
            className={fieldClass}
            value={body}
            rows={3}
            required
            maxLength={3000}
            onChange={(event) => setBody(event.target.value)}
            disabled={pending}
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass} disabled={pending || !body.trim()}>
              {t(editing === null ? 'postComment' : 'saveComment')}
            </button>
            {editing !== null && (
              <button
                type="button"
                className={buttonClass}
                disabled={pending}
                onClick={() => {
                  setEditing(null);
                  setBody('');
                }}
              >
                {t('cancel')}
              </button>
            )}
          </div>
        </form>
      ) : (
        <button
          type="button"
          className={buttonClass}
          disabled={authLoading}
          onClick={() => {
            closeDialog();
            showLoginDialog(t('loginToComment'));
          }}
        >
          {t('writeComment')}
        </button>
      )}
      {(error || failed) && (
        <p role="alert" className="text-sm text-red-300">
          {t(error ? 'loadFailed' : 'commentFailed')}
        </p>
      )}
      {!error && !page?.items.length && (
        <p role="status" className="text-sm text-white/65">
          {t(loading ? 'loadingComments' : 'noComments')}
        </p>
      )}
      {page?.items.length ? (
        <ul className="divide-y divide-white/10">
          {page.items.map((comment) => (
            <li key={comment.id} className="space-y-1 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-white">{comment.username}</span>
                <time className="text-xs text-white/60" dateTime={comment.createdAt}>
                  {format.dateTime(new Date(comment.createdAt), { dateStyle: 'medium' })}
                </time>
              </div>
              <p className="whitespace-pre-wrap break-words text-white/80">{comment.body}</p>
              {user && (user.id === comment.authorId || isPrivileged) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {confirmDelete === comment.id ? (
                    <>
                      <button
                        type="button"
                        className={buttonClass}
                        disabled={pending}
                        onClick={() => void remove(comment.id)}
                      >
                        {t('confirmDelete')}
                      </button>
                      <button
                        type="button"
                        className={buttonClass}
                        onClick={() => setConfirmDelete(null)}
                        disabled={pending}
                      >
                        {t('cancel')}
                      </button>
                    </>
                  ) : (
                    <>
                      {user.id === comment.authorId && (
                        <button
                          type="button"
                          className={buttonClass}
                          disabled={pending}
                          onClick={() => {
                            setEditing(comment.id);
                            setBody(comment.body);
                          }}
                        >
                          {t('editComment')}
                        </button>
                      )}
                      <button
                        type="button"
                        className={buttonClass}
                        disabled={pending}
                        onClick={() => setConfirmDelete(comment.id)}
                      >
                        {t('deleteComment')}
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {page?.nextCursor != null && (
        <button
          type="button"
          className={buttonClass}
          disabled={loading || pending}
          onClick={() => void more(page.nextCursor!)}
        >
          {t('moreComments')}
        </button>
      )}
    </div>
  );
}
