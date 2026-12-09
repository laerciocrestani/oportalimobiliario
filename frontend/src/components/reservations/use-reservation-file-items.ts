import { useState } from 'react'
import type { ReservationFileItem } from '@/components/reservations/ReservationAttachmentField'

export function useReservationFileItems(initial: ReservationFileItem[] = []) {
  const [files, setFiles] = useState<ReservationFileItem[]>(initial)
  return { files, setFiles }
}
