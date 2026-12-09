import { Palette } from './theme';

export interface StatusStyle {
  backgroundColor: string;
  textColor: string;
}

const SUCCESS_TONE: StatusStyle = {
  backgroundColor: Palette.greenBg,
  textColor: Palette.greenText,
};

const WARNING_TONE: StatusStyle = {
  backgroundColor: Palette.amberBg,
  textColor: Palette.amberText,
};

const DANGER_TONE: StatusStyle = {
  backgroundColor: Palette.redBg,
  textColor: Palette.redText,
};

const INFO_TONE: StatusStyle = {
  backgroundColor: Palette.blueBg,
  textColor: Palette.blueText,
};

const NEUTRAL_TONE: StatusStyle = {
  backgroundColor: Palette.neutralBg,
  textColor: Palette.neutralText,
};

const STATUS_STYLE_MAP: Record<string, StatusStyle> = {
  approved: SUCCESS_TONE,
  completed: SUCCESS_TONE,
  active: SUCCESS_TONE,
  verified: SUCCESS_TONE,
  accepted: SUCCESS_TONE,
  pass: SUCCESS_TONE,
  ready: SUCCESS_TONE,
  pending: WARNING_TONE,
  'edit-pending': WARNING_TONE,
  registered: WARNING_TONE,
  planned: WARNING_TONE,
  'under-testing': WARNING_TONE,
  'wait-for-approval': WARNING_TONE,
  incomplete: WARNING_TONE,
  inconclusive: WARNING_TONE,
  rejected: DANGER_TONE,
  cancelled: DANGER_TONE,
  suspended: DANGER_TONE,
  fail: DANGER_TONE,
  'in-transit': INFO_TONE,
  initiated: INFO_TONE,
  'sent-to-lab': INFO_TONE,
  'with-collector': INFO_TONE,
  'sent-to-factory': INFO_TONE,
  collected: INFO_TONE,
  cultivated: SUCCESS_TONE,
  'wild-collected': INFO_TONE,
};

const STATUS_LABEL_MAP: Record<string, string> = {
  APPROVED: 'Approved',
  COMPLETED: 'Completed',
  ACTIVE: 'Active',
  VERIFIED: 'Verified',
  ACCEPTED: 'Accepted',
  PASS: 'Pass',
  READY: 'Ready',
  PENDING: 'Pending',
  REGISTERED: 'Registered',
  PLANNED: 'Draft',
  UNDER_TESTING: 'Under Testing',
  WAIT_FOR_APPROVAL: 'Awaiting Approval',
  CREATE_PROFILE: 'Profile Setup Required',
  VERIFY_EMAIL: 'Email Verification Required',
  INCOMPLETE: 'Incomplete',
  INCONCLUSIVE: 'Inconclusive',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  SUSPENDED: 'Suspended',
  FAIL: 'Fail',
  IN_TRANSIT: 'In Transit',
  INITIATED: 'Initiated',
  SENT_TO_LAB: 'Sent to Lab',
  WITH_COLLECTOR: 'With Collector',
  SENT_TO_FACTORY: 'Sent to Factory',
  COLLECTED: 'Collected',
  CULTIVATED: 'Cultivated',
  WILD_COLLECTED: 'Wild Collected',
  FARMER: 'Farmer',
  COLLECTOR: 'Collector',
  LAB: 'Laboratory',
  FACTORY: 'Factory',
  ADMIN: 'Administrator',
};

/** Resolve badge colors for any backend workflow status string. */
export function getStatusStyle(value?: string | null): StatusStyle {
  if (!value) return NEUTRAL_TONE;
  const normalized = value.toLowerCase().replaceAll('_', '-').replaceAll(' ', '-');
  return STATUS_STYLE_MAP[normalized] ?? NEUTRAL_TONE;
}

/** Format any backend enum or status key into clean human-readable Title Case. */
export function formatStatusLabel(value?: string | null): string {
  if (!value) return 'Unknown';
  const upper = value.trim().toUpperCase().replaceAll(' ', '_');
  if (STATUS_LABEL_MAP[upper]) {
    return STATUS_LABEL_MAP[upper];
  }
  return value
    .replaceAll('_', ' ')
    .replaceAll('-', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
