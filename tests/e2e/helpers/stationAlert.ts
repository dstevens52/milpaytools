/**
 * The station email alert's state in this build (alert move build): pending until
 * DoD publishes next year's BAH, from the same flags the page uses. Specs find
 * the alert's button by this exact label, so they follow the release-day flip.
 */
import { BAH_2027_STATUS } from '../../../src/data/bah/2027-status';
import { bahAlertPending, bahNoticeMode, bahStationAlertCopy } from '../../../src/lib/calculations/bahTransition';

export const STATION_ALERT_PENDING = bahAlertPending(bahNoticeMode(), BAH_2027_STATUS.status === 'released');

/** The alert's copy as the page renders it for a station and rate-card selection. */
export function stationAlertCopy(stationName: string, grade = 'E-5', hasDependents = true) {
  return bahStationAlertCopy(stationName, grade, hasDependents, STATION_ALERT_PENDING);
}

/** The submit button's label (the same for every station). */
export const STATION_ALERT_BUTTON = stationAlertCopy('x').button;
