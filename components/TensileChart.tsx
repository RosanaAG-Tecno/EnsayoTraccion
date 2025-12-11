import React, { useState, useMemo } from 'react';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  ReferenceLine,
  ReferenceArea
} from 'recharts';
import { DataPoint, Material } from '../types';
import { Eye, EyeOff } from 'lucide-react';

interface TensileChartProps {
  data: DataPoint[];
  material1: Material;
  material2?: Material | null;
  onHover?: (data: DataPoint | null) => void;
}

export const TensileChart: React.FC<TensileChartProps> = ({ data, material1, material2, onHover }) => {
  const [useDidacticScale, setUseDidacticScale] = useState<boolean>(true);

  // --- CONFIGURACIÓN DE LA ESCALA DIDÁCTICA ---
  // El objetivo es magnificar la zona elástica (muy pequeña en la realidad) para que sea visible
  // junto a la zona plástica.
  const MAGNIFICATION = 50; // Factor de zoom para la zona elástica
  
  // Calculamos el punto de "rodilla" (Knee) basado en el material 1.
  // Es el punto de deformación donde termina la magnificación y empieza la escala normal.
  // Lo ponemos un poco después del límite elástico para dar margen.
  const E_Mpa = material1.youngsModulus * 1000;
  const yieldStrain = material1.yieldStrength / E_Mpa;
  const KNEE_STRAIN = yieldStrain * 1.2; 

  // Funciones de transformación (Biyección: Real <-> Visual)
  const toDisplay = (strain: number) => {
    if (!useDidacticScale) return strain;
    if (strain <= KNEE_STRAIN) {
      return strain * MAGNIFICATION;
    }
    return (KNEE_STRAIN * MAGNIFICATION) + (strain - KNEE_STRAIN);
  };

  const toReal = (display: number) => {
    if (!useDidacticScale) return display;
    const kneeDisplay = KNEE_STRAIN * MAGNIFICATION;
    if (display <= kneeDisplay) {
      return display / MAGNIFICATION;
    }
    return (display - kneeDisplay) + KNEE_STRAIN;
  };

  // --- PREPARACIÓN DE DATOS ---
  // Transformamos los datos brutos para añadir la coordenada 'displayStrain'
  const chartData = useMemo(() => {
    return data.map(d => ({
      ...d,
      displayStrain: toDisplay(d.strain)
    }));
  }, [data, useDidacticScale, material1]);

  // --- CÁLCULO DE ZONES (En coordenadas visuales) ---
  const utsStrain = material1.fractureStrain * 0.6;
  const fractureStrain = material1.fractureStrain;

  const xYieldDisplay = toDisplay(yieldStrain);
  const xUtsDisplay = toDisplay(utsStrain);
  const xFractureDisplay = toDisplay(fractureStrain);

  // --- GENERACIÓN DE TICKS (MARCAS DEL EJE X) ---
  const generateTicks = () => {
    const ticks = [0];
    
    // 1. Marca exacta en el límite elástico
    ticks.push(yieldStrain);

    // 2. Marcas para la zona plástica
    const maxStrain = Math.max(fractureStrain, material2?.fractureStrain || 0);
    const step = 0.05; 
    
    for (let s = step; s < maxStrain + step; s += step) {
      if (Math.abs(s - yieldStrain) > 0.01) {
        ticks.push(s);
      }
    }
    
    return ticks.map(t => toDisplay(t));
  };

  const xTicks = generateTicks();
  const xDomain: [number | string, number | string] = [0, 'auto'];

  // Determinar si hay espacio suficiente para las etiquetas
  const showElasticLabel = useDidacticScale; // En escala real es demasiado pequeña

  return (
    <div className="w-full h-[500px] bg-white rounded-lg border border-slate-200 p-4 shadow-sm flex flex-col">
      <div className="flex flex-wrap justify-between items-center mb-2 gap-2">
        <h3 className="text-sm font-bold text-slate-700">
          DIAGRAMA TENSIÓN - DEFORMACIÓN
        </h3>
        
        <button
          onClick={() => setUseDidacticScale(!useDidacticScale)}
          className={`flex items-center px-3 py-1.5 text-xs font-medium rounded-full transition-colors border ${
             useDidacticScale 
               ? 'bg-indigo-50 text-indigo-700 border-indigo-200' 
               : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
          title={useDidacticScale ? "Ver escala real (zona elástica casi invisible)" : "Ver escala didáctica (zona elástica ampliada)"}
        >
          {useDidacticScale ? (
             <><Eye className="w-3 h-3 mr-1.5" /> Vista Didáctica (Distorsionada)</>
          ) : (
             <><EyeOff className="w-3 h-3 mr-1.5" /> Vista Escala Real</>
          )}
        </button>
      </div>

      <div className="text-[10px] text-slate-400 mb-2 flex justify-between items-center flex-wrap gap-2">
        {useDidacticScale && <span className="italic">* Escala eje X distorsionada para visualizar Zona Elástica.</span>}
        {!useDidacticScale && <span className="italic">* Escala Real (1:1).</span>}
        <span className="ml-auto flex items-center gap-2">
           <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-blue-200 mr-1 border border-blue-300"></span>Elástica</span>
           <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-yellow-200 mr-1 border border-yellow-300"></span>Plástica</span>
           <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-orange-200 mr-1 border border-orange-300"></span>Rotura</span>
        </span>
      </div>
      
      <div className="flex-1 w-full min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 20, right: 30, left: 10, bottom: 30 }}
            onMouseMove={(e: any) => {
              if (onHover) {
                if (e && e.activePayload && e.activePayload.length > 0) {
                   const payload = e.activePayload[0].payload;
                   if (payload) {
                      onHover(payload as DataPoint);
                      return;
                   }
                }
                onHover(null);
              }
            }}
            onMouseLeave={() => {
              if (onHover) onHover(null);
            }}
          >
            <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
            
            {/* --- ZONAS DE FONDO (Siempre visibles para Mat 1) --- */}
            {/* IMPORTANT: pointerEvents: 'none' prevents these areas from blocking hover events */}
            
            {/* ZONA ELÁSTICA */}
            <ReferenceArea 
              x1={0} 
              x2={xYieldDisplay} 
              fill="#dbeafe" // blue-100
              fillOpacity={0.6}
              style={{ pointerEvents: 'none' }}
            />
            <ReferenceLine x={xYieldDisplay} stroke="#3b82f6" strokeDasharray="3 3" strokeOpacity={0.5} style={{ pointerEvents: 'none' }} />
            
            {/* ZONA PLÁSTICA */}
            <ReferenceArea 
              x1={xYieldDisplay} 
              x2={xUtsDisplay} 
              fill="#fef9c3" // yellow-100
              fillOpacity={0.4} 
              style={{ pointerEvents: 'none' }}
            />
            
            {/* ZONA ROTURA (Necking) */}
            <ReferenceArea 
              x1={xUtsDisplay} 
              x2={xFractureDisplay} 
              fill="#ffedd5" // orange-100
              fillOpacity={0.5} 
              style={{ pointerEvents: 'none' }}
            />

            {/* ETIQUETAS DE ZONA (Solo si hay espacio/modo didáctico) */}
            {showElasticLabel && (
              <ReferenceLine x={xYieldDisplay / 2} stroke="none" label={{ value: "ELÁSTICA", position: 'insideTop', fill: '#1e40af', fontSize: 10, fontWeight: 'bold' }} style={{ pointerEvents: 'none' }} />
            )}
            
            {/* La zona plástica suele ser grande, la mostramos siempre salvo que sea minúscula */}
            <ReferenceLine x={(xYieldDisplay + xUtsDisplay) / 2} stroke="none" label={{ value: "PLÁSTICA", position: 'insideTop', fill: '#854d0e', fontSize: 10, fontWeight: 'bold' }} style={{ pointerEvents: 'none' }} />
            <ReferenceLine x={(xUtsDisplay + xFractureDisplay) / 2} stroke="none" label={{ value: "ROTURA", position: 'insideTop', fill: '#9a3412', fontSize: 10, fontWeight: 'bold' }} style={{ pointerEvents: 'none' }} />

            <XAxis 
              dataKey="displayStrain" 
              type="number" 
              domain={xDomain}
              ticks={xTicks} 
              tickFormatter={(val) => {
                 const realVal = toReal(val);
                 return Math.abs(realVal) < 0.0001 ? "0" : realVal.toString().substring(0, 5);
              }}
              label={{ 
                value: 'Alargamiento Unitario (ε = ΔL/L₀) [mm/mm]', 
                position: 'insideBottom', 
                offset: -20,
                fill: '#475569',
                fontSize: 12
              }}
              height={50}
            />
            
            <YAxis 
              label={{ value: 'Tensión (σ) [MPa]', angle: -90, position: 'insideLeft', offset: 0, fill: '#475569', fontSize: 12 }} 
              domain={[0, 'auto']}
              tick={{fontSize: 11}}
            />
            
            <Tooltip 
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const realStrain = toReal(label);
                  // Determinar zona actual
                  let currentZone = "";
                  if (realStrain <= yieldStrain) currentZone = "Zona Elástica";
                  else if (realStrain <= utsStrain) currentZone = "Zona Plástica";
                  else if (realStrain <= fractureStrain) currentZone = "Zona de Rotura";

                  return (
                    <div className="bg-white p-3 border border-slate-200 shadow-lg rounded-lg text-xs">
                      <div className="mb-2 pb-2 border-b border-slate-100">
                        <p className="font-bold text-slate-700">
                          ε: {realStrain.toFixed(4)} 
                        </p>
                        <p className="text-slate-500 italic">{currentZone}</p>
                      </div>
                      {payload.map((entry: any, index: number) => (
                        <p key={index} style={{ color: entry.color }} className="font-semibold text-sm">
                          {entry.name}: {entry.value?.toFixed(1)} MPa
                        </p>
                      ))}
                    </div>
                  );
                }
                return null;
              }}
            />
            
            <Legend verticalAlign="top" height={36} wrapperStyle={{fontSize: '12px'}}/>

            {/* GRAFICA MATERIAL 1 */}
            <Area
              type="monotone"
              dataKey="stress1"
              stroke={material1.color}
              strokeWidth={3}
              fill={material1.color}
              fillOpacity={0.2} 
              name={material1.name}
              isAnimationActive={false}
              activeDot={{ r: 6, strokeWidth: 0 }}
            />

            {/* GRAFICA MATERIAL 2 (Comparativa) */}
            {material2 && (
              <Line
                type="monotone"
                dataKey="stress2"
                stroke={material2.color}
                strokeWidth={2}
                strokeDasharray="5 5"
                name={material2.name}
                dot={false}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};