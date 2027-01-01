/**
 * Measures the visual order of two numbers within the same text node. The logical text
 * alone does not reveal a bidirectional reversal of a range on screen.
 *
 * @param label Element containing the range or counter.
 * @param numbers The two values in the order in which they should appear.
 * @returns Horizontal distance from the start to the end in viewport pixels.
 */
export function rangeAdvance(label: Element, numbers: readonly [string, string]): number {
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    const [start, end] = numbers;
    let text = walker.nextNode();
    while (text) {
        const value = text.textContent ?? '';
        const first = value.indexOf(start);
        const last = value.indexOf(end);
        if (first >= 0 && last >= 0) {
            const range = document.createRange();
            range.setStart(text, first);
            range.setEnd(text, first + start.length);
            const left = range.getBoundingClientRect().left;
            range.setStart(text, last);
            range.setEnd(text, last + end.length);
            return range.getBoundingClientRect().left - left;
        }
        text = walker.nextNode();
    }
    throw new Error('The label has no matching numeric range.');
}
