import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { ImageProps } from 'next/image';
import { afterEach, expect, it, vi } from 'vitest';
import { MediaFields } from './MediaFields';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: { value1: string }) => `${key}${values?.value1 ?? ''}`,
}));
vi.mock('@/lib/apollo-client', () => ({ apolloClient: {} }));
vi.mock('@/components/molecules/ApiImageSelectDialog', () => ({ default: () => null }));
vi.mock('@/components/molecules/ImageUploadField', () => ({
  default: ({ name, value }: { name: string; value: string }) => <output aria-label={name}>{value}</output>,
}));
vi.mock('@/components/molecules/ImageCropModal', () => ({
  default: ({ onCropComplete, imageType }: { onCropComplete: (value: string) => void; imageType: string }) => (
    <button type="button" onClick={() => onCropComplete('data:image/png;base64,AAAA#focus=20,80')}>
      Align {imageType}
    </button>
  ),
}));
vi.mock('next/image', () => ({
  default: ({ src, alt }: ImageProps) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={String(src)} alt={alt} />
  ),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('selects a new screenshot and keeps its original source with the chosen alignment', async () => {
  const imageUrl = 'blob:http://localhost/new-screenshot';
  const fetchImage = vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['image'], { type: 'image/png' }) });
  vi.stubGlobal('fetch', fetchImage);
  const onPendingBackdropChange = vi.fn();
  function Form() {
    const [formData, setFormData] = useState({
      posterUrl: '',
      backdropUrl: '',
      screenshots: [{ imageUrl, isNew: true }],
      autoSelectHighestVotedMedia: true,
    });
    return <MediaFields {...{ formData, setFormData, onPendingBackdropChange }} contentTypeId={3} />;
  }

  render(<Form />);
  fireEvent.click(screen.getByRole('button', { name: /ekran_goruntulerinden_sec_bc5c968/ }));
  fireEvent.click(screen.getByRole('button', { name: 'ekran_goruntusu_value1_f5b5e3f1' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Align backdrop' }));

  expect(screen.getByLabelText('backdropUrl')).toHaveTextContent(`${imageUrl}#focus=20,80`);
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(fetchImage).toHaveBeenCalledExactlyOnceWith(imageUrl);
  expect(onPendingBackdropChange).toHaveBeenCalledExactlyOnceWith(null);
});
