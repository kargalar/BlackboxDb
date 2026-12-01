'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useTranslations } from 'next-intl';
import { FormInput } from '@/components/atoms/FormInput';
import { CompactTagSelector } from '@/components/molecules/CompactTagSelector';
import { CONCERT_TYPE_OPTIONS } from '@/lib/concertSetlist';
import { CREATE_COMPANY, LIST_COMPANIES } from '@/services/graphql/admin';
import type { AddContentFormData } from '@/app/add-content/types';

interface ConcertInfoFieldsProps {
  formData: AddContentFormData;
  setFormData: Dispatch<SetStateAction<AddContentFormData>>;
  errors: Record<string, string>;
}

export function ConcertInfoFields({ formData, setFormData, errors }: ConcertInfoFieldsProps) {
  const t = useTranslations('Concerts');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="concertType"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            {t('concertType')}
          </label>
          <select
            id="concertType"
            name="concertType"
            value={formData.concertType}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, concertType: e.target.value }))
            }
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          >
            <option value="">{t('selectConcertType')}</option>
            {CONCERT_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {t(`concertTypes.${option}`)}
              </option>
            ))}
          </select>
        </div>

        <FormInput
          label={t('tourName')}
          name="tourName"
          value={formData.tourName}
          onChange={(tourName) => setFormData((prev) => ({ ...prev, tourName }))}
          placeholder={t('tourNamePlaceholder')}
        />

        <FormInput
          label={t('runtime')}
          name="runtime"
          type="number"
          value={formData.runtime}
          error={errors.runtime}
          onChange={(runtime) => setFormData((prev) => ({ ...prev, runtime }))}
          placeholder={t('runtimePlaceholder')}
        />
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-surface-panel p-4 space-y-4">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">{t('venueSection')}</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <FormInput
            label={t('venueName')}
            name="venueName"
            value={formData.venueName}
            onChange={(venueName) => setFormData((prev) => ({ ...prev, venueName }))}
            placeholder={t('venueNamePlaceholder')}
          />
          <FormInput
            label={t('venueCity')}
            name="venueCity"
            value={formData.venueCity}
            onChange={(venueCity) => setFormData((prev) => ({ ...prev, venueCity }))}
            placeholder={t('venueCityPlaceholder')}
          />
          <FormInput
            label={t('venueCountry')}
            name="venueCountry"
            value={formData.venueCountry}
            onChange={(venueCountry) => setFormData((prev) => ({ ...prev, venueCountry }))}
            placeholder={t('venueCountryPlaceholder')}
          />
          <FormInput
            label={t('venueCapacity')}
            name="venueCapacity"
            type="number"
            value={formData.venueCapacity}
            error={errors.venueCapacity}
            onChange={(venueCapacity) => setFormData((prev) => ({ ...prev, venueCapacity }))}
            placeholder={t('venueCapacityPlaceholder')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CompactTagSelector
          label={t('organizers')}
          icon="🎪"
          value={formData.organizerCompanies ?? []}
          onChange={(companies) =>
            setFormData((prev) => ({
              ...prev,
              organizerCompanies: companies.map((company) => ({
                ...company,
                logoUrl: company.logoUrl ?? undefined,
              })),
            }))
          }
          placeholder={t('organizersPlaceholder')}
          listQuery={LIST_COMPANIES}
          queryKey="listCompanies"
          queryVariables={{ roleIds: [7] }}
          createMutation={CREATE_COMPANY}
          mutationKey="createCompany"
          createInputExtra={{ defaultRoleIds: [7] }}
          badgeColor="purple"
          allowCreate={true}
        />

        <CompactTagSelector
          label={t('venueCompanies')}
          icon="🏟️"
          value={formData.venueCompanies ?? []}
          onChange={(companies) =>
            setFormData((prev) => ({
              ...prev,
              venueCompanies: companies.map((company) => ({
                ...company,
                logoUrl: company.logoUrl ?? undefined,
              })),
            }))
          }
          placeholder={t('venueCompaniesPlaceholder')}
          listQuery={LIST_COMPANIES}
          queryKey="listCompanies"
          queryVariables={{ roleIds: [9] }}
          createMutation={CREATE_COMPANY}
          mutationKey="createCompany"
          createInputExtra={{ defaultRoleIds: [9] }}
          badgeColor="blue"
          allowCreate={true}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormInput
          label={t('officialLink')}
          name="infoLink"
          type="url"
          value={formData.infoLink ?? ''}
          onChange={(infoLink) => setFormData((prev) => ({ ...prev, infoLink }))}
          placeholder="https://..."
        />
        <FormInput
          label={t('programLink')}
          name="previewLink"
          type="url"
          value={formData.previewLink ?? ''}
          onChange={(previewLink) => setFormData((prev) => ({ ...prev, previewLink }))}
          placeholder="https://..."
        />
      </div>
    </div>
  );
}

