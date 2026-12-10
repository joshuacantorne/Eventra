import type { Tone } from '@/components/Pill';
import type { AttStatus } from './attendance';

export const STATUS_TONE: Record<AttStatus, Tone> = {
  present: 'success',
  late: 'warning',
  excused: 'info',
};

export const STATUS_LABEL: Record<AttStatus, string> = {
  present: 'Present',
  late: 'Late',
  excused: 'Excused',
};
