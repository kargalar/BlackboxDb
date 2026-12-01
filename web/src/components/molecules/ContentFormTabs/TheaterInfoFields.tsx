'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useTranslations } from 'next-intl';
import { FormInput } from '@/components/atoms/FormInput';
import { CompactTagSelector } from '@/components/molecules/CompactTagSelector';
import { THEATER_STAGE_FORMATS } from '@/lib/concertSetlist';
import { CREATE_COMPANY, LIST_COMPANIES } from '@/services/graphql/admin';
import type { AddContentFormData } from '@/app/add-content/types';

interface TheaterInfoFieldsProps {
  formData: AddContentFormData;
  setFormData: Dispatch<SetStateAction<AddContentFormData>>;
  errors: Record<string, string>;
}

export function TheaterInfoFields({ formData, setFormData, errors }: TheaterInfoFieldsProps) {
  const t = useTranslations('Theaters');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="stageFormat"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            {t('stageFormat')}
          </label>
          <select
            id="stageFormat"
            name="stageFormat"
            value={formData.stageFormat}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, stageFormat: e.target.value }))
            }
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          >
            <option value="">{t('selectStageFormat')}</option>
            {THEATER_STAGE_FORMATS.map((option) => (
              <option key={option} value={option}>
                {t(`stageFormats.${option}`)}
              </option>
            ))}
          </select>
        </div>

        <FormInput
          label={t('seasonLabel')}
          name="seasonLabel"
          value={formData.seasonLabel}
          onChange={(seasonLabel) => setFormData((prev) => ({ ...prev, seasonLabel }))}
          placeholder={t('seasonLabelPlaceholder')}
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

        <FormInput
          label={t('actCount')}
          name="actCount"
          type="number"
          value={formData.actCount}
          error={errors.actCount}
          onChange={(actCount) => setFormData((prev) => ({ ...prev, actCount }))}
          placeholder="2"
        />

        <FormInput
          label={t('intermissionCount')}
          name="intermissionCount"
          type="number"
          value={formData.intermissionCount}
          error={errors.intermissionCount}
          onChange={(intermissionCount) =>
            setFormData((prev) => ({ ...prev, intermissionCount }))
          }
          placeholder="1"
        />

        <FormInput
          label={t('originalWork')}
          name="originalWork"
          value={formData.originalWork}
          onChange={(originalWork) => setFormData((prev) => ({ ...prev, originalWork }))}
          placeholder={t('originalWorkPlaceholder')}
        />
      </div>

      <label className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-surface-panel px-4 py-3 cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(formData.isContinuing)}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, isContinuing: e.target.checked }))
          }
          className="rounded border-gray-600 bg-gray-800 text-violet-500 focus:ring-violet-500"
        />
        <div>
          <div className="text-sm font-medium text-gray-900 dark:text-white">
            {t('isOngoingRun')}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">{t('isOngoingRunHint')}</div>
        </div>
      </label>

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
          label={t('theaterCompanies')}
          icon="🎭"
          value={formData.theaterCompanies ?? []}
          onChange={(companies) =>
            setFormData((prev) => ({
              ...prev,
              theaterCompanies: companies.map((company) => ({
                ...company,
                logoUrl: company.logoUrl ?? undefined,
              })),
            }))
          }
          placeholder={t('theaterCompaniesPlaceholder')}
          listQuery={LIST_COMPANIES}
          queryKey="listCompanies"
          queryVariables={{ roleIds: [8] }}
          createMutation={CREATE_COMPANY}
          mutationKey="createCompany"
          createInputExtra={{ defaultRoleIds: [8] }}
          badgeColor="purple"
          allowCreate={true}
        />

        <CompactTagSelector
          label={t('venueCompanies')}
          icon="🏛️"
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

