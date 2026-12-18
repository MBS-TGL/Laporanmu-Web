export interface PickupIdentity {
  picker_name: string
  picker_relation: string
  picker_id_number: string
}

/** Penjemput wajib terdaftar (nama, hubungan, nomor identitas tidak kosong). */
export function hasRegisteredPicker(pickup: PickupIdentity): boolean {
  return (
    pickup.picker_name.trim().length > 0 &&
    pickup.picker_relation.trim().length > 0 &&
    pickup.picker_id_number.trim().length > 0
  )
}

export function canValidatePickup(pickup: PickupIdentity & { status: string }): boolean {
  return pickup.status === 'pending' && hasRegisteredPicker(pickup)
}
