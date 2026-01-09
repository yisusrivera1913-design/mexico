
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Product, InventoryAudit, AuditItem, User, AuditReason } from '../../types';
import { UNITS } from '../../constants';

interface InventoryScreenProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  selectedBranchId: string;
  currentUser: User;
}

const AUDIT_REASONS: { value: AuditReason, label: string, icon: string, color: string }[] = [
  { value: 'CONTEO_CORRECTO', label: 'Sin Novedad', icon: '✅', color: 'bg-green-100 text-green-700' },
  { value: 'MERMA', label: 'Merma / Pesaje', icon: '⚖️', color: 'bg-blue-100 text-blue-700' },
  { value: 'DAÑO', label: 'Material Dañado', icon: '💥', color: 'bg-orange-100 text-orange-700' },
  { value: 'ERROR_VENTA', label: 'Venta no Registrada', icon: '💸', color: 'bg-purple-100 text-purple-700' },
  { value: 'ROBO', label: 'Faltante / Robo', icon: '🕵️', color: 'bg-red-100 text-red-700' },
  { value: 'DERECHO_CORTE', label: 'Merma por Corte', icon: '✂️', color: 'bg-indigo-100 text-indigo-700' },
  { value: 'OTRO', label: 'Otro Motivo', icon: '❓', color: 'bg-slate-100 text-slate-700' },
];

