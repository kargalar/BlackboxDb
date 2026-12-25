import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import toast from 'react-hot-toast';
import { expect, it, vi } from 'vitest';
import messages from '../../../messages/tr.json';
import type { ImageCropModalProps } from './ImageCropModal';
import ScreenshotUpload from './ScreenshotUpload';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn() } }));
vi.mock('./ImageCropModal', () => ({
  default: ({ imageFile }: ImageCropModalProps) => <div>{imageFile.name}</div>,
}));

function createSizedImageFile(name: string, size: number) {
  const file = new File([new Uint8Array(8)], name, { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

it('accepts a 1 GB screenshot at file selection and rejects one byte over the limit', () => {
  const limit = 1024 * 1024 * 1024;
  const atLimit = createSizedImageFile('at-limit.png', limit);
  const overLimit = createSizedImageFile('over-limit.png', limit + 1);
  const { container } = render(
    <NextIntlClientProvider locale="tr" messages={{ Ui: messages.Ui }} timeZone="Europe/Istanbul">
      <ScreenshotUpload screenshots={[]} onScreenshotsChange={vi.fn()} />
    </NextIntlClientProvider>
  );

  expect(screen.getByText(/En fazla 1 GB/)).toBeInTheDocument();
  const fileInput = container.querySelector('input[type="file"]')!;
  fireEvent.change(fileInput, { target: { files: [atLimit, overLimit] } });

  expect(screen.getByText(atLimit.name)).toBeInTheDocument();
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(
    `${overLimit.name}: Dosya boyutu en fazla 1 GB olabilir`
  );
});
