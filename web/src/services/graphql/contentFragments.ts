import { gql } from '@apollo/client';

// ==========================================
// CONTENT FRAGMENTS
// ==========================================

export const CONTENT_BASIC_FIELDS = gql`
  fragment ContentBasicFields on Content {
    id
    title
    originalTitle
    alternativeTitles
    description
    releaseDate
    posterUrl
    backdropUrl
    discussionCount
    favoriteCount
    consumeCount
    additionalRatingCategories
    ratingDistribution
    tmdbRating
    venueName
    venueCity
    contentType {
      id
      name
      slug
    }
  }
`;

export const CONTENT_DETAIL_FIELDS = gql`
  fragment ContentDetailFields on Content {
    ...ContentBasicFields
    tmdbId
    imdbId
    wikidataId
    imdbRating
    imdbVotes
    betterRatedThan
    productionCountries
    subtitleLanguages
    watchProviders
    videos {
      key
      name
      site
      type
      official
    }
    awards
    status
    howToPlay
    boardGameGeek
    expansionParentId
    minPlayers
    maxPlayers
    venueCountry
    venueCapacity
    tourName
    concertType
    musicChartRank
    musicAlbum {
      artist
      spotifyUrl
      artworkSourceUrl
      tracks {
        title
        spotifyUrl
      }
      chart {
        source
        asOf
        streams
      }
      reference {
        sourceUrl
        releaseYear
        article
        releaseGroup
      }
      catalog {
        source
        sourceUrl
        kind
        releaseDate
        label
        coverUrl
        barcode
        country
        copyrights
        genres
        formats
        catalogNumbers
        edition
        exactEdition
        additionalSources
        originalReleaseDate
        credits {
          name
          role
          attributes
          url
          scope
        }
        tracks {
          title
          spotifyUrl
          discNumber
          trackNumber
          durationMs
          artists
          explicit
          isrcs
          recordingUrl
          lyricsUrl
          deezerUrl
          appleMusicUrl
          credits {
            name
            role
            attributes
            url
            scope
          }
        }
      }
    }
    setlist {
      order
      title
      note
      isEncore
    }
    actCount
    intermissionCount
    stageFormat
    seasonLabel
    originalWork
    isbn
    pageCount
    isContinuing
    runtime
    posterUrl
    backdropUrl
    franchiseId
    franchiseName
    languages
    budget
    revenue
    averageDuration
    numberOfEpisodes
    numberOfSeasons
    tvType
    inProduction
    firstAirDate
    lastAirDate
    cast
    crew
    seasons
    subtitle
    authors
    publisher
    publishedDate
    categories
    maturityRating
    language
    bookSeries
    bookSeriesNumber
    previewLink
    infoLink
    canonicalVolumeLink
    primaryBookPublication {
      id
      contentId
      title
      subtitle
      isbn
      publisherId
      publisher {
        id
        name
        description
        headquarters
        logoUrl
        website
        foundingYear
      }
      translators
      language
      pageCount
      coverUrl
      publishedDate
      editionType
      format
      isOriginal
      isAbridged
      consumeCount
      ratingDistribution
      averageRating
      ratingCount
    }
    bookPublications {
      id
      contentId
      title
      subtitle
      isbn
      publisherId
      publisher {
        id
        name
        description
        headquarters
        logoUrl
        website
        foundingYear
      }
      translators
      language
      pageCount
      coverUrl
      publishedDate
      editionType
      format
      isOriginal
      isAbridged
      consumeCount
      ratingDistribution
      averageRating
      ratingCount
    }
    versionTitle
    versionParent
    collection
    gameModes {
      id
      name
    }
    gameEngines {
      id
      name
    }
    perspectives {
      id
      name
    }
    platforms {
      id
      name
    }
    fileSize
    themes {
      id
      name
    }
    moods {
      id
      name
    }
    ageRating {
      id
      name
    }
    trailerUrl
    reviewVideoUrl
    gameplayVideoUrl
    spotifyPlaylistUrl

    createdAt
    updatedAt
    people {
      id
      personId
      person {
        id
        name
        profileUrl
        spotifyArtistUrl
      }
      role
      character
      department
      job
    }
    genres {
      id
      name
    }
    screenshots {
      id
      imageUrl
      difficulty
      order
      seasonNumber
      episodeNumber
      isEnabledForQuiz
      isSpoiler
      isSensitive
      upvoteCount
      downvoteCount
      userVote
    }
    companies {
      id
      contentId
      companyId
      companyRoleId
      company {
        id
        name
        description
        headquarters
        logoUrl
        website
        spotifyArtistUrl
        foundingYear
      }
    }
    images {
      id
      type
      version
      filePath
      upvoteCount
      downvoteCount
      userVote
    }
    expansions {
      id
      contentId
      name
      description
      posterUrl
      releaseDate
    }
    similarContents {
      ...ContentBasicFields
      franchiseName
      similarDisplayTitle
      similarDisplaySubtitle
      similarIsFranchise
      similarGroupCount
    }
  }
  ${CONTENT_BASIC_FIELDS}
`;
