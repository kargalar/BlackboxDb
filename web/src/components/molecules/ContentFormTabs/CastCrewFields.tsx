'use client';

import { useTranslations, useTranslations as useUiTranslations } from 'next-intl';

/**
 * CastCrewFields - Shared cast & crew inputs for Movie, TV, Concert, and Theater content types.
 * Displayed in the "Oyuncular & Ekip" / "Sanatçılar & Ekip" tab.
 */

import { PersonListInput } from '@/components/molecules/PersonListInput';

interface CastCrewFieldsProps {
  formData: any;
  setFormData: (data: any) => void;
  contentTypeId: number;
  contentTypeSlug?: string;
}

export function CastCrewFields({
  formData,
  setFormData,
  contentTypeId,
  contentTypeSlug,
}: CastCrewFieldsProps) {
  const translateUi = useUiTranslations('Ui');
  const tConcerts = useTranslations('Concerts');
  const tTheaters = useTranslations('Theaters');
  const isConcert = contentTypeSlug === 'concert';
  const isTheater = contentTypeSlug === 'theater';

  const castLabel = isConcert
    ? tConcerts('performersLabel')
    : translateUi('oyuncu_kadrosu_a6f6e6d');
  const castPlaceholder = isConcert
    ? tConcerts('performerPlaceholder')
    : translateUi('oyuncu_adini_girin_f08d66f');
  const castRoleLabel = isConcert ? tConcerts('performerRoleLabel') : 'Tür';
  const crewLabel = isConcert
    ? tConcerts('productionCrewLabel')
    : isTheater
      ? tTheaters('productionCrewLabel')
      : translateUi('yapim_ekibi_7087fb3');

  return (
    <div className="space-y-6">
      {/* Cast / Performers */}
      <PersonListInput
        label={castLabel}
        value={formData.cast || []}
        onChange={(cast) => setFormData({ ...formData, cast })}
        placeholder={castPlaceholder}
        roleLabel={castRoleLabel}
        contentTypeId={contentTypeId}
        showCharacterField={true}
      />

      {/* Crew */}
      <PersonListInput
        label={crewLabel}
        value={formData.crew || []}
        onChange={(crew) => setFormData({ ...formData, crew })}
        placeholder={translateUi('kisi_adini_girin_d06df34')}
        roleLabel="Pozisyon"
        contentTypeId={contentTypeId}
      />
    </div>
  );
}
