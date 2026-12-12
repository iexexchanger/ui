/**
 * Both rule sets share these exclusions. Embedded widgets retain their own styles, including
 * nested buttons and text fields.
 */
const TYPESET_CONTENT_SELECTOR = `.typeset :where(*):not(:where(
  .not-typeset, .not-typeset *, [data-not-typeset], [data-not-typeset] *,
  .typeset [data-slot], .typeset [data-slot] *
))`;

/**
 * Type scale, vertical spacing, headings, and lists.
 */
export const TYPESET_PROSE = `.typeset {
  --typeset-font-body: inherit;
  --typeset-font-heading: var(--typeset-font-body);
  --typeset-font-mono: var(--font-mono, ui-monospace, monospace);
  --typeset-size: 1em;
  --typeset-leading: 1.75;
  --typeset-flow: 1.25em;
  --typeset-rule: var(--border, color-mix(in srgb, currentColor 18%, transparent));
  --typeset-subtle: var(--muted-foreground, color-mix(in srgb, currentColor 72%, transparent));
  --typeset-surface: var(--muted, color-mix(in srgb, currentColor 7%, transparent));

  font-family: var(--typeset-font-body);
  font-size: var(--typeset-size);
  line-height: var(--typeset-leading);
  overflow-wrap: anywhere;
  color: var(--foreground, inherit);
}

@media screen and (width < 48rem) {
  .typeset {
    font-size: calc(1.125 * var(--typeset-size));
  }
}

${TYPESET_CONTENT_SELECTOR} {
  &:where(p, ol, ul, pre, blockquote, figure, table, details, dl, hr) {
    margin: var(--typeset-flow) 0 0;
  }

  &:where(h1, h2, h3, h4, h5, h6) {
    margin: var(--typeset-flow) 0 0;
    font-family: var(--typeset-font-heading);
    font-weight: 620;
    line-height: 1.4;
    letter-spacing: -0.025em;
    text-wrap: balance;
  }

  &:where(h1) {
    font-size: 1.8em;
    line-height: 1.22;
    letter-spacing: -0.038em;
  }

  &:where(h2) {
    margin-block-start: calc(1.4 * var(--typeset-flow));
    font-size: 1.3em;
  }

  &:where(h3) { font-size: 1.125em; }
  &:where(h4) { font-size: 1em; }
  &:where(h5) { font-size: 0.875em; }
  &:where(h6) {
    font-size: 0.8125em;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  &:where(h5, h6, del, s, small, figcaption, caption, dd) {
    color: var(--typeset-subtle);
  }

  &:where(:is(h1, h2, h3, h4, h5, h6) + *) { margin-block-start: 1em; }
  &:where([id]) { scroll-margin-block-start: var(--typeset-flow); }
  &:where(strong, b, dt, summary, th) { font-weight: 600; }
  &:where(a) {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 0.18em;
    text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
  }

  &:where(a:hover) { text-decoration-color: currentColor; }
  &:where(a, summary):focus-visible {
    outline: 2px solid var(--ring, currentColor);
    outline-offset: 0.2em;
  }

  &:where(mark) {
    background: color-mix(in srgb, #facc15 35%, transparent);
    color: inherit;
    padding-inline: 0.12em;
  }

  &:where(abbr[title]) { text-decoration: underline dotted; cursor: help; }
  &:where(sub, sup) { font-size: 0.75em; line-height: 0; }
  &:where(sup a) { text-decoration: none; }
  &:where(ol, ul) { padding-inline-start: 1.5em; }
  &:where(ol) { list-style: decimal; }
  &:where(ol[type]) { list-style-type: revert; }
  &:where(ul) { list-style: disc; }
  &:where(ul ul) { list-style: circle; }
  &:where(ul ul ul) { list-style: square; }
  &:where(li, li > :is(ul, ol, p)) { margin-block-start: 0.4em; }
  &:where(li) { padding-inline-start: 0.25em; }
  &:where(li, summary)::marker { color: var(--typeset-subtle); }
  &:where(.contains-task-list) { padding: 0; list-style: none; }
  &:where(input[type="checkbox"]) {
    accent-color: var(--primary, currentColor);
    margin-inline-end: 0.45em;
    vertical-align: -0.1em;
  }

  &:where(summary) { cursor: pointer; }
  &:where(dt) { margin-block-start: 1em; }
  &:where(dd) { margin: 0.25em 0 0; padding-inline-start: 1em; }
}`;

/**
 * Code, quotations, tables, and media. Angular processes these rules separately from the type
 * scale, as it does for UiTypography.
 */
export const TYPESET_BLOCKS = `${TYPESET_CONTENT_SELECTOR} {
  &:where(kbd) {
    font-family: inherit;
    font-size: 0.85em;
    border: 1px solid var(--typeset-rule);
    border-block-end-width: 2px;
    border-radius: 0.35em;
    padding: 0.1em 0.35em;
  }

  &:where(code, pre, samp) { font-family: var(--typeset-font-mono); }
  &:where(:not(pre) > code, samp) {
    font-size: 0.87em;
    padding: 0.13em 0.32em;
    border-radius: 0.32em;
    background: var(--typeset-surface);
  }

  &:where(pre) {
    padding: 1em 1.15em;
    border-radius: var(--radius, 0.65em);
    background: var(--typeset-surface);
    font-size: 0.875em;
    line-height: 1.6;
    tab-size: 2;
    direction: ltr;
    text-align: start;
  }

  &:where(pre > code) { font: inherit; }
  &:where(blockquote) {
    border-inline-start: 2px solid var(--typeset-rule);
    padding-inline-start: 1.1em;
    font-style: italic;
  }

  &:where(hr) {
    border: 0;
    border-block-start: 1px solid var(--typeset-rule);
    margin-block-start: calc(1.75 * var(--typeset-flow));
  }

  &:where(hr + *) { margin-block-start: calc(1.75 * var(--typeset-flow)); }
  &:where(pre, table) {
    display: block;
    overflow-x: auto;
    max-inline-size: 100%;
  }

  &:where(math[display="block"]) {
    margin-block-start: var(--typeset-flow);
    max-inline-size: 100%;
    overflow-x: auto;
  }
  &:where(table) {
    border-collapse: collapse;
    font-size: 0.925em;
    font-variant-numeric: tabular-nums;
  }

  &:where(td, th) {
    padding: 0.55em 0.9em;
    border-bottom: 1px solid var(--typeset-rule);
    white-space: nowrap;
    text-align: start;
  }

  &:where(th) { background: var(--typeset-surface); }
  &:where(img, video, svg, picture) {
    max-inline-size: 100%;
    block-size: auto;
    border-radius: var(--radius, 0.65em);
  }

  &:where(figcaption, caption) {
    font-size: 0.875em;
    text-align: center;
    margin-block-start: 0.65em;
    caption-side: bottom;
  }

  &:where(.typeset > :first-child, blockquote > :first-child, li > :first-child) {
    margin-block-start: 0;
  }
}`;

/**
 * The preview and the user's project share one portable stylesheet scoped to .typeset.
 * Exclusions let authors embed custom components or opt out of formatting for a subtree.
 * Spacing above a block depends only on preceding text so appending a response fragment leaves
 * earlier blocks in place.
 */
export const TYPESET_STYLESHEET = [TYPESET_PROSE, TYPESET_BLOCKS].join('\n\n');
