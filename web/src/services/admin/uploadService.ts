/**
 * Upload Service
 * Handles file uploads
 */

import { graphqlMutation } from '@/lib/graphqlHelpers';
import { apolloClient } from '@/lib/apollo-client';
import { UPLOAD_CONTENT_IMAGE, UPLOAD_SCREENSHOT } from '../graphql/upload';

export async function uploadScreenshot(file: File, uploadId: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 300_000);
  try {
    const { data } = await apolloClient.mutate<
      { uploadScreenshot: string },
      { file: File; uploadId: string }
    >({
      mutation: UPLOAD_SCREENSHOT,
      variables: { file, uploadId },
      fetchPolicy: 'no-cache',
      errorPolicy: 'none',
      context: {
        headers: { 'apollo-require-preflight': 'true' },
        fetchOptions: { signal: controller.signal },
      },
    });

    if (!data?.uploadScreenshot) throw new Error('Screenshot upload returned no URL');
    return data.uploadScreenshot;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Upload content images to the local media storage
 *
 * @param fileBase64 - Base64 encoded file data
 * @param fileName - Original file name
 * @param imageType - Type of image (poster, backdrop, screenshot, profile, or company)
 * @param contentId - Optional content ID to associate with the image
 * @returns Uploaded image URL
 */
export async function uploadContentImage(
  fileBase64: string,
  fileName: string,
  imageType: 'poster' | 'backdrop' | 'screenshot' | 'profile' | 'company' = 'poster',
  contentId?: string
): Promise<string> {
  console.log(`📤 [GraphQL] Uploading ${imageType}:`, fileName);

  const { data, error } = await graphqlMutation<string>(
    UPLOAD_CONTENT_IMAGE,
    {
      file: fileBase64,
      fileName,
      contentId: contentId || null,
      imageType,
    },
    'uploadContentImage'
  );

  if (error || !data) {
    throw error || new Error('Upload failed');
  }

  return data;
}
