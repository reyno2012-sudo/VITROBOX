/**
 * [INPUT]: depends on LyricLine and Track types from ../types
 * [OUTPUT]: exports LAST_CHRISTMAS_TRACK preset with synced English lyrics and audio/cover paths
 * [POS]: optional holiday preset track in PRESET_TRACKS, paired with the Christmas Winter Snowglobe mode
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { LyricLine, Track } from '../types';

// Synced lyrics for the uploaded official 04:38 Wham! - Last Christmas master.
type LastChristmasCue = readonly [number, string] | readonly [number, string, readonly string[]];
const cues: readonly LastChristmasCue[] = [
  [0.2, 'Last Christmas · Wham!', ['Last Christmas']],
  [18.0, 'Last Christmas, I gave you my heart', ['Last Christmas', 'heart']],
  [22.0, 'But the very next day, you gave it away', ['next day', 'away']],
  [27.0, 'This year, to save me from tears', ['This year', 'tears']],
  [31.5, "I'll give it to someone special", ['someone special']],
  [36.0, 'Last Christmas, I gave you my heart', ['Last Christmas', 'heart']],
  [40.0, 'But the very next day, you gave it away', ['next day', 'away']],
  [45.0, 'This year, to save me from tears', ['This year', 'tears']],
  [49.5, "I'll give it to someone special", ['someone special']],
  [54.5, '❄  Winter Synth Bell Interlude  ❄'],
  [72.5, 'Once bitten and twice shy', ['twice shy']],
  [77.0, 'I keep my distance, but you still catch my eye', ['catch my eye']],
  [81.5, 'Tell me, baby, do you recognize me?', ['recognize']],
  [86.0, "Well, it's been a year, it doesn't surprise me", ['a year']],
  [90.5, '(Happy Christmas) I wrapped it up and sent it', ['Happy Christmas']],
  [95.0, 'With a note saying, "I love you", I meant it', ['I love you']],
  [99.5, "Now I know what a fool I've been", ['fool']],
  [103.5, "But if you kissed me now, I know you'd fool me again", ['kissed me now']],
  [108.0, 'Last Christmas, I gave you my heart', ['Last Christmas', 'heart']],
  [112.0, 'But the very next day, you gave it away', ['next day', 'away']],
  [117.0, 'This year, to save me from tears', ['This year', 'tears']],
  [121.5, "I'll give it to someone special", ['someone special']],
  [126.0, 'Last Christmas, I gave you my heart', ['Last Christmas', 'heart']],
  [130.0, 'But the very next day, you gave it away', ['next day', 'away']],
  [135.0, 'This year, to save me from tears', ['This year', 'tears']],
  [139.5, "I'll give it to someone special", ['someone special']],
  [144.5, '❄  Snowfall Synth Break  ❄'],
  [162.0, 'A crowded room, friends with tired eyes', ['crowded room']],
  [166.5, "I'm hiding from you, and your soul of ice", ['soul of ice']],
  [171.0, 'My God, I thought you were someone to rely on', ['rely on']],
  [175.5, 'Me? I guess I was a shoulder to cry on', ['shoulder']],
  [180.0, 'A face on a lover with a fire in his heart', ['fire in his heart']],
  [184.5, 'A man under cover, but you tore me apart', ['tore me apart']],
  [191.5, "Now I've found a real love, you'll never fool me again", ['real love']],
  [198.0, 'Last Christmas, I gave you my heart', ['Last Christmas', 'heart']],
  [202.0, 'But the very next day, you gave it away', ['next day', 'away']],
  [207.0, 'This year, to save me from tears', ['This year', 'tears']],
  [211.5, "I'll give it to someone special", ['someone special']],
  [216.0, 'Last Christmas, I gave you my heart', ['Last Christmas', 'heart']],
  [220.0, 'But the very next day, you gave it away', ['next day', 'away']],
  [225.0, 'This year, to save me from tears', ['This year', 'tears']],
  [229.5, "I'll give it to someone special", ['someone special']],
  [234.0, 'A face on a lover with a fire in his heart', ['fire in his heart']],
  [239.0, 'A man under cover, but you tore him apart', ['tore him apart']],
  [243.0, 'Maybe next year...', ['next year']],
  [247.5, "I'll give it to someone, I'll give it to someone special", ['someone special']],
  [254.0, 'Special... someone...', ['Special']],
];

const lyrics: LyricLine[] = cues.map(([time, text, highlightWords], index) => ({
  id: `last-christmas-${index + 1}`,
  time,
  text,
  highlightWords: highlightWords ? [...highlightWords] : undefined,
  layoutStyle: index % 2 ? 'bottom_left' : 'top_right',
}));

export const LAST_CHRISTMAS_TRACK: Track = {
  id: 'wham-last-christmas',
  title: 'Last Christmas',
  artist: 'Wham!',
  album: 'Music from the Edge of Heaven',
  duration: 278.39,
  audioUrl: '/assets/audio/wham-last-christmas.mp3',
  coverArt: '/last-christmas-cover.jpg',
  lyrics,
};
