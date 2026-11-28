/**
 * The activity events the site records, shared by the beacon on the client
 * and the route that accepts it. Anything not named here is dropped.
 */
export const TRACK_EVENTS = [
  'chat_open',
  'cv_download',
  'project_open',
  'locale_switch',
  'outbound',
] as const;

export type TrackEvent = (typeof TRACK_EVENTS)[number];
