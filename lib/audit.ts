import { supabase } from './supabase';

export type AuditEntry = {
  id: number;
  actor_name: string | null;
  action: string;
  target_type: string | null;
  target_label: string | null;
  details: Record<string, any> | null;
  created_at: string;
};

export async function listAudit(limit = 40): Promise<AuditEntry[]> {
  const { data, error } = await supabase
    .from('audit_log')
    .select('id, actor_name, action, target_type, target_label, details, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  return error || !data ? [] : (data as AuditEntry[]);
}

export const AUDIT_META: Record<string, { label: string; icon: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  role_changed: { label: 'changed the role of', icon: 'swap-horizontal', tone: 'warning' },
  account_activated: { label: 'activated', icon: 'person-add', tone: 'success' },
  account_deactivated: { label: 'deactivated', icon: 'person-remove', tone: 'danger' },
  event_created: { label: 'created event', icon: 'add-circle', tone: 'success' },
  event_edited: { label: 'edited event', icon: 'create', tone: 'info' },
  event_closed: { label: 'closed event', icon: 'lock-closed', tone: 'warning' },
  event_reopened: { label: 'reopened event', icon: 'lock-open', tone: 'info' },
  event_deleted: { label: 'deleted event', icon: 'trash', tone: 'danger' },
  attendance_added: { label: 'manually checked in', icon: 'person-add', tone: 'info' },
  attendance_corrected: { label: 'corrected attendance of', icon: 'create', tone: 'warning' },
  attendance_removed: { label: 'removed attendance of', icon: 'remove-circle', tone: 'danger' },
};
