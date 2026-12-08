/**
 * Demonstration artwork, never project evidence or public inventory/media.
 * Only the four explicitly identified projects receive these placeholders.
 * Published, approved project media always takes precedence.
 */
const conceptImages: Record<string, string> = {
  "KP-101": "/images/samples/kp-101-concept.jpg",
  "KP-204": "/images/samples/kp-204-concept.jpg",
  "KP-309": "/images/samples/kp-309-concept.jpg",
  "KP-415": "/images/samples/kp-415-concept.jpg",
};

export function conceptProjectImage(code: string): string | null {
  return Object.hasOwn(conceptImages, code) ? conceptImages[code] : null;
}
