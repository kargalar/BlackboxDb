/**
 * Image file validation utilities
 */

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Valid image MIME types
 */
export const VALID_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const DEFAULT_MAX_IMAGE_FILE_SIZE_GB = 1;
export const DEFAULT_MAX_IMAGE_FILE_SIZE_MB = DEFAULT_MAX_IMAGE_FILE_SIZE_GB * 1024;

export function formatMaxImageFileSize(maxFileSizeMb: number): string {
  if (maxFileSizeMb >= 1024 && maxFileSizeMb % 1024 === 0) {
    return `${maxFileSizeMb / 1024} GB`;
  }
  return `${maxFileSizeMb} MB`;
}

/**
 * Validates an image file for upload
 * - Checks file type (JPG, PNG, WebP)
 * - Checks file size against the configured limit
 */
export function validateImageFile(
  file: File,
  maxFileSizeMb = DEFAULT_MAX_IMAGE_FILE_SIZE_MB
): FileValidationResult {
  // Check file type
  if (!VALID_IMAGE_TYPES.includes(file.type as (typeof VALID_IMAGE_TYPES)[number])) {
    return {
      valid: false,
      error: 'Lütfen geçerli bir görsel dosyası seçiniz (JPG, PNG, WebP)',
    };
  }

  if (file.size > maxFileSizeMb * 1024 * 1024) {
    return {
      valid: false,
      error: `Dosya boyutu en fazla ${formatMaxImageFileSize(maxFileSizeMb)} olabilir`,
    };
  }

  return { valid: true };
}
