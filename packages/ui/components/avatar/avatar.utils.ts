/**
 * Share one `Intl.Segmenter` per module, even when displaying hundreds of avatars.
 */
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * Builds initials from a name while preserving Unicode grapheme clusters.
 *
 * For multiple words, take the first grapheme of each. For a single word, take its leading
 * graphemes. Apply the limit again after uppercasing to handle expansions such as ß → SS.
 *
 * @param text Original name, which may contain extra whitespace.
 * @param limit Number of graphemes to include, either one or two.
 * @returns Normalized initials without separators.
 */
export function getAvatarInitials(text: string, limit: 1 | 2): string {
    const words = text.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
    const source =
        words.length > 1
            ? words
                  .slice(0, limit)
                  .map((word) => firstGraphemes(word, 1))
                  .join('')
            : (words[0] ?? '');
    return firstGraphemes(source.toUpperCase(), limit);
}

/**
 * Reads only the requested prefix of the grapheme sequence.
 *
 * Stop at the limit to avoid allocating an array for the full name. Emoji modifiers and
 * combining accents stay with their base characters.
 *
 * @param text String to segment.
 * @param limit Maximum number of graphemes.
 * @returns Leading graphemes of the input string.
 */
function firstGraphemes(text: string, limit: number): string {
    let result = '';
    let count = 0;
    for (const { segment } of graphemes.segment(text)) {
        result += segment;
        if (++count >= limit) {
            break;
        }
    }
    return result;
}
