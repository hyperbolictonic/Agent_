/**
 * One image a gallery can show. It lives apart from both the gallery and the
 * viewer, so the two can name the same shape without importing each other.
 */
export interface GalleryImage {
  /** What the image renders from: a served URL or an inline `data:` URI. */
  src: string
  /** The whole name of the image; it is the alt text and the action names. */
  alt: string
  /** The absolute file path, when the image is a real file that can be copied. */
  path?: string
}
