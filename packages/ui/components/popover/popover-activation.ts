/**
 * Preserves the component's internal adapter name while delegating keyboard activation,
 * cancellation, and listener cleanup to the shared UI utility.
 */
export { bindUiAction as bindPopoverAction } from '../../utils/activation';
