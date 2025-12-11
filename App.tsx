import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, Activity, ArrowRightLeft, Info, Calculator, FileText, MousePointer2 } from 'lucide-react';
import { MATERIALS, INITIAL_AREA, INITIAL_LENGTH, INITIAL_DIAMETER } from './constants';
import { Material, DataPoint, SimulationState, CurrentReadings } from './types';
import { Specimen } from './components/Specimen';
import { TensileChart } from './components/TensileChart';

const App: React.FC = () => {
  // --- State ---
  const [mat1Id, setMat1Id] = useState<string>(MATERIALS[0].id);
  const [mat2Id, setMat2Id] = useState<string>('none');
  const [simState, setSimState] = useState<SimulationState>(SimulationState.IDLE);
  const [data, setData] = useState<DataPoint[]>([]);
  const [currentStrain, setCurrentStrain] = useState<number>(0);
  const [hoverData, setHoverData] = useState<DataPoint | null>(null);
  
  // Refs for animation loop
  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>();
  const strainRef = useRef<number>(0); // Mutable ref to avoid closure issues in loop
  
  // --- Derived Data ---
  const mat1 = MATERIALS.find(m => m.id === mat1Id) || MATERIALS[0];
  const mat2 = mat2Id !== 'none' ? MATERIALS.find(m => m.id === mat2Id) : null;
  const isComparing = !!mat2;

  // --- Physics Engine ---
  // Calculates stress based on strain for a given material
  const calculateStress = (strain: number, material: Material): number | null => {
    if (strain > material.fractureStrain) return null; // Broken

    const E = material.youngsModulus * 1000; // Convert GPa to MPa
    const yieldStrain = material.yieldStrength / E;
    const utsStrain = material.fractureStrain * 0.6; // Approximation: UTS happens around 60% of total strain for simulation shape

    // 1. Elastic Region (Linear)
    if (strain <= yieldStrain) {
      return E * strain;
    } 
    
    // 2. Plastic Region (Non-linear)
    // We construct a curve from Yield Point to Fracture Point passing through UTS
    // Simplified model for visualization:
    
    // Check if between yield and UTS (Strain Hardening)
    if (strain <= utsStrain) {
        // Parabolic fit or power law. Let's use a simple quadratic curve that peaks at UTS.
        // Vertex form: y = a(x-h)^2 + k. Vertex (h,k) is (utsStrain, ultimateStrength)
        // Passes through (yieldStrain, yieldStrength)
        
        // k = UTS
        // y = a(x - utsStrain)^2 + UTS
        // yieldStrength = a(yieldStrain - utsStrain)^2 + UTS
        // a = (yieldStrength - UTS) / (yieldStrain - utsStrain)^2
        
        const a = (material.yieldStrength - material.ultimateStrength) / Math.pow(yieldStrain - utsStrain, 2);
        return a * Math.pow(strain - utsStrain, 2) + material.ultimateStrength;
    } 
    
    // 3. Necking Region (Softening)
    // From UTS to Fracture
    else {
        // Curve down to fracture strength
        // y = a(x - utsStrain)^2 + UTS
        // fractureStrength = a(fractureStrain - utsStrain)^2 + UTS
        
        const a = (material.fractureStrength - material.ultimateStrength) / Math.pow(material.fractureStrain - utsStrain, 2);
        return a * Math.pow(strain - utsStrain, 2) + material.ultimateStrength;
    }
  };

  // --- Animation Loop ---
  const animate = useCallback((time: number) => {
    if (lastTimeRef.current !== undefined) {
      const deltaTime = time - lastTimeRef.current;
      
      // ADAPTIVE SIMULATION SPEED
      // Real tensile tests are slow. To visualize the Elastic Region (very small strain)
      // we need to go slow at first, then we can speed up for the Plastic Region.
      
      const yieldStrain1 = mat1.yieldStrength / (mat1.youngsModulus * 1000);
      const yieldStrain2 = mat2 ? mat2.yieldStrength / (mat2.youngsModulus * 1000) : 0;
      const maxYieldStrain = Math.max(yieldStrain1, yieldStrain2);
      
      // Determine slow motion threshold (e.g., 20% past yield point)
      const slowMotionLimit = maxYieldStrain * 1.2;

      let strainRate;
      if (strainRef.current < slowMotionLimit) {
         // Slow speed for Elastic Region to capture high resolution data for the graph
         strainRate = 0.001; // 0.1% strain per second
      } else {
         // Faster speed for Plastic Region
         strainRate = 0.04; // 4% strain per second
      }

      const deltaStrain = (deltaTime / 1000) * strainRate;

      // Update strain
      strainRef.current += deltaStrain;
      
      // Check limits
      const maxStrain1 = mat1.fractureStrain;
      const maxStrain2 = mat2 ? mat2.fractureStrain : 0;
      const globalMax = Math.max(maxStrain1, maxStrain2);

      if (strainRef.current > globalMax + 0.002) {
        setSimState(SimulationState.COMPLETED);
        cancelAnimationFrame(requestRef.current!);
        return;
      }

      setCurrentStrain(strainRef.current);

      // Generate Data Point
      const s1 = calculateStress(strainRef.current, mat1);
      const s2 = mat2 ? calculateStress(strainRef.current, mat2) : undefined;
      
      const newPoint: DataPoint = {
        strain: strainRef.current,
        stress1: s1,
        stress2: s2
      };

      setData(prev => [...prev, newPoint]);
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  }, [mat1, mat2]);

  // --- Controls ---
  const startSimulation = () => {
    setSimState(SimulationState.RUNNING);
    // Reset if it was completed
    if (currentStrain >= mat1.fractureStrain) {
        resetSimulation();
        // Allow state to reset before starting next frame? 
        // Actually animate relies on refs so we just need to reset refs
        strainRef.current = 0;
        setData([]);
    }
    lastTimeRef.current = undefined; // Reset time
    requestRef.current = requestAnimationFrame(animate);
  };

  const pauseSimulation = () => {
    setSimState(SimulationState.PAUSED);
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
  };

  const resetSimulation = () => {
    setSimState(SimulationState.IDLE);
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    setData([]);
    setCurrentStrain(0);
    setHoverData(null);
    strainRef.current = 0;
  };

  useEffect(() => {
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // --- Readings Calculation ---
  const getCurrentReadings = (material: Material, strain: number, currentStress: number | null): CurrentReadings => {
    if (currentStress === null) {
      return { stress: 0, strain: strain, elongation: strain * INITIAL_LENGTH, force: 0, phase: 'Rotura' };
    }
    
    const E = material.youngsModulus * 1000;
    const yieldStrain = material.yieldStrength / E;
    const utsStrain = material.fractureStrain * 0.6;

    let phase: CurrentReadings['phase'] = 'Inicio';
    if (strain <= 0.0001) phase = 'Inicio';
    else if (strain <= yieldStrain) phase = 'Elástica';
    else if (strain <= utsStrain) phase = 'Plástica';
    else phase = 'Estricción';

    return {
      stress: currentStress,
      strain: strain,
      elongation: strain * INITIAL_LENGTH,
      force: (currentStress * INITIAL_AREA) / 1000, // Convert N to kN
      phase
    };
  };

  // Determine what data to show (Live or Hover)
  const activeStrain = hoverData ? hoverData.strain : currentStrain;
  const activeStress = hoverData ? (hoverData.stress1 ?? null) : calculateStress(currentStrain, mat1);
  
  const displayReadings = getCurrentReadings(mat1, activeStrain, activeStress);
  const isBrokenDisplay = activeStrain > mat1.fractureStrain;

  // Calculate Apparent Modulus for display
  const apparentModulus = (displayReadings.phase === 'Elástica' && displayReadings.strain > 0.0001)
      ? (displayReadings.stress / displayReadings.strain) / 1000 // Convert to GPa
      : 0;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-10">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Activity className="h-6 w-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-800">Simulador de Ensayo de Tracción</h1>
          </div>
          <div className="flex items-center space-x-4">
             <a href="https://lawebdeingeniosos.com/ensayo-de-traccion/" target="_blank" rel="noreferrer" className="text-sm text-blue-600 hover:underline flex items-center">
                <Info className="h-4 w-4 mr-1"/> Teoría
             </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Controls & Material Info (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Control Panel */}
            <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
              <h2 className="text-lg font-semibold mb-4 flex items-center">
                <ArrowRightLeft className="w-5 h-5 mr-2 text-slate-500"/>
                Configuración
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Material Principal</label>
                  <select 
                    value={mat1Id} 
                    onChange={(e) => {
                      setMat1Id(e.target.value);
                      resetSimulation();
                    }}
                    disabled={simState === SimulationState.RUNNING}
                    className="w-full border-slate-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 border p-2"
                  >
                    {MATERIALS.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                   <label className="block text-sm font-medium text-slate-700 mb-1 flex justify-between">
                     <span>Comparar con (Opcional)</span>
                     {mat2Id !== 'none' && <span className="text-xs text-blue-600 cursor-pointer" onClick={() => setMat2Id('none')}>Quitar</span>}
                   </label>
                  <select 
                    value={mat2Id} 
                    onChange={(e) => {
                      setMat2Id(e.target.value);
                      resetSimulation();
                    }}
                    disabled={simState === SimulationState.RUNNING}
                    className="w-full border-slate-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 border p-2"
                  >
                    <option value="none">-- Ninguno --</option>
                    {MATERIALS.map(m => (
                      <option key={m.id} value={m.id} disabled={m.id === mat1Id}>{m.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex space-x-2 pt-4">
                  {simState !== SimulationState.RUNNING ? (
                    <button 
                      onClick={startSimulation}
                      className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition flex items-center justify-center font-medium"
                    >
                      <Play className="w-4 h-4 mr-2" /> Iniciar
                    </button>
                  ) : (
                    <button 
                      onClick={pauseSimulation}
                      className="flex-1 bg-amber-500 text-white px-4 py-2 rounded-md hover:bg-amber-600 transition flex items-center justify-center font-medium"
                    >
                      <Pause className="w-4 h-4 mr-2" /> Pausar
                    </button>
                  )}
                  
                  <button 
                    onClick={resetSimulation}
                    className="bg-slate-200 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-300 transition flex items-center justify-center"
                    title="Reiniciar"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Live/Hover Data Panel */}
            <div className={`bg-white rounded-lg p-6 shadow-sm border transition-colors duration-200 ${hoverData ? 'border-indigo-300 ring-2 ring-indigo-100' : 'border-slate-200'}`}>
               <div className="flex justify-between items-center mb-4">
                 <h2 className="text-lg font-semibold text-slate-800 flex items-center">
                    {hoverData ? (
                        <>
                            <MousePointer2 className="w-5 h-5 mr-2 text-indigo-500" />
                            Datos del Cursor
                        </>
                    ) : (
                        'Datos en Tiempo Real'
                    )}
                 </h2>
                 <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                   displayReadings.phase === 'Elástica' ? 'bg-green-100 text-green-800' :
                   displayReadings.phase === 'Plástica' ? 'bg-yellow-100 text-yellow-800' :
                   displayReadings.phase === 'Estricción' ? 'bg-orange-100 text-orange-800' :
                   displayReadings.phase === 'Rotura' ? 'bg-red-100 text-red-800' :
                   'bg-slate-100 text-slate-600'
                 }`}>
                   {displayReadings.phase}
                 </span>
               </div>

               <div className="grid grid-cols-2 gap-4">
                 <div className="bg-slate-50 p-3 rounded border border-slate-100">
                    <p className="text-xs text-slate-500 uppercase">Fuerza (F)</p>
                    <p className="text-xl font-mono font-bold text-slate-900">{isBrokenDisplay ? '0.00' : displayReadings.force.toFixed(2)} <span className="text-sm font-normal text-slate-500">kN</span></p>
                 </div>
                 <div className="bg-slate-50 p-3 rounded border border-slate-100">
                    <p className="text-xs text-slate-500 uppercase">Alargamiento (ΔL)</p>
                    <p className="text-xl font-mono font-bold text-slate-900">{displayReadings.elongation.toFixed(2)} <span className="text-sm font-normal text-slate-500">mm</span></p>
                 </div>
                 <div className="bg-slate-50 p-3 rounded border border-slate-100">
                    <p className="text-xs text-slate-500 uppercase">Tensión (σ)</p>
                    <p className="text-xl font-mono font-bold text-slate-900">{isBrokenDisplay ? '0.00' : displayReadings.stress.toFixed(1)} <span className="text-sm font-normal text-slate-500">MPa</span></p>
                 </div>
                 <div className="bg-slate-50 p-3 rounded border border-slate-100">
                    <p className="text-xs text-slate-500 uppercase">Deformación (ε)</p>
                    <p className="text-xl font-mono font-bold text-slate-900">{(displayReadings.strain * 100).toFixed(2)} <span className="text-sm font-normal text-slate-500">%</span></p>
                 </div>
               </div>

               {/* Calculated Modulus (Only visible in Elastic phase) */}
               {displayReadings.phase === 'Elástica' && apparentModulus > 0 && (
                 <div className="mt-4 bg-blue-50 border border-blue-100 p-2 rounded flex items-center justify-between">
                    <div className="flex items-center text-blue-800 text-xs">
                       <Calculator className="w-3 h-3 mr-1"/>
                       Pendiente (Módulo E)
                    </div>
                    <div className="font-mono text-sm font-bold text-blue-900">
                       {apparentModulus.toFixed(0)} GPa
                    </div>
                 </div>
               )}

               <div className="mt-4 text-xs text-slate-400">
                 *Dimensiones: L₀={INITIAL_LENGTH}mm, Ø={INITIAL_DIAMETER}mm
               </div>
            </div>

            {/* 3. Results & Properties Table (MOVED HERE) */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-800 flex items-center text-sm">
                        <FileText className="w-4 h-4 mr-2 text-slate-500"/>
                        Propiedades del Material
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                            <tr>
                                <th scope="col" className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                                    Propiedad
                                </th>
                                <th scope="col" className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider" style={{ color: mat1.color }}>
                                    {mat1.name}
                                </th>
                                {isComparing && mat2 && (
                                    <th scope="col" className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wider" style={{ color: mat2.color }}>
                                        {mat2.name}
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200 text-xs">
                            <tr className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-medium text-slate-700 break-words">
                                    Módulo de Young (E)
                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">Rigidez</div>
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                    {mat1.youngsModulus} GPa
                                </td>
                                {isComparing && mat2 && (
                                    <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                        {mat2.youngsModulus} GPa
                                    </td>
                                )}
                            </tr>
                            <tr className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-medium text-slate-700 break-words">
                                    Límite Elástico (<span className="font-serif">σ</span><sub>y</sub>)
                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">Inicio def. plástica</div>
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                    {mat1.yieldStrength} MPa
                                </td>
                                {isComparing && mat2 && (
                                    <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                        {mat2.yieldStrength} MPa
                                    </td>
                                )}
                            </tr>
                            <tr className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-medium text-slate-700 break-words">
                                    Resistencia Máxima (UTS)
                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">Pico de carga</div>
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                    {mat1.ultimateStrength} MPa
                                </td>
                                {isComparing && mat2 && (
                                    <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                        {mat2.ultimateStrength} MPa
                                    </td>
                                )}
                            </tr>
                            <tr className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-medium text-slate-700 break-words">
                                    Tensión de Rotura (<span className="font-serif">σ</span><sub>f</sub>)
                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">Fractura final</div>
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                    {mat1.fractureStrength} MPa
                                </td>
                                {isComparing && mat2 && (
                                    <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                        {mat2.fractureStrength} MPa
                                    </td>
                                )}
                            </tr>
                            <tr className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-medium text-slate-700 break-words">
                                    Ductilidad (Elongación)
                                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">Capacidad deformación</div>
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                    {(mat1.fractureStrain * 100).toFixed(1)} %
                                </td>
                                {isComparing && mat2 && (
                                    <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                        {(mat2.fractureStrain * 100).toFixed(1)} %
                                    </td>
                                )}
                            </tr>
                            <tr className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-medium text-slate-700 break-words">
                                    Densidad
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                    {mat1.density} g/cm³
                                </td>
                                {isComparing && mat2 && (
                                    <td className="px-3 py-2 whitespace-nowrap font-mono text-slate-600 align-top">
                                        {mat2.density} g/cm³
                                    </td>
                                )}
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

          </div>

          {/* Right Column: Visualization & Graph (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* 1. Specimen Visualization */}
            <div className="bg-white rounded-lg p-2 shadow-sm border border-slate-200">
              <Specimen 
                material={mat1} 
                strain={Math.min(activeStrain, mat1.fractureStrain)} 
                isBroken={isBrokenDisplay} 
              />
              {isComparing && mat2 && (
                <div className="mt-2 border-t border-slate-100 pt-2">
                   <div className="text-xs text-slate-500 mb-1 px-2">COMPARACIÓN ({mat2.name})</div>
                   <Specimen 
                    material={mat2} 
                    strain={Math.min(activeStrain, mat2.fractureStrain)} 
                    isBroken={activeStrain > mat2.fractureStrain} 
                  />
                </div>
              )}
            </div>

            {/* 2. Graph */}
            <TensileChart 
              data={data} 
              material1={mat1} 
              material2={mat2} 
              onHover={setHoverData}
            />

            {/* Zones Explanation */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`p-4 rounded-lg border transition-colors ${displayReadings.phase === 'Elástica' ? 'bg-blue-100 border-blue-300 ring-1 ring-blue-300' : 'bg-blue-50 border-blue-100'}`}>
                <h3 className="font-bold text-blue-900 text-sm mb-1">Zona Elástica</h3>
                <p className="text-xs text-blue-800">
                  La deformación es reversible. La tensión es proporcional a la deformación (Ley de Hooke). 
                </p>
              </div>
              <div className={`p-4 rounded-lg border transition-colors ${displayReadings.phase === 'Plástica' ? 'bg-yellow-100 border-yellow-300 ring-1 ring-yellow-300' : 'bg-yellow-50 border-yellow-100'}`}>
                <h3 className="font-bold text-yellow-900 text-sm mb-1">Zona Plástica</h3>
                <p className="text-xs text-yellow-800">
                  Deformación permanente. El material se endurece hasta alcanzar su máxima resistencia (UTS).
                </p>
              </div>
              <div className={`p-4 rounded-lg border transition-colors ${(displayReadings.phase === 'Estricción' || displayReadings.phase === 'Rotura') ? 'bg-orange-100 border-orange-300 ring-1 ring-orange-300' : 'bg-orange-50 border-orange-100'}`}>
                <h3 className="font-bold text-orange-900 text-sm mb-1">Estricción y Rotura</h3>
                <p className="text-xs text-orange-800">
                  Formación del cuello (estricción) y caída de carga hasta la fractura final.
                </p>
              </div>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};

export default App;