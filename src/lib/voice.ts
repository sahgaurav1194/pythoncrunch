// Lessons with narration clips (written by scripts/voice.py). Pages put the clip folder in a hidden
// [data-voice] tag; PlayerShell shows the 🔊 Voice button only when it finds one.
import manifest from '../generated/voice/manifest.json';

export const voiceBase = (course: string, slug: string): string | undefined =>
  `${course}/${slug}` in manifest ? `/voice/${course}/${slug}/` : undefined;
