import { FieldResolver, Resolver, Root } from "type-graphql";
import { getMusicAlbumCatalog } from "../../lib/musicAlbumCatalog";
import { MusicAlbum, MusicAlbumCatalog, MusicAlbumChart, MusicAlbumReference, type StoredMusicAlbum } from "../../types/MusicAlbum";

@Resolver(() => MusicAlbum)
export class MusicAlbumFieldResolver {
  @FieldResolver(() => MusicAlbumChart, { nullable: true })
  chart(@Root() album: StoredMusicAlbum) {
    return album.chart;
  }

  @FieldResolver(() => MusicAlbumReference, { nullable: true })
  reference(@Root() album: StoredMusicAlbum) {
    return album.reference;
  }

  @FieldResolver(() => String, { nullable: true })
  artworkSourceUrl(@Root() album: StoredMusicAlbum) {
    return album.artworkSourceUrl;
  }

  @FieldResolver(() => MusicAlbumCatalog, { nullable: true })
  catalog(@Root() album: StoredMusicAlbum) {
    if (!album.chart) return null;
    const id = album.spotifyUrl.match(/^https:\/\/open\.spotify\.com\/album\/([a-zA-Z0-9]{22})$/)?.[1];
    return id ? getMusicAlbumCatalog(id, album) : null;
  }
}
