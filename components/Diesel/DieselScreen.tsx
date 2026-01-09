
import React, { useState, useMemo, useEffect } from 'react';
import { DieselTank, Vehicle, Driver, DieselLog, User } from '../../types';

interface DieselScreenProps {
  tanks: DieselTank[];
  setTanks: React.Dispatch<React.SetStateAction<DieselTank[]>>;
  vehicles: Vehicle[];
  setVehicles: React.Dispatch<React.SetStateAction<Vehicle[]>>;
  drivers: Driver[];
  setDrivers: React.Dispatch<React.SetStateAction<Driver[]>>;
  logs: DieselLog[];
  setLogs: React.Dispatch<React.SetStateAction<DieselLog[]>>;
  currentUser: User;
  selectedBranchId: string;
}

const DieselScreen: React.FC<DieselScreenProps> = ({
  tanks, setTanks, vehicles, setVehicles, drivers, setDrivers, logs, setLogs, currentUser, selectedBranchId
}) => {
  const [activeView, setActiveView] = useState<'status' | 'logs' | 'assets'>('status');
  const [isCargaModalOpen, setIsCargaModalOpen] = useState(false);
  const [isRecepcionModalOpen, setIsRecepcionModalOpen] = useState(false);
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);

  // Filtrar tanques de la sucursal actual
  const branchTanks = useMemo(() => tanks.filter(t => t.branchId === selectedBranchId), [tanks, selectedBranchId]);

  // Estados de formularios
  const [cargaData, setCargaData] = useState({
    tankId: '',
    vehicleId: '',
    driverId: '',
    amount: 0,
    odometer: 0,
    notes: ''
  });

  const [recepcionData, setRecepcionData] = useState({
    tankId: '',
    amount: 0,
    costPerLiter: 22.50,
    supplier: '',
    invoiceNumber: '',
    notes: ''
  });

  const [vehicleData, setVehicleData] = useState({ plate: '', description: '' });
  const [driverData, setDriverData] = useState({ name: '', license: '' });

  // Sincronizar selección de tanque
  useEffect(() => {
    if (branchTanks.length > 0) {
      setCargaData(prev => ({ ...prev, tankId: branchTanks[0].id }));
      setRecepcionData(prev => ({ ...prev, tankId: branchTanks[0].id }));
    }
  }, [selectedBranchId, branchTanks]);

  // Inteligencia de Datos (Analítica Avanzada)
  const analytics = useMemo(() => {
    const receptions = logs.filter(l => l.type === 'RECEPCION');
    const totalSpent = receptions.reduce((acc, l) => acc + (l.totalCost || 0), 0);
    const totalLitersBought = receptions.reduce((acc, l) => acc + l.amount, 0);
    const avgCost = totalLitersBought > 0 ? totalSpent / totalLitersBought : 22.50;
    
    const loads = logs.filter(l => l.type === 'CARGA');
    const totalLitersDispatched = loads.reduce((acc, l) => acc + l.amount, 0);

    // Consumo promedio diario (últimos 7 días)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentLoads = loads.filter(l => new Date(l.createdAt) >= sevenDaysAgo);
    const avgDailyConsum = recentLoads.reduce((acc, l) => acc + l.amount, 0) / 7;

    // Cálculo de Autonomía (Tanque de la sucursal actual)
    const currentBranchStock = branchTanks.reduce((acc, t) => acc + t.currentQty, 0);
    const daysOfAutonomy = avgDailyConsum > 0 ? Math.floor(currentBranchStock / avgDailyConsum) : Infinity;

    // Ranking de Consumo por Vehículo
    const vehicleConsumption = vehicles.map(v => {
      const total = loads.filter(l => l.vehicleId === v.id).reduce((acc, l) => acc + l.amount, 0);
      return { ...v, total };
    }).sort((a, b) => b.total - a.total).slice(0, 5);

    return { totalSpent, avgCost, totalLitersBought, totalLitersDispatched, daysOfAutonomy, vehicleConsumption, avgDailyConsum };
  }, [logs, branchTanks, vehicles]);

  const handleCarga = (e: React.FormEvent) => {
    e.preventDefault();
    if (cargaData.amount <= 0 || !cargaData.vehicleId || !cargaData.driverId) {
      alert("⚠️ Complete todos los campos requeridos.");
      return;
    }

    const tank = tanks.find(t => t.id === cargaData.tankId);
    if (!tank || tank.currentQty < cargaData.amount) {
      alert("❌ Stock insuficiente en el tanque.");
      return;
    }

    const newLog: DieselLog = {
      id: `dsl-${Date.now()}`,
      type: 'CARGA',
      tankId: cargaData.tankId,
      amount: cargaData.amount,
      vehicleId: cargaData.vehicleId,
      driverId: cargaData.driverId,
      odometerReading: cargaData.odometer,
      userId: currentUser.id,
      createdAt: new Date(),
      notes: cargaData.notes
    };

    setLogs(prev => [newLog, ...prev]);
    setTanks(prev => prev.map(t => t.id === cargaData.tankId ? { ...t, currentQty: t.currentQty - cargaData.amount } : t));
    setIsCargaModalOpen(false);
    setCargaData(prev => ({ ...prev, amount: 0, odometer: 0, notes: '' }));
    alert("✅ Carga registrada con éxito.");
  };

  const handleRecepcion = (e: React.FormEvent) => {
    e.preventDefault();
    const totalCost = recepcionData.amount * recepcionData.costPerLiter;
    
    const newLog: DieselLog = {
      id: `dsl-r-${Date.now()}`,
      type: 'RECEPCION',
      tankId: recepcionData.tankId,
      amount: recepcionData.amount,
      costPerLiter: recepcionData.costPerLiter,
      totalCost: totalCost,
      supplier: recepcionData.supplier,
      invoiceNumber: recepcionData.invoiceNumber,
      userId: currentUser.id,
      createdAt: new Date(),
      notes: recepcionData.notes
    };

    setLogs(prev => [newLog, ...prev]);
    setTanks(prev => prev.map(t => t.id === recepcionData.tankId ? { ...t, currentQty: Math.min(t.maxCapacity, t.currentQty + recepcionData.amount) } : t));
    setIsRecepcionModalOpen(false);
    setRecepcionData(prev => ({ ...prev, amount: 0, supplier: '', invoiceNumber: '', notes: '' }));
    alert("✅ Pipa recibida correctamente.");
  };

  return (
    <div className="space-y-6">
      {/* Dashboard de Inteligencia Logística */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Días de Autonomía</p>
          <div className="flex items-baseline gap-2">
            <p className={`text-3xl font-black ${analytics.daysOfAutonomy < 3 ? 'text-red-600' : 'text-slate-900'}`}>
              {analytics.daysOfAutonomy === Infinity ? '∞' : analytics.daysOfAutonomy}
            </p>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Días est.</span>
          </div>
          <p className="text-[9px] text-slate-400 mt-1 italic">Basado en consumo de 7 días</p>
        </div>
        
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Inversión Logística</p>
          <p className="text-3xl font-black text-slate-900">${analytics.totalSpent.toLocaleString('es-MX', { maximumFractionDigits: 0 })}</p>
          <div className="flex items-center gap-1 mt-1">
             <span className="text-blue-500 text-xs">📈</span>
             <p className="text-[9px] font-bold text-blue-500 uppercase">Avg: ${analytics.avgCost.toFixed(2)}/L</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Consumo Diario Prom.</p>
          <p className="text-3xl font-black text-slate-900">{analytics.avgDailyConsum.toFixed(1)} L</p>
          <div className="w-full bg-slate-100 h-1 rounded-full mt-2 overflow-hidden">
             <div className="bg-orange-400 h-full w-[45%]"></div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-center">
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Alertas Activas</p>
           {analytics.daysOfAutonomy < 2 ? (
             <div className="bg-red-50 text-red-600 px-3 py-1 rounded-xl text-[10px] font-black animate-pulse">
               ⚠️ PEDIR PIPA URGENTE
             </div>
           ) : (
             <div className="bg-green-50 text-green-600 px-3 py-1 rounded-xl text-[10px] font-black">
               ✅ NIVELES SALUDABLES
             </div>
           )}
        </div>
      </div>

      {/* Navegación y Acciones */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {['status', 'logs', 'assets'].map((view) => (
            <button 
              key={view}
              onClick={() => setActiveView(view as any)}
              className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeView === view ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
            >
              {view === 'status' ? 'Inventario' : view === 'logs' ? 'Analítica de Costos' : 'Flota y Personal'}
            </button>
          ))}
        </div>
        <div className="flex gap-2 w-full lg:w-auto">
          <button onClick={() => setIsRecepcionModalOpen(true)} className="flex-1 lg:flex-none bg-blue-600 text-white px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg">Recepción Pipa</button>
          <button disabled={branchTanks.length === 0} onClick={() => setIsCargaModalOpen(true)} className="flex-1 lg:flex-none bg-orange-500 text-white px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg">Despachar</button>
        </div>
      </div>

      {activeView === 'status' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-500">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            {branchTanks.map(tank => {
              const percent = (tank.currentQty / tank.maxCapacity) * 100;
              return (
                <div key={tank.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden">
                  <h3 className="text-xl font-black text-slate-800 uppercase tracking-tighter mb-4">{tank.name}</h3>
                  <div className="relative h-20 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 mb-4">
                    <div className={`absolute left-0 bottom-0 w-full transition-all duration-1000 ${percent < 20 ? 'bg-red-500' : 'bg-blue-500'}`} style={{ height: `${percent}%` }}></div>
                    <div className="absolute inset-0 flex items-center justify-center font-black text-slate-800 mix-blend-multiply text-xl">
                      {percent.toFixed(1)}%
                    </div>
                  </div>
                  <div className="flex justify-between items-end">
                    <p className="text-2xl font-black text-slate-900">{tank.currentQty.toLocaleString()} L</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Cap: {tank.maxCapacity.toLocaleString()}L</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 bg-slate-900 rounded-3xl p-6 text-white flex flex-col">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-orange-400 mb-6">Ranking de Consumo (Lts)</h3>
            <div className="space-y-4 flex-1">
              {analytics.vehicleConsumption.map((v, i) => (
                <div key={v.id} className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold">{v.description}</span>
                    <span className="font-black text-orange-400">{v.total.toLocaleString()} L</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-orange-500 h-full" style={{ width: `${(v.total / (analytics.vehicleConsumption[0].total || 1)) * 100}%` }}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeView === 'logs' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden animate-in fade-in">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Movimiento</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Unidad/Proveedor</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Cantidad</th>
                <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Costo Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="p-4">
                    <p className={`text-xs font-black uppercase ${log.type === 'CARGA' ? 'text-orange-500' : 'text-blue-500'}`}>{log.type}</p>
                    <p className="text-[10px] text-slate-400">{new Date(log.createdAt).toLocaleString()}</p>
                  </td>
                  <td className="p-4">
                    <p className="text-xs font-bold text-slate-800">
                      {log.type === 'CARGA' ? vehicles.find(v => v.id === log.vehicleId)?.description : log.supplier}
                    </p>
                    {log.type === 'CARGA' && <p className="text-[10px] text-slate-400 font-mono">Km: {log.odometerReading?.toLocaleString()}</p>}
                  </td>
                  <td className="p-4 text-right font-black text-slate-900">{log.amount.toLocaleString()} L</td>
                  <td className="p-4 text-right font-black text-slate-900">
                    {log.type === 'RECEPCION' ? `$${(log.totalCost || 0).toLocaleString()}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL DESPACHO CON ODÓMETRO */}
      {isCargaModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in duration-200">
            <div className="bg-orange-500 p-6 text-white flex justify-between items-center">
              <h3 className="text-xl font-black uppercase tracking-tighter">Despachar Diésel</h3>
              <button onClick={() => setIsCargaModalOpen(false)} className="text-white text-2xl">&times;</button>
            </div>
            <form onSubmit={handleCarga} className="p-8 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Unidad Destino</label>
                <select required className="w-full p-3 bg-gray-50 rounded-xl outline-none font-bold" value={cargaData.vehicleId} onChange={e => setCargaData({...cargaData, vehicleId: e.target.value})}>
                  <option value="">Seleccione...</option>
                  {vehicles.filter(v => v.active).map(v => <option key={v.id} value={v.id}>{v.description} [{v.plate}]</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Litros a Cargar</label>
                  <input type="number" required className="w-full p-3 bg-gray-50 rounded-xl font-black text-xl text-center" value={cargaData.amount || ''} onChange={e => setCargaData({...cargaData, amount: Number(e.target.value)})} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Odómetro Actual (Km)</label>
                  <input type="number" required className="w-full p-3 bg-gray-50 rounded-xl font-black text-xl text-center text-orange-600" value={cargaData.odometer || ''} onChange={e => setCargaData({...cargaData, odometer: Number(e.target.value)})} />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Operador</label>
                <select required className="w-full p-3 bg-gray-50 rounded-xl font-bold" value={cargaData.driverId} onChange={e => setCargaData({...cargaData, driverId: e.target.value})}>
                  <option value="">Seleccione...</option>
                  {drivers.filter(d => d.active).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <button type="submit" className="w-full py-4 bg-slate-900 text-white font-black rounded-xl shadow-lg uppercase tracking-widest text-xs mt-4">Registrar Despacho</button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RECEPCIÓN PIPA */}
      {isRecepcionModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in duration-200">
            <div className="bg-blue-600 p-6 text-white flex justify-between items-center shadow-lg shadow-blue-500/20">
              <div>
                <h3 className="text-xl font-black uppercase tracking-tighter">Compra de Combustible</h3>
              </div>
              <button onClick={() => setIsRecepcionModalOpen(false)} className="text-white text-2xl">&times;</button>
            </div>
            <form onSubmit={handleRecepcion} className="p-8 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Litros Recibidos</label>
                  <input type="number" required className="w-full p-3 bg-gray-50 rounded-xl font-black text-xl text-center" value={recepcionData.amount} onChange={e => setRecepcionData({...recepcionData, amount: Number(e.target.value)})} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Costo por Litro</label>
                  <input type="number" step="0.01" required className="w-full p-3 bg-gray-50 rounded-xl font-black text-xl text-center text-blue-600" value={recepcionData.costPerLiter} onChange={e => setRecepcionData({...recepcionData, costPerLiter: Number(e.target.value)})} />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Proveedor</label>
                <input type="text" required placeholder="Ej. Pemex Logística" className="w-full p-3 bg-gray-50 rounded-xl font-bold" value={recepcionData.supplier} onChange={e => setRecepcionData({...recepcionData, supplier: e.target.value})} />
              </div>
              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex justify-between items-center">
                <span className="text-[10px] font-black text-blue-400 uppercase">Total:</span>
                <span className="text-2xl font-black text-blue-600">${(recepcionData.amount * recepcionData.costPerLiter).toLocaleString('es-MX')}</span>
              </div>
              <button type="submit" className="w-full py-4 bg-blue-600 text-white font-black rounded-xl shadow-lg uppercase tracking-widest text-xs">Confirmar Recepción</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DieselScreen;
