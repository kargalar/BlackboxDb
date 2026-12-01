'use client';

import type { Dispatch, SetStateAction } from 'react';
import { FormInput } from '@/components/atoms/FormInput';
import { CompactTagSelector } from '@/components/molecules/CompactTagSelector';
import { CREATE_COMPANY, LIST_COMPANIES } from '@/services/graphql/admin';
import type { AddContentFormData } from '@/app/add-content/types';

interface VenueDetailsSectionProps {
  formData: AddContentFormData;
  setFormData: Dispatch<SetStateAction<AddContentFormData>>;
  errors: Record<string, string>;
  labels: {
    venueName: string;
    venueNamePlaceholder: string;
    venueCity: string;
    venueCityPlaceholder: string;
    venueCountry: string;
    venueCountryPlaceholder: string;
    venueCapacity: string;
    venueCapacityPlaceholder: string;
    venueCompanies: string;
    venueCompaniesPlaceholder: string;
    infoLink: string;
    previewLink: string;
  };
}

/**
 * Shared venue and link fields used by ConcertInfoFields and TheaterInfoFields.
 */
export function VenueDetailsSection({
  formData,
  setFormData,
  errors,
  labels,
}: VenueDetailsSectionProps) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormInput
          label={labels.venueName}
          name="venueName"
          value={formData.venueName}
          onChange={(venueName) => setFormData((prev) => ({ ...prev, venueName }))}
          placeholder={labels.venueNamePlaceholder}
        />
        <FormInput
          label={labels.venueCapacity}
          name="venueCapacity"
          type="number"
          value={formData.venueCapacity}
          onChange={(venueCapacity) => setFormData((prev) => ({ ...prev, venueCapacity }))}
          placeholder={labels.venueCapacityPlaceholder}
          error={errors.venueCapacity}
        />
        <FormInput
          label={labels.venueCity}
          name="venueCity"
          value={formData.venueCity}
          onChange={(venueCity) => setFormData((prev) => ({ ...prev, venueCity }))}
          placeholder={labels.venueCityPlaceholder}
        />
        <FormInput
          label={labels.venueCountry}
          name="venueCountry"
          value={formData.venueCountry}
          onChange={(venueCountry) => setFormData((prev) => ({ ...prev, venueCountry }))}
          placeholder={labels.venueCountryPlaceholder}
        />
      </div>

      <CompactTagSelector
        label={labels.venueCompanies}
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
        placeholder={labels.venueCompaniesPlaceholder}
        listQuery={LIST_COMPANIES}
        queryKey="listCompanies"
        queryVariables={{ roleIds: [9] }}
        createMutation={CREATE_COMPANY}
        mutationKey="createCompany"
        createInputExtra={{ defaultRoleIds: [9] }}
        badgeColor="blue"
        allowCreate={true}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormInput
          label={labels.infoLink}
          name="infoLink"
          type="url"
          value={formData.infoLink ?? ''}
          onChange={(infoLink) => setFormData((prev) => ({ ...prev, infoLink }))}
          placeholder="https://..."
        />
        <FormInput
          label={labels.previewLink}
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
