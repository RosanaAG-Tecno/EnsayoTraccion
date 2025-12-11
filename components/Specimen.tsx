import React from 'react';
import { Material } from '../types';

interface SpecimenProps {
  material: Material;
  strain: number; // Current strain (0 to fractureStrain)
  isBroken: boolean;
}

export const Specimen: React.FC<SpecimenProps> = ({ material, strain, isBroken }) => {
  // Visual scaling factors
  const baseWidth = 200;
  const baseHeight = 40;
  
  // Calculate visual elongation
  // We exaggerate the visual strain slightly so it's visible on screen
  const visualStrainMultiplier = 1.0; 
  const elongation = baseWidth * strain * visualStrainMultiplier;
  const currentWidth = baseWidth + elongation;

  // Calculate Necking (Estricción)
  // Necking usually starts heavily after Ultimate Tensile Strength.
  // We simplify: Calculate percentage of progress towards fracture.
  const progress = strain / material.fractureStrain;
  
  // Determine necking factor. 
  // If brittle (low fracture strain), less necking.
  // If ductile, more necking starting around 70% of fracture strain (simulated).
  let neckingFactor = 0;
  if (!isBroken && progress > 0.6) {
    neckingFactor = (progress - 0.6) * 0.8; // Factor 0 to ~0.3
  }
  
  const neckingAmount = baseHeight * neckingFactor;
  const centerHeight = isBroken ? 0 : baseHeight - neckingAmount;

  // Colors
  const mainColor = material.color;
  const gripColor = '#334155'; // Slate 700

  return (
    <div className="flex flex-col items-center justify-center w-full h-64 bg-slate-50 border border-slate-200 rounded-lg overflow-hidden relative">
      <div className="absolute top-4 left-4 text-xs font-semibold text-slate-400">VISUALIZACIÓN DE PROBETA</div>
      
      {/* SVG Container */}
      <svg 
        width="100%" 
        height="100%" 
        viewBox="-50 -50 400 100" 
        preserveAspectRatio="xMidYMid meet"
        className="overflow-visible"
      >
        {/* Left Grip (Fixed) */}
        <rect x="-40" y="-30" width="40" height="60" fill={gripColor} rx="4" />
        
        {/* The Specimen */}
        {/* We use a path to simulate necking */}
        <g transform={`translate(0, 0)`}>
          {!isBroken ? (
            <path
              d={`
                M 0,${-baseHeight/2} 
                L ${currentWidth},${-baseHeight/2} 
                Q ${currentWidth/2},${-centerHeight/2} ${currentWidth/2},${-centerHeight/2}
                Q ${currentWidth/2},${-centerHeight/2} 0,${-baseHeight/2}
                Z
                
                M 0,${baseHeight/2}
                L ${currentWidth},${baseHeight/2}
                Q ${currentWidth/2},${centerHeight/2} ${currentWidth/2},${centerHeight/2}
                Q ${currentWidth/2},${centerHeight/2} 0,${baseHeight/2}
                Z
                
                M 0,${-baseHeight/2} L 0,${baseHeight/2}
                M ${currentWidth},${-baseHeight/2} L ${currentWidth},${baseHeight/2}
              `}
              fill={mainColor}
              stroke={mainColor}
              strokeWidth="1"
              opacity="0.8"
            />
          ) : (
            // Broken State - Two pieces
            <g>
              {/* Left Piece */}
               <path
                d={`
                  M 0,${-baseHeight/2} 
                  L ${currentWidth/2 - 5},${-baseHeight/2} 
                  L ${currentWidth/2},${-centerHeight/2 + 2}
                  L ${currentWidth/2 - 5},${baseHeight/2}
                  L 0,${baseHeight/2}
                  Z
                `}
                fill={mainColor}
                opacity="0.8"
              />
              {/* Right Piece */}
               <path
                d={`
                  M ${currentWidth},${-baseHeight/2} 
                  L ${currentWidth/2 + 5},${-baseHeight/2} 
                  L ${currentWidth/2},${-centerHeight/2 + 2}
                  L ${currentWidth/2 + 5},${baseHeight/2}
                  L ${currentWidth},${baseHeight/2}
                  Z
                `}
                fill={mainColor}
                opacity="0.8"
              />
            </g>
          )}
          
          {/* Fill the body rect for simple rendering if no necking/path complex logic (fallback) */}
           {!isBroken && (
            <rect 
              x="0" 
              y={-baseHeight/2} 
              width={currentWidth} 
              height={baseHeight} 
              fill={mainColor} 
              opacity="0.3" // Inner glow
            />
           )}
        </g>

        {/* Right Grip (Moving) */}
        <rect x={currentWidth} y="-30" width="40" height="60" fill={gripColor} rx="4" />

        {/* Force Arrows */}
        <defs>
          <marker id="arrowhead-l" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
            <polygon points="10 0, 0 3.5, 10 7" fill="#64748b" />
          </marker>
          <marker id="arrowhead-r" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
          </marker>
        </defs>

        <line x1="-50" y1="40" x2="-10" y2="40" stroke="#64748b" strokeWidth="3" markerEnd="url(#arrowhead-l)" />
        <line x1={currentWidth + 10} y1="40" x2={currentWidth + 50} y2="40" stroke="#64748b" strokeWidth="3" markerEnd="url(#arrowhead-r)" />
        <text x={currentWidth/2} y="50" textAnchor="middle" fontSize="8" fill="#64748b">Fuerza (F)</text>
      </svg>
    </div>
  );
};
