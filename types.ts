export interface Material {
  id: string;
  name: string;
  color: string;
  youngsModulus: number; // E (GPa)
  yieldStrength: number; // σy (MPa)
  ultimateStrength: number; // σuts (MPa)
  fractureStrain: number; // εf (percentage expressed as decimal, e.g., 0.25 for 25%)
  fractureStrength: number; // σf (MPa) - Stress at break
  density: number; // g/cm3 (for info)
}

export interface DataPoint {
  strain: number; // x-axis
  stress1: number | null; // y-axis material 1
  stress2?: number | null; // y-axis material 2
}

export enum SimulationState {
  IDLE = 'IDLE',
  RUNNING = 'RUNNING',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
}

export interface CurrentReadings {
  stress: number;
  strain: number;
  elongation: number; // mm (assuming standard gauge length)
  force: number; // kN (assuming standard area)
  phase: 'Elástica' | 'Plástica' | 'Estricción' | 'Rotura' | 'Inicio';
}
