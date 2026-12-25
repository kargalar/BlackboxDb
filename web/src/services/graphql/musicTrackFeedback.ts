import { gql, type TypedDocumentNode } from '@apollo/client';
import type { MusicAlbumCatalogTrack } from '@/lib/musicAlbum';

type TrackPosition = Pick<MusicAlbumCatalogTrack, 'discNumber' | 'trackNumber'>;

export type MusicTrackTarget = TrackPosition & { albumId: string; title: string };

export type MusicTrackRating = TrackPosition & {
  myRating: number | null;
  averageRating: number | null;
  ratingCount: number;
};

export interface MusicTrackComment {
  id: number;
  authorId: string;
  username: string;
  body: string;
  createdAt: string;
}

export type MusicTrackCommentsPage = { items: MusicTrackComment[]; nextCursor: number | null };

export function musicTrackTarget(albumId: string, track: MusicAlbumCatalogTrack): MusicTrackTarget {
  const { discNumber, trackNumber, title } = track;
  return { albumId, discNumber, trackNumber, title };
}

export const MUSIC_TRACK_RATINGS: TypedDocumentNode<
  { musicTrackRatings: MusicTrackRating[] },
  { albumId: string }
> = gql`
  query MusicTrackRatings($albumId: String!) {
    musicTrackRatings(albumId: $albumId) {
      discNumber
      trackNumber
      myRating
      averageRating
      ratingCount
    }
  }
`;

export const RATE_MUSIC_TRACK: TypedDocumentNode<
  { rateMusicTrack: boolean },
  { track: MusicTrackTarget; rating: number | null }
> = gql`
  mutation RateMusicTrack($track: MusicTrackTarget!, $rating: Float) {
    rateMusicTrack(track: $track, rating: $rating)
  }
`;

export const MUSIC_TRACK_COMMENTS: TypedDocumentNode<
  { musicTrackComments: MusicTrackCommentsPage },
  { track: MusicTrackTarget; beforeId?: number | null }
> = gql`
  query MusicTrackComments($track: MusicTrackTarget!, $beforeId: Int) {
    musicTrackComments(track: $track, beforeId: $beforeId) {
      items {
        id
        authorId
        username
        body
        createdAt
      }
      nextCursor
    }
  }
`;

export const ADD_MUSIC_TRACK_COMMENT: TypedDocumentNode<
  { addMusicTrackComment: boolean },
  { track: MusicTrackTarget; body: string }
> = gql`
  mutation AddMusicTrackComment($track: MusicTrackTarget!, $body: String!) {
    addMusicTrackComment(track: $track, body: $body)
  }
`;

export const EDIT_MUSIC_TRACK_COMMENT: TypedDocumentNode<
  { editMusicTrackComment: boolean },
  { track: MusicTrackTarget; commentId: number; body: string }
> = gql`
  mutation EditMusicTrackComment($track: MusicTrackTarget!, $commentId: Int!, $body: String!) {
    editMusicTrackComment(track: $track, commentId: $commentId, body: $body)
  }
`;

export const DELETE_MUSIC_TRACK_COMMENT: TypedDocumentNode<
  { deleteMusicTrackComment: boolean },
  { track: MusicTrackTarget; commentId: number }
> = gql`
  mutation DeleteMusicTrackComment($track: MusicTrackTarget!, $commentId: Int!) {
    deleteMusicTrackComment(track: $track, commentId: $commentId)
  }
`;
