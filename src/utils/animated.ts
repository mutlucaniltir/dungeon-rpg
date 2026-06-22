// Helpers for animated map/token backgrounds (.webm, .mp4, .gif).

const VIDEO_EXTS = /\.(webm|mp4)(\?.*)?$/i;
const ANIM_EXTS  = /\.(webm|mp4|gif)(\?.*)?$/i;

export function isVideo(url: string): boolean {
  return VIDEO_EXTS.test(url);
}

export function isAnimated(url: string): boolean {
  return ANIM_EXTS.test(url);
}
