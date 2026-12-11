/** Mirrors App\Http\Requests\Concerns\UploadRules::image() on the API. */
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * The inline message for a chosen image, or '' when it is acceptable. Shared
 * by every passport/logo picker so a player registering themselves and a club
 * capturing a member's photo reject the same files with the same words.
 */
export function imageUploadError(file: File | null, label: string): string {
  if (!file) {
    return '';
  }

  if (!IMAGE_MIME_TYPES.includes(file.type)) {
    return `The ${label} must be a JPG, PNG or WebP image.`;
  }

  if (file.size > IMAGE_MAX_BYTES) {
    return `The ${label} must be 2MB or smaller.`;
  }

  return '';
}
