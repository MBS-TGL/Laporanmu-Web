export interface Room {
  id: string
  name: string
  code: string | null
  capacity: number | null
  notes: string | null
  is_active: boolean
  deleted_at: string | null
  created_at?: string
}

export interface RoomFormValues {
  name: string
  code?: string
  capacity?: number
  notes?: string
  is_active: boolean
}
