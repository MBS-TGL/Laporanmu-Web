import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import type {
  Pickup,
  PickupFormValues,
  Visit,
  VisitFormValues,
  VisitStatus,
} from './types'

const VISIT_SELECT =
  'id, student_id, visitor_name, relation, planned_at, status, officer_id, note, created_at, student:students!visits_student_id_fkey(name, registration_code, phone, classes!students_class_id_fkey(id, name))'

const PICKUP_SELECT =
  'id, student_id, leave_permit_id, picker_name, picker_relation, picker_id_number, proof_url, out_at, back_at, status, validated_by, validated_at, note, created_at, student:students!pickups_student_id_fkey(name, registration_code, phone, classes!students_class_id_fkey(id, name)), permit:leave_permits!pickups_leave_permit_id_fkey(id, destination, purpose, leave_date, return_deadline, status)'

export async function fetchVisits(): Promise<Visit[]> {
  const { data, error } = await supabase
    .from('visits')
    .select(VISIT_SELECT)
    .is('deleted_at', null)
    .order('planned_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Visit[]
}

export async function createVisit(values: VisitFormValues): Promise<void> {
  const { error } = await supabase.from('visits').insert({
    student_id: values.student_id,
    visitor_name: values.visitor_name.trim(),
    relation: values.relation.trim() || 'wali',
    planned_at: values.planned_at,
    note: values.note?.trim() || null,
    status: 'planned',
  })
  if (error) throw error
}

export async function updateVisitStatus(
  id: string,
  status: VisitStatus,
  officerId: string | null,
): Promise<void> {
  const patch: Record<string, string | null> = { status }
  if (officerId) patch.officer_id = officerId
  const { error } = await supabase.from('visits').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteVisit(id: string): Promise<void> {
  await softDelete('visits', id)
}

export async function fetchPickups(): Promise<Pickup[]> {
  const { data, error } = await supabase
    .from('pickups')
    .select(PICKUP_SELECT)
    .is('deleted_at', null)
    .order('out_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Pickup[]
}

export async function createPickup(values: PickupFormValues): Promise<void> {
  const { error } = await supabase.from('pickups').insert({
    student_id: values.student_id,
    leave_permit_id: values.leave_permit_id || null,
    picker_name: values.picker_name.trim(),
    picker_relation: values.picker_relation.trim(),
    picker_id_number: values.picker_id_number.trim(),
    proof_url: values.proof_url?.trim() || null,
    out_at: values.out_at,
    note: values.note?.trim() || null,
    status: 'pending',
  })
  if (error) throw error
}

export async function validatePickup(id: string, validatedBy: string | null): Promise<void> {
  const { error } = await supabase
    .from('pickups')
    .update({
      status: 'validated',
      validated_by: validatedBy,
      validated_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) throw error
}

export async function returnPickup(id: string): Promise<void> {
  const { error } = await supabase
    .from('pickups')
    .update({ status: 'returned', back_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function cancelPickup(id: string): Promise<void> {
  const { error } = await supabase.from('pickups').update({ status: 'cancelled' }).eq('id', id)
  if (error) throw error
}

export async function deletePickup(id: string): Promise<void> {
  await softDelete('pickups', id)
}
