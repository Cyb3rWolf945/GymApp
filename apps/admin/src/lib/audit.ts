// `admin_audit_log` entries. Every view of a user's health data and every admin action writes one.

export const AUDIT_ACTIONS = [
  'admin_login',
  'mfa_enrolled',
  'mfa_verified',
  'view_user_list',
  'view_user_health',
  'view_guardrail_queue',
  'grant_comp',
  'regenerate_plan',
  'resend_magic_link',
  'export_user_data',
  'delete_user',
  'review_guardrail',
  'edit_content',
  'add_cost_entry',
  'delete_cost_entry',
  'create_prompt_version',
  'activate_prompt_version',
  'admin_action',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditEntry {
  adminId: string;
  action: AuditAction;
  /** What was touched: `user:<id>`, a page path, … Never the data itself. */
  target?: string;
  /** Small, non-sensitive context (counts, filters). Health data never goes in here. */
  details?: Record<string, string | number | boolean | null>;
}

export function auditRow(e: AuditEntry) {
  return { admin_id: e.adminId, action: e.action, target: e.target ?? null, details: e.details ?? null };
}
