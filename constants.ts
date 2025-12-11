import { Material } from './types';

// Standard specimen dimensions for simulation
export const INITIAL_LENGTH = 100; // mm
export const INITIAL_DIAMETER = 12.8; // mm (standard 0.505 inch round)
export const INITIAL_AREA = Math.PI * Math.pow(INITIAL_DIAMETER / 2, 2); // mm^2

export const MATERIALS: Material[] = [
  {
    id: 'steel_1018',
    name: 'Acero 1018 (Bajo Carbono)',
    color: '#3b82f6', // blue-500
    youngsModulus: 205, // GPa
    yieldStrength: 370, // MPa
    ultimateStrength: 440, // MPa
    fractureStrain: 0.25, // 25%
    fractureStrength: 350, // MPa
    density: 7.87
  },
  {
    id: 'alum_6061',
    name: 'Aluminio 6061-T6',
    color: '#ef4444', // red-500
    youngsModulus: 69, // GPa
    yieldStrength: 276, // MPa
    ultimateStrength: 310, // MPa
    fractureStrain: 0.17, // 17%
    fractureStrength: 200, // MPa
    density: 2.7
  },
  {
    id: 'copper',
    name: 'Cobre Recocido',
    color: '#d97706', // amber-600
    youngsModulus: 110, // GPa
    yieldStrength: 70, // MPa
    ultimateStrength: 220, // MPa
    fractureStrain: 0.45, // 45% Highly ductile
    fractureStrength: 150, // MPa
    density: 8.96
  },
  {
    id: 'titanium',
    name: 'Titanio (Ti-6Al-4V)',
    color: '#8b5cf6', // violet-500
    youngsModulus: 113, // GPa
    yieldStrength: 880, // MPa
    ultimateStrength: 950, // MPa
    fractureStrain: 0.14, // 14%
    fractureStrength: 800, // MPa
    density: 4.43
  },
    {
    id: 'cast_iron',
    name: 'Hierro Fundido (Gris)',
    color: '#475569', // slate-600
    youngsModulus: 100, // GPa
    yieldStrength: 200, // Very brittle, Yield ~= UTS
    ultimateStrength: 200, 
    fractureStrain: 0.005, // 0.5% Very brittle
    fractureStrength: 200,
    density: 7.2
  }
];
