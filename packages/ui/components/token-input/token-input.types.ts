/**
 * Rejected values from one input operation. Skip duplicates and leave excess values in the editor
 * for correction.
 */
export interface UiTokenInputRejection {
    readonly duplicates: readonly string[];
    readonly overflow: readonly string[];
}