const InventoryScreen: React.FC<InventoryScreenProps> = ({ products, setProducts, selectedBranchId, currentUser }) => {
  const [activeTab, setActiveTab] = useState<'stock' | 'audit' | 'history'>('stock');
  const [currentAudit, setCurrentAudit] = useState<InventoryAudit | null>(null);
  const [auditHistory, setAuditHistory] = useState<InventoryAudit[]>([]);
  const [selectedAuditHistory, setSelectedAuditHistory] = useState<InventoryAudit | null>(null);
  
  // UI States
  const [auditSearch, setAuditSearch] = useState('');
  const [auditStatus, setAuditStatus] = useState<'all' | 'pending' | 'counted'>('all');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);

  // --- LÓGICA DE ESCÁNER ---
  useEffect(() => {
    let stream: MediaStream | null = null;
    let interval: number;

    const startCamera = async () => {
      if (isScannerOpen && videoRef.current) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          videoRef.current.srcObject = stream;
          
          // @ts-ignore
          if ('BarcodeDetector' in window) {
            // @ts-ignore
            const detector = new window.BarcodeDetector({ formats: ['code_128', 'ean_13', 'qr_code'] });
            interval = window.setInterval(async () => {
              if (videoRef.current && videoRef.current.readyState === 2) {
                try {
                  const barcodes = await detector.detect(videoRef.current);
                  if (barcodes.length > 0) handleProductMatch(barcodes[0].rawValue);
                } catch (e) {}
              }
            }, 500);
          }
        } catch (err) { console.error("Error cámara:", err); }
      }
    };

    startCamera();
    return () => {
      if (stream) stream.getTracks().forEach(track => track.stop());
      if (interval) clearInterval(interval);
    };
  }, [isScannerOpen]);

  const handleProductMatch = (code: string) => {
    const product = products.find(p => p.sku.toLowerCase() === code.toLowerCase());
    if (product) {
      setAuditSearch('');
      setAuditStatus('all');
      setHighlightedId(product.id);
      setIsScannerOpen(false);
      if (navigator.vibrate) navigator.vibrate(100);

      setTimeout(() => {
        const el = document.getElementById(`audit-item-${product.id}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
      setTimeout(() => setHighlightedId(null), 3000);
    }
  };

  const simulateScan = () => {
    const randomProduct = products[Math.floor(Math.random() * products.length)];
    handleProductMatch(randomProduct.sku);
  };

  // --- LÓGICA DE AUDITORÍA ---
  const auditProgress = useMemo(() => {
    if (!currentAudit) return 0;
    const counted = currentAudit.items.filter(i => (i.physicalQty !== 0 || i.reason || i.physicalQty === i.snapshotQty)).length;
    // Simplificamos: un item se considera "contado" si tiene valor físico asignado o un motivo.
    return Math.round((counted / currentAudit.items.length) * 100);
  }, [currentAudit]);

  const startAudit = () => {
    const auditItems: AuditItem[] = products.map(p => ({
      productId: p.id,
      snapshotQty: p.stocks.find(s => s.branchId === selectedBranchId)?.qty || 0,
      physicalQty: p.stocks.find(s => s.branchId === selectedBranchId)?.qty || 0 // Iniciamos con el stock actual para agilizar
    }));

    setCurrentAudit({
      id: `AUD-${Date.now().toString().slice(-6)}`,
      branchId: selectedBranchId,
      startTime: new Date(),
      status: 'EN_PROCESO',
      items: auditItems,
      userId: currentUser.id
    });
    setActiveTab('audit');
  };

  const updateAuditItem = (productId: string, updates: Partial<AuditItem>) => {
    if (!currentAudit) return;
    setCurrentAudit({
      ...currentAudit,
      items: currentAudit.items.map(item => 
        item.productId === productId ? { ...item, ...updates } : item
      )
    });
  };

  const adjustQty = (productId: string, delta: number) => {
    if (!currentAudit) return;
    const item = currentAudit.items.find(i => i.productId === productId);
    if (item) {
      const newQty = Math.max(0, (item.physicalQty || 0) + delta);
      updateAuditItem(productId, { physicalQty: newQty });
    }
  };

  const finalizeAudit = () => {
    if (!currentAudit) return;
    
    const unexplainedDiffs = currentAudit.items.filter(item => 
      item.physicalQty !== item.snapshotQty && !item.reason
    );

    if (unexplainedDiffs.length > 0) {
      const p = products.find(prod => prod.id === unexplainedDiffs[0].productId);
      alert(`⚠️ El material "${p?.name}" tiene diferencia de stock. Debe seleccionar un motivo (Merma, Daño, etc.) antes de cerrar.`);
      return;
    }

    if (!window.confirm("¿Confirmar cierre de auditoría? Se ajustarán los niveles de stock oficiales de esta sucursal.")) return;
    
    const finalizedAudit: InventoryAudit = {
      ...currentAudit,
      status: 'FINALIZADO'
    };

    // 1. ACTUALIZACIÓN REAL DEL STOCK GLOBAL
    setProducts(prevProducts => prevProducts.map(product => {
      const auditItem = currentAudit.items.find(ai => ai.productId === product.id);
      if (auditItem) {
        return {
          ...product,
          stocks: product.stocks.map(s => 
            s.branchId === selectedBranchId ? { ...s, qty: auditItem.physicalQty } : s
          )
        };
      }
      return product;
    }));

    // 2. GUARDAR EN HISTORIAL
    setAuditHistory([finalizedAudit, ...auditHistory]);
    
    // 3. LIMPIEZA
    setCurrentAudit(null);
    setActiveTab('history');
    alert("✅ Auditoría cerrada. El stock ha sido ajustado correctamente.");
  };

  const visibleAuditItems = useMemo(() => {
    if (!currentAudit) return [];
    return currentAudit.items.filter(item => {
      const product = products.find(p => p.id === item.productId)!;
      const matchesSearch = product.name.toLowerCase().includes(auditSearch.toLowerCase()) || 
                            product.sku.toLowerCase().includes(auditSearch.toLowerCase());
      
      const diff = item.physicalQty - item.snapshotQty;
      const isCounted = item.physicalQty !== item.snapshotQty || !!item.reason;
      
      const matchesStatus = auditStatus === 'all' ? true :
                            auditStatus === 'pending' ? !isCounted :
                            isCounted;
      return matchesSearch && matchesStatus;
    });
  }, [currentAudit, auditSearch, auditStatus, products]);

  // --- REPORTE DE DETALLE ---
  const AuditDetailView = ({ audit }: { audit: InventoryAudit }) => {
    const adjustments = audit.items.filter(i => i.physicalQty !== i.snapshotQty);
    const totalImpact = adjustments.reduce((acc, item) => {
      const product = products.find(p => p.id === item.productId)!;
      const diff = item.physicalQty - item.snapshotQty;
      return acc + (diff * product.costPerBaseUnit);
    }, 0);

    return (
      <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in zoom-in duration-300">
        <div className="bg-white w-full max-w-4xl h-[85vh] rounded-3xl overflow-hidden flex flex-col shadow-2xl">
          <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
            <div>
              <h3 className="text-xl font-black uppercase tracking-tighter">Reporte de Ajuste {audit.id}</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Sucursal: {audit.branchId}</p>
            </div>
            <button onClick={() => setSelectedAuditHistory(null)} className="bg-white/10 w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/20 transition-all text-xl">&times;</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-6 bg-slate-50 border-b">
             <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Impacto Financiero</p>
                <p className={`text-2xl font-black ${totalImpact >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                   {totalImpact >= 0 ? '+' : '-'}${Math.abs(totalImpact).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </p>
             </div>
             <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Materiales Corregidos</p>
                <p className="text-2xl font-black text-slate-800">{adjustments.length} <span className="text-xs">Items</span></p>
             </div>
             <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Fecha de Auditoría</p>
                <p className="text-lg font-bold text-slate-700 uppercase">{audit.startTime.toLocaleDateString()}</p>
             </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-white">
             {adjustments.length === 0 ? (
               <div className="py-20 text-center text-slate-300 italic font-bold">No se detectaron discrepancias en este conteo.</div>
             ) : (
               adjustments.map(item => {
                 const product = products.find(p => p.id === item.productId)!;
                 const reason = AUDIT_REASONS.find(r => r.value === item.reason);
                 const diff = item.physicalQty - item.snapshotQty;
                 const unit = UNITS.find(u => u.id === product.baseUnitId)?.symbol;

                 return (
                   <div key={item.productId} className="flex flex-col md:flex-row gap-4 p-5 rounded-2xl border border-slate-100 bg-slate-50">
                      <div className="flex-1">
                         <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-mono text-slate-400">{product.sku}</span>
                            <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${reason?.color}`}>{reason?.label}</span>
                         </div>
                         <h4 className="font-bold text-slate-800">{product.name}</h4>
                         {item.notes && <p className="text-[10px] text-slate-500 italic mt-2">" {item.notes} "</p>}
                      </div>
                      <div className="text-right border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-6 shrink-0 flex flex-row md:flex-col justify-between items-center md:items-end">
                         <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase">Diferencia</p>
                            <p className={`font-black text-lg ${diff > 0 ? 'text-green-600' : 'text-red-600'}`}>
                               {diff > 0 ? '+' : ''}{diff} {unit}
                            </p>
                         </div>
                         <div className="text-right md:mt-1">
                            <p className="text-[9px] font-black text-slate-400 uppercase">Valuación Costo</p>
                            <p className="font-bold text-slate-900">${(diff * product.costPerBaseUnit).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</p>
                         </div>
                      </div>
                   </div>
                 );
               })
             )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 md:space-y-6 pb-20 animate-in fade-in duration-300">
      {/* TABS NAVEGACIÓN */}
      <div className="flex w-full bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm sticky top-0 z-30">
        <button onClick={() => setActiveTab('stock')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'stock' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}>Existencias Actuales</button>
        <button onClick={() => setActiveTab('audit')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'audit' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400'}`}>Auditoría / Conteo {currentAudit && '🔴'}</button>
        <button onClick={() => setActiveTab('history')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'history' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400'}`}>Historial Ajustes</button>
      </div>

      {activeTab === 'stock' && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map(p => (
            <div key={p.id} className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex justify-between items-center group">
              <div>
                <p className="text-[10px] font-black text-orange-600 uppercase mb-1">{p.category}</p>
                <h3 className="font-bold text-slate-800 leading-tight group-hover:text-orange-500 transition-colors">{p.name}</h3>
                <p className="text-[10px] font-mono text-slate-400 uppercase tracking-widest mt-1">{p.sku}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-black text-slate-900">{(p.stocks.find(s => s.branchId === selectedBranchId)?.qty || 0).toLocaleString()}</p>
                <p className="text-[10px] font-black text-slate-400 uppercase">{UNITS.find(u => u.id === p.baseUnitId)?.symbol}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {activeTab === 'audit' && (
        <section className="space-y-4">
          {!currentAudit ? (
            <div className="bg-white p-16 rounded-3xl border-2 border-dashed border-slate-200 text-center space-y-6">
              <span className="text-6xl block animate-bounce">📋</span>
              <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">Nueva Auditoría</h2>
              <p className="text-slate-400 max-w-sm mx-auto font-medium">Verifique físicamente el inventario. Al finalizar, el stock global se ajustará automáticamente.</p>
              <button onClick={startAudit} className="bg-slate-900 text-white px-10 py-5 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl active:scale-95">Empezar Auditoría</button>
            </div>
          ) : (
            <div className="space-y-4">
               {/* BARRA DE PROGRESO */}
               <div className="bg-slate-900 text-white p-5 rounded-3xl shadow-2xl sticky top-16 z-20">
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-sm font-black uppercase">Progreso: {auditProgress}%</h2>
                    <button onClick={finalizeAudit} className="bg-green-500 text-white px-6 py-2.5 rounded-xl font-black text-[10px] uppercase shadow-lg shadow-green-500/20 active:scale-95">Finalizar y Ajustar Stock</button>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-orange-500 transition-all duration-500" style={{ width: `${auditProgress}%` }}></div>
                  </div>
               </div>

               {/* BÚSQUEDA Y SCANNER */}
               <div className="flex gap-2">
                  <input 
                    type="text" 
                    placeholder="Escriba material o SKU..."
                    className="flex-1 p-4 bg-white rounded-2xl border border-slate-200 font-bold outline-none focus:border-orange-500 shadow-sm"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                  />
                  <button onClick={() => setIsScannerOpen(true)} className="bg-slate-900 text-white w-16 rounded-2xl flex items-center justify-center text-xl shadow-lg">📷</button>
               </div>

               {/* FILTROS DE ESTADO */}
               <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                  {['all', 'pending', 'counted'].map(f => (
                    <button key={f} onClick={() => setAuditStatus(f as any)} className={`px-6 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${auditStatus === f ? 'bg-orange-500 border-orange-500 text-white shadow-md' : 'bg-white text-slate-400 border-slate-100 hover:border-slate-300'}`}>
                      {f === 'all' ? 'Ver Todos' : f === 'pending' ? 'Pendientes' : 'Ajustados'}
                    </button>
                  ))}
               </div>

               {/* LISTA DE ITEMS */}
               <div className="space-y-4">
                 {visibleAuditItems.map(item => {
                   const product = products.find(p => p.id === item.productId)!;
                   const unit = UNITS.find(u => u.id === product.baseUnitId)?.symbol;
                   const diff = item.physicalQty - item.snapshotQty;
                   const isHighlighted = highlightedId === item.productId;
                   const hasDiff = diff !== 0;

                   return (
                     <div 
                        id={`audit-item-${item.productId}`}
                        key={item.productId} 
                        className={`bg-white p-5 rounded-3xl border-2 transition-all duration-500 ${isHighlighted ? 'border-orange-500 ring-4 ring-orange-100 scale-[1.02]' : hasDiff && !item.reason ? 'border-red-300 bg-red-50/10' : hasDiff && item.reason ? 'border-green-500' : 'border-slate-100'}`}
                     >
                        <div className="flex justify-between items-start mb-4">
                           <div className="flex-1">
                              <p className="text-[10px] font-black text-slate-400 uppercase">{product.sku}</p>
                              <h3 className="font-bold text-slate-800 text-sm leading-tight pr-4">{product.name}</h3>
                           </div>
                           <div className="text-right shrink-0">
                              <p className="text-[9px] font-black text-slate-400 uppercase">Stock Sistema</p>
                              <p className="font-black text-slate-500 text-lg">{item.snapshotQty.toLocaleString()} <span className="text-xs">{unit}</span></p>
                           </div>
                        </div>

                        {/* CONTROLES DE CANTIDAD */}
                        <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-2xl mb-4">
                           <button onClick={() => adjustQty(item.productId, -1)} className="w-14 h-14 bg-white rounded-xl shadow-sm border border-slate-200 text-3xl font-black text-red-500 active:scale-90 flex items-center justify-center">-</button>
                           <div className="flex-1 text-center">
                              <input 
                                type="number"
                                className="w-full bg-transparent text-center text-4xl font-black text-slate-900 outline-none"
                                value={item.physicalQty}
                                onChange={(e) => updateAuditItem(item.productId, { physicalQty: Number(e.target.value) })}
                              />
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">Conteo Físico Real ({unit})</p>
                           </div>
                           <button onClick={() => adjustQty(item.productId, 1)} className="w-14 h-14 bg-white rounded-xl shadow-sm border border-slate-200 text-3xl font-black text-green-600 active:scale-90 flex items-center justify-center">+</button>
                        </div>

                        {/* MOTIVOS OBLIGATORIOS SI HAY DIFERENCIA */}
                        {hasDiff && (
                          <div className="space-y-4 pt-4 border-t border-slate-100 animate-in slide-in-from-top-2">
                             <div className="flex items-center justify-between">
                                <span className={`text-[10px] font-black uppercase px-3 py-1 rounded-full ${diff > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                   Diferencia: {diff > 0 ? '+' : ''}{diff.toLocaleString()} {unit}
                                </span>
                                <span className="text-[9px] font-bold text-red-600 uppercase animate-pulse">Motivo Obligatorio *</span>
                             </div>
                             <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                                {AUDIT_REASONS.map(r => (
                                  <button key={r.value} onClick={() => updateAuditItem(item.productId, { reason: r.value })} className={`flex flex-col items-center justify-center p-2 rounded-xl border-2 transition-all ${item.reason === r.value ? 'bg-slate-900 border-slate-900 text-white shadow-md' : 'bg-white border-slate-100 text-slate-400'}`}>
                                     <span className="text-lg">{r.icon}</span>
                                     <span className="text-[7px] font-black uppercase text-center mt-1 leading-none">{r.label}</span>
                                  </button>
                                ))}
                             </div>
                             <textarea 
                                placeholder="Notas adicionales del hallazgo..."
                                className="w-full p-4 bg-slate-100 rounded-2xl border-none outline-none text-xs font-bold text-slate-600 h-20 resize-none shadow-inner"
                                value={item.notes || ''}
                                onChange={(e) => updateAuditItem(item.productId, { notes: e.target.value })}
                             />
                          </div>
                        )}
                     </div>
                   );
                 })}
               </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'history' && (
        <section className="space-y-4 animate-in fade-in">
           {auditHistory.length === 0 ? (
             <div className="bg-white p-20 rounded-3xl border-2 border-dashed border-slate-100 text-center text-slate-400 italic">No hay auditorías registradas todavía.</div>
           ) : (
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               {auditHistory.map(audit => (
                 <div key={audit.id} onClick={() => setSelectedAuditHistory(audit)} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:border-orange-500 hover:shadow-xl transition-all cursor-pointer group">
                   <div className="flex justify-between items-start mb-4">
                      <div>
                         <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest mb-1">Corte de Inventario</p>
                         <h3 className="text-xl font-black text-slate-800 uppercase tracking-tighter">ID: {audit.id}</h3>
                      </div>
                      <span className="text-xs font-bold text-slate-400">{audit.startTime.toLocaleDateString()}</span>
                   </div>
                   <div className="grid grid-cols-2 gap-3">
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center">
                         <p className="text-[9px] font-black text-slate-400 uppercase">Diferencias</p>
                         <p className="font-black text-red-500 text-lg">{audit.items.filter(i => i.physicalQty !== i.snapshotQty).length}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center">
                         <p className="text-[9px] font-black text-slate-400 uppercase">Estatus</p>
                         <p className="font-black text-green-600 text-[10px] uppercase">Ajustado</p>
                      </div>
                   </div>
                   <div className="mt-4 text-center">
                      <span className="text-[10px] font-black text-orange-500 uppercase opacity-0 group-hover:opacity-100 transition-opacity">Ver Análisis Financiero ➡️</span>
                   </div>
                 </div>
               ))}
             </div>
           )}
        </section>
      )}

      {/* MODAL SCANNER */}
      {isScannerOpen && (
        <div className="fixed inset-0 bg-black z-[100] flex flex-col items-center justify-center p-6 animate-in fade-in">
           <div className="relative w-full max-w-sm aspect-[3/4] bg-slate-800 rounded-3xl overflow-hidden border-4 border-orange-500 shadow-2xl">
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                 <div className="w-64 h-32 border-2 border-orange-500 rounded-2xl shadow-[0_0_50px_rgba(249,115,22,0.4)] flex flex-col items-center justify-center">
                    <div className="w-full h-0.5 bg-orange-500 animate-pulse shadow-[0_0_15px_rgba(249,115,22,1)]"></div>
                 </div>
                 <p className="text-white text-[10px] font-black uppercase tracking-widest mt-8 bg-black/60 px-6 py-2 rounded-full backdrop-blur-sm">Escaneando SKU...</p>
              </div>
           </div>
           <div className="mt-8 flex flex-col gap-4 w-full max-w-sm">
              <button onClick={simulateScan} className="w-full py-5 bg-orange-500 text-white font-black rounded-2xl uppercase tracking-widest text-xs shadow-xl active:scale-95">Simular Detección SKU</button>
              <button onClick={() => setIsScannerOpen(false)} className="w-full py-4 text-white font-black rounded-2xl uppercase tracking-widest text-[10px] bg-white/10">Cancelar</button>
           </div>
        </div>
      )}

      {selectedAuditHistory && <AuditDetailView audit={selectedAuditHistory} />}
    </div>
  );
};

export default InventoryScreen;
