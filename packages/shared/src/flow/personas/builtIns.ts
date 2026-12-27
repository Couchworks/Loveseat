import { accessibilitySpecialist } from './accessibilitySpecialist.ts'
import { backendEngineer } from './backendEngineer.ts'
import { performanceEngineer } from './performanceEngineer.ts'
import type { Persona } from './persona.ts'
import { qaTester } from './qaTester.ts'
import { securityEngineer } from './securityEngineer.ts'
import { techWriter } from './techWriter.ts'
import { uiDesigner } from './uiDesigner.ts'
import { uxEngineer } from './uxEngineer.ts'

export const builtInPersonas: Persona[] = [
  accessibilitySpecialist,
  backendEngineer,
  performanceEngineer,
  qaTester,
  securityEngineer,
  techWriter,
  uiDesigner,
  uxEngineer,
]
