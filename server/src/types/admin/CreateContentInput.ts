import { ContentTranslationText } from "../ContentTranslation";
import { ContentRelease } from "../ContentRelease";
import { ConcertSetlistItem } from "../ConcertSetlist";
import { MusicAlbum } from "../MusicAlbum";
import { InputType, Field, Int, Float } from "type-graphql";
import { GraphQLJSONObject } from "graphql-scalars";
import {
  ContentGenreInput,
  GameEngineInput,
  GameModeInput,
  PerspectiveInput,
  PlatformInput,
  ContentCompanyInput,
  ThemeInput,
  MoodInput,
  ScreenshotInput,
  ExpansionInput,
  ContentLanguageInput,
  BookPublicationInput,
  ImageInput,
  ContentCitationInput,
} from "./AdminInputTypes";

@InputType()
export class CreateContentInput {
  @Field(() => [ContentTranslationText], { nullable: true })
  translations?: ContentTranslationText[];

  @Field(() => String)
  title: string;

  @Field(() => Int, { nullable: true })
  tmdbId?: number;

  @Field(() => String, { nullable: true })
  imdbId?: string;

  @Field(() => String, { nullable: true })
  wikidataId?: string;

  @Field(() => Float, { nullable: true })
  imdbRating?: number;

  @Field(() => Int, { nullable: true })
  imdbVotes?: number;

  @Field(() => [String], { nullable: true })
  productionCountries?: string[];

  @Field(() => [String], { nullable: true })
  subtitleLanguages?: string[];

  @Field(() => GraphQLJSONObject, { nullable: true })
  watchProviders?: Record<string, any> | null;

  @Field(() => [GraphQLJSONObject], { nullable: true })
  videos?: Array<Record<string, any>> | null;

  @Field(() => Int, { nullable: true })
  igdbId?: number;

  @Field(() => String, { nullable: true })
  franchiseId?: string;

  @Field(() => String, { nullable: true })
  franchiseName?: string;

  @Field(() => [ContentLanguageInput], { nullable: true })
  languages?: ContentLanguageInput[];

  @Field(() => Int)
  contentTypeId: number;

  @Field(() => [String], { nullable: true })
  additionalRatingCategories?: string[];

  // Common fields
  @Field(() => String, { nullable: true })
  originalTitle?: string;

  @Field(() => [String], { nullable: true })
  alternativeTitles?: string[];

