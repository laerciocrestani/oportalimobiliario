import type { ReservationProposal } from '@/lib/api'

export function isReturnedOrRejectedProposal(
  proposal: ReservationProposal | null | undefined,
): proposal is ReservationProposal & { decision: 'rejected' | 'returned' } {
  return proposal?.decision === 'rejected' || proposal?.decision === 'returned'
}
