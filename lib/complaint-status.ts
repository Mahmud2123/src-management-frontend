import type { ComplaintStatus, Role } from '@/types';

export const COMPLAINT_STATUS_ORDER = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'IN_PROGRESS',
  'RESOLVED',
] as const satisfies readonly ComplaintStatus[];

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
};

export const COMPLAINT_STATUS_DESCRIPTIONS: Record<ComplaintStatus, string> = {
  SUBMITTED: 'Your complaint was received and is awaiting review.',
  UNDER_REVIEW: 'An authorized representative or unit is reviewing your complaint.',
  IN_PROGRESS: 'The responsible team is actively handling your complaint.',
  RESOLVED: 'Your complaint has been addressed.',
};

const statusClasses: Record<ComplaintStatus, string> = {
  SUBMITTED: 'bg-amber-100 text-amber-800 border-amber-200',
  UNDER_REVIEW: 'bg-violet-100 text-violet-800 border-violet-200',
  IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-200',
  RESOLVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const historyLabels: Record<string, string> = {
  PENDING_REVIEW: 'Submitted',
  PENDING: 'Under Review',
  CLOSED: 'Resolved',
  REJECTED: 'Submitted',
};

export function getComplaintStatusLabel(status: string): string {
  return COMPLAINT_STATUS_LABELS[status as ComplaintStatus] ??
    historyLabels[status] ??
    status.replace(/_/g, ' ');
}

export function getComplaintStatusClasses(status: string): string {
  return statusClasses[status as ComplaintStatus] ?? 'bg-gray-100 text-gray-800 border-gray-200';
}

export function getNextComplaintStatuses(
  status: ComplaintStatus,
  role: Role | undefined,
  assignedUnit?: Role | null,
): ComplaintStatus[] {
  const managers: Role[] = [
    'SUPER_ADMIN',
    'SRC_MEMBER',
    'ICT_UNIT',
    'SECURITY_UNIT',
    'HOSTEL_MANAGEMENT_UNIT',
    'SENATE_UNIT',
  ];
  if (!role || !managers.includes(role)) return [];
  if (
    ['ICT_UNIT', 'SECURITY_UNIT', 'HOSTEL_MANAGEMENT_UNIT', 'SENATE_UNIT'].includes(role) &&
    assignedUnit !== role
  ) return [];

  const index = COMPLAINT_STATUS_ORDER.indexOf(status);
  const nextStatus = COMPLAINT_STATUS_ORDER[index + 1];
  return nextStatus ? [nextStatus] : [];
}
