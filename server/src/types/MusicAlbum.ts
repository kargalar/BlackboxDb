import { Field, InputType, Int, ObjectType } from "type-graphql";

@ObjectType()
@InputType("MusicAlbumTrackInput")
export class MusicAlbumTrack {
  @Field(() => String)
  title!: string;

  @Field(() => String)
  spotifyUrl!: string;
}

@ObjectType()
@InputType("MusicAlbumInput")
export class MusicAlbum {
  @Field(() => String)
  artist!: string;

  @Field(() => String)
  spotifyUrl!: string;

  @Field(() => [MusicAlbumTrack])
  tracks!: MusicAlbumTrack[];
}

@ObjectType()
export class MusicAlbumChart {
  @Field(() => String) source!: string;
  @Field(() => String) asOf!: string;
  @Field(() => String) streams!: string;
}

@ObjectType()
export class MusicAlbumReference {
  @Field(() => String) sourceUrl!: string;
  @Field(() => String, { nullable: true }) releaseYear?: string;
  @Field(() => String, { nullable: true }) article?: string;
  @Field(() => String, { nullable: true }) releaseGroup?: string;
}

@ObjectType()
export class MusicAlbumCredit {
  @Field(() => String) name!: string;
  @Field(() => String) role!: string;
  @Field(() => [String]) attributes!: string[];
  @Field(() => String, { nullable: true }) url?: string;
  @Field(() => String, { nullable: true }) scope?: string;
}

@ObjectType()
export class MusicAlbumCatalogTrack {
  @Field(() => String) title!: string;
  @Field(() => String, { nullable: true }) spotifyUrl?: string;
  @Field(() => Int) discNumber!: number;
  @Field(() => Int) trackNumber!: number;
  @Field(() => Int, { nullable: true }) durationMs?: number;
  @Field(() => [String]) artists!: string[];
  @Field(() => Boolean, { nullable: true }) explicit?: boolean;
  @Field(() => [MusicAlbumCredit], { nullable: true }) credits?: MusicAlbumCredit[];
  @Field(() => [String], { nullable: true }) isrcs?: string[];
  @Field(() => String, { nullable: true }) recordingUrl?: string;
  @Field(() => String, { nullable: true }) lyricsUrl?: string;
  @Field(() => String, { nullable: true }) deezerUrl?: string;
  @Field(() => String, { nullable: true }) appleMusicUrl?: string;
}

@ObjectType()
export class MusicAlbumCatalog {
  @Field(() => String) source!: string;
  @Field(() => String) sourceUrl!: string;
  @Field(() => String, { nullable: true }) kind?: string;
  @Field(() => String, { nullable: true }) releaseDate?: string;
  @Field(() => String, { nullable: true }) label?: string;
  @Field(() => String, { nullable: true }) coverUrl?: string;
  @Field(() => String, { nullable: true }) barcode?: string;
  @Field(() => String, { nullable: true }) country?: string;
  @Field(() => [String]) copyrights!: string[];
  @Field(() => [String]) genres!: string[];
  @Field(() => [MusicAlbumCatalogTrack]) tracks!: MusicAlbumCatalogTrack[];
  @Field(() => [MusicAlbumCredit], { nullable: true }) credits?: MusicAlbumCredit[];
  @Field(() => [String], { nullable: true }) formats?: string[];
  @Field(() => [String], { nullable: true }) catalogNumbers?: string[];
  @Field(() => String, { nullable: true }) edition?: string;
  @Field(() => Boolean, { nullable: true }) exactEdition?: boolean;
  @Field(() => [String], { nullable: true }) additionalSources?: string[];
  @Field(() => String, { nullable: true }) originalReleaseDate?: string;
}

export type StoredMusicAlbum = MusicAlbum & {
  chart?: MusicAlbumChart;
  reference?: MusicAlbumReference;
  openCatalog?: MusicAlbumCatalog;
  albumTitle?: string;
  artworkSourceUrl?: string;
};