  @Field(() => [String], { nullable: true })
  awards?: string[];

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => String, { nullable: true })
  howToPlay?: string;

  @Field(() => Int, { nullable: true })
  minPlayers?: number;

  @Field(() => Int, { nullable: true })
  maxPlayers?: number;

  @Field(() => String, { nullable: true })
  venueName?: string;

  @Field(() => String, { nullable: true })
  venueCity?: string;

  @Field(() => String, { nullable: true })
  venueCountry?: string;

  @Field(() => Int, { nullable: true })
  venueCapacity?: number;

  @Field(() => String, { nullable: true })
  tourName?: string;

  @Field(() => String, { nullable: true })
  concertType?: string;

  @Field(() => [ConcertSetlistItem], { nullable: true })
  setlist?: ConcertSetlistItem[] | null;

  @Field(() => MusicAlbum, { nullable: true })
  musicAlbum?: MusicAlbum | null;

  @Field(() => Int, { nullable: true })
  actCount?: number;

  @Field(() => Int, { nullable: true })
  intermissionCount?: number;

  @Field(() => String, { nullable: true })
  stageFormat?: string;

  @Field(() => String, { nullable: true })
  seasonLabel?: string;

  @Field(() => String, { nullable: true })
  originalWork?: string;

  @Field(() => String, { nullable: true })
  releaseDate?: string;

  @Field(() => [ContentRelease], { nullable: true })
  releases?: ContentRelease[] | null;

  @Field(() => Int, { nullable: true })
  runtime?: number;

  @Field(() => String, { nullable: true })
  posterUrl?: string;

  @Field(() => String, { nullable: true })
  backdropUrl?: string;

  @Field(() => String, { nullable: true })
  status?: string;

  @Field(() => Boolean, { nullable: true })
  adult?: boolean;

  @Field(() => Boolean, { nullable: true })
  isContinuing?: boolean;

  @Field(() => String, { nullable: true })
  collectionName?: string;

  @Field(() => [ContentGenreInput], { nullable: true })
  genres?: ContentGenreInput[];

  @Field(() => String, { nullable: true })
  budget?: string;

  @Field(() => String, { nullable: true })
  revenue?: string;

  // TV/Game
  @Field(() => Int, { nullable: true })
  averageDuration?: number;

  @Field(() => Int, { nullable: true })
  numberOfEpisodes?: number;

  @Field(() => Int, { nullable: true })
  numberOfSeasons?: number;

  @Field(() => String, { nullable: true })
  tvType?: string;

  @Field(() => Boolean, { nullable: true })
  inProduction?: boolean;

  @Field(() => String, { nullable: true })
  firstAirDate?: string;

  @Field(() => String, { nullable: true })
  lastAirDate?: string;

  // Book-specific
  @Field(() => String, { nullable: true })
  subtitle?: string;

  @Field(() => String, { nullable: true })
  isbn?: string;

  @Field(() => Int, { nullable: true })
  pageCount?: number;

  @Field(() => String, { nullable: true })
  translators?: string;

  @Field(() => String, { nullable: true })
  authors?: string;

  @Field(() => String, { nullable: true })
  publisher?: string;

  @Field(() => String, { nullable: true })
  publishedDate?: string;

  @Field(() => String, { nullable: true })
  categories?: string;

  @Field(() => String, { nullable: true })
  maturityRating?: string;

  @Field(() => String, { nullable: true })
  bookSeries?: string;

  @Field(() => Int, { nullable: true })
  bookSeriesNumber?: number;

  @Field(() => [BookPublicationInput], { nullable: true })
  bookPublications?: BookPublicationInput[];

  @Field(() => String, { nullable: true })
  previewLink?: string;

  @Field(() => String, { nullable: true })
  infoLink?: string;

  // Game-specific
  @Field(() => [GameModeInput], { nullable: true })
  gameModes?: GameModeInput[];

  @Field(() => [GameEngineInput], { nullable: true })
  gameEngines?: GameEngineInput[];

  @Field(() => [PerspectiveInput], { nullable: true })
  perspectives?: PerspectiveInput[];

  @Field(() => [PlatformInput], { nullable: true })
  platforms?: PlatformInput[];

  @Field(() => String, { nullable: true })
  fileSize?: string;

  @Field(() => [ContentCompanyInput], { nullable: true })
  companies?: ContentCompanyInput[];

  // General - all content types
  @Field(() => [ThemeInput], { nullable: true })
  themes?: ThemeInput[];

  @Field(() => [MoodInput], { nullable: true })
  moods?: MoodInput[];

  @Field(() => Int, { nullable: true })
  ageRatingId?: number;

  @Field(() => String, { nullable: true })
  ageRatingName?: string;

  // Film-specific (JSON strings)
  @Field(() => String, { nullable: true })
  cast?: string;

  @Field(() => String, { nullable: true })
  crew?: string;

  // TV-specific (JSON strings)
  @Field(() => String, { nullable: true })
  seasons?: string;

  // Screenshots
  @Field(() => [ScreenshotInput], { nullable: true })
  screenshots?: ScreenshotInput[];

  @Field(() => [ImageInput], { nullable: true })
  images?: ImageInput[];

  // Expansions (DLC) for games
  @Field(() => [ExpansionInput], { nullable: true })
  expansions?: ExpansionInput[];

  // Trailer URL
  @Field(() => String, { nullable: true })
  trailerUrl?: string;

  @Field(() => String, { nullable: true })
  reviewVideoUrl?: string;

  @Field(() => String, { nullable: true })
  gameplayVideoUrl?: string;

  // Soundtrack
  @Field(() => String, { nullable: true })
  spotifyPlaylistUrl?: string;

  @Field(() => [String], { nullable: true })
  lockedFields?: string[];

  @Field(() => [String], { nullable: true })
  similarContentIds?: string[];

  @Field(() => Boolean, { nullable: true })
  autoSelectHighestVotedMedia?: boolean;

  @Field(() => [ContentCitationInput], { nullable: true })
  citationsReceived?: ContentCitationInput[];

  @Field(() => [ContentCitationInput], { nullable: true })
  citationsMade?: ContentCitationInput[];
}


