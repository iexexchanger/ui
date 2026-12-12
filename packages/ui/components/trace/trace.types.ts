/**
 * Step status describes the outcome of an external process without running it.
 */
export type UiTraceStatus = 'pending' | 'running' | 'success' | 'error' | 'skipped';

/**
 * Orientation sets the list flow. Logical spacing automatically adapts to RTL.
 */
export type UiTraceOrientation = 'vertical' | 'horizontal';
