import type { UiIcon } from '../../utils/icon';

/**
 * Accordion expansion mode.
 *
 * - `single` allows at most one open item.
 * - `multiple` allows several open items.
 */
export type UiAccordionType = 'single' | 'multiple';

/**
 * Selection in single mode.
 */
export type UiAccordionSingleValue = string | null;

/**
 * Selection in multiple mode.
 */
export type UiAccordionMultipleValue = string[];

/**
 * Selection value for either accordion mode.
 */
export type UiAccordionValue =
    | UiAccordionSingleValue
    | UiAccordionMultipleValue;

/**
 * Visual style of the accordion root.
 *
 * - `default` uses the standard source styles.
 * - `bordered` keeps the original shared border.
 * - `separated` renders each item as a separate card.
 * - `faq` uses a question-and-answer layout.
 * - `plain` leaves the root unstyled.
 */
export type UiAccordionVariant =
    | 'default'
    | 'bordered'
    | 'separated'
    | 'faq'
    | 'plain';

/**
 * Item style. Use `inherit` to follow the root accordion.
 */
export type UiAccordionItemVariant =
    | 'inherit'
    | 'default'
    | 'bordered'
    | 'separated'
    | 'faq'
    | 'plain';

/**
 * Trigger style. Use `inherit` to follow the item or its root.
 */
export type UiAccordionTriggerVariant =
    | 'inherit'
    | 'default'
    | 'ghost'
    | 'surface'
    | 'faq'
    | 'plain';

/**
 * Panel style. Use `inherit` to follow the item or its root.
 */
export type UiAccordionContentVariant =
    | 'inherit'
    | 'default'
    | 'surface'
    | 'faq'
    | 'plain'
    | 'soft'
    | 'card';

/**
 * Size of the trigger.
 */
export type UiAccordionSize =
    | 'sm'
    | 'default'
    | 'lg';

/**
 * Trigger indicator.
 *
 * - `chevron` rotates a downward chevron.
 * - `plus-minus` animates a plus into a minus.
 * - `custom` displays the supplied `UiIcon`.
 * - `none` hides the indicator.
 */
export type UiAccordionIconMode =
    | 'chevron'
    | 'plus-minus'
    | 'custom'
    | 'none';

/**
 * Placement of the icon relative to the label.
 */
export type UiAccordionIconPosition =
    | 'left'
    | 'right';

/**
 * How the panel handles content that exceeds its bounds.
 */
export type UiAccordionContentOverflow =
    | 'hidden'
    | 'auto'
    | 'visible';

/**
 * Custom Lucide icon or compatible Font Awesome definition.
 */
export type UiAccordionIcon = UiIcon | null;
