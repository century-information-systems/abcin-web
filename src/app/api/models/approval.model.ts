// Mirrors the M5 approval endpoints on abcin-api: App\Services\ApprovalService.
// `kind` picks which paginated queue GET /approvals returns — see
// ApprovalEndpoint.queue() for why they aren't merged into one list.

export type ApprovalKind = 'membership' | 'player';

export interface ListApprovalsParams {
  kind?: ApprovalKind;
  club_id?: number;
  page?: number;
  per_page?: number;
}
