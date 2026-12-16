import type { ReactNode } from 'react'
import { MotionConfig } from 'motion/react'

/**
 * reducedMotion="user": transform/layout motion mati saat OS
 * prefers-reduced-motion; opacity tetap jalan agar transisi tidak mendadak
 * (R-39 / DESIGN.md #5).
 *
 * Diletakkan di shell (MainLayout, PublicShell, ExamPage) — bukan di
 * providers — supaya runtimes motion tidak ikut entry chunk untuk halaman
 * yang tidak menganimasikan apa pun (landing, login).
 */
export function MotionBoundary({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
