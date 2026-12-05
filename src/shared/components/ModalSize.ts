/** Skala lebar modal standar aplikasi. `width` eksplisit tetap menang bila diberikan. */
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl'

export const MODAL_SIZE: Record<ModalSize, number> = { sm: 480, md: 520, lg: 680, xl: 800 }
