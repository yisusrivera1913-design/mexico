
import React, { useState } from 'react';
import { Branch } from '../../types';

interface BranchesScreenProps {
  branches: Branch[];
  setBranches: React.Dispatch<React.SetStateAction<Branch[]>>;
}

const BranchesScreen: React.FC<BranchesScreenProps> = ({ branches, setBranches }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', address: '' });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.address) return;

    const newBranch: Branch = {
      id: `b-${Date.now()}`,
      name: formData.name,
      address: formData.address
    };

    setBranches([...branches, newBranch]);
    setIsModalOpen(false);
    setFormData({ name: '', address: '' });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-black text-slate-800 uppercase tracking-tighter">Puntos de Venta y Almacenes</h2>
          <p className="text-xs text-gray-400 font-medium">Gestione las ubicaciones físicas de su negocio.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-orange-500/20"
        >
          + Nueva Sucursal
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {branches.map((branch) => (
          <div key={branch.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 text-6xl group-hover:opacity-10 transition-opacity">🏢</div>
            <div className="relative z-10">
              <span className="bg-slate-100 text-slate-500 px-2 py-1 rounded text-[10px] font-black uppercase tracking-widest mb-3 inline-block">ID: {branch.id}</span>
              <h3 className="text-xl font-black text-slate-800 mb-1">{branch.name}</h3>
              <p className="text-sm text-gray-500 mb-6 flex items-start gap-2">
                <span className="mt-1">📍</span> {branch.address}
              </p>
              <div className="flex gap-2">
                <button className="flex-1 py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-xl text-xs font-bold transition-colors">Editar</button>
                <button className="px-4 py-2 text-red-400 hover:text-red-600 transition-colors">🗑️</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in duration-200">
            <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
              <h3 className="text-xl font-black uppercase tracking-tighter">Alta de Sucursal</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white text-2xl">&times;</button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Nombre de la Sucursal</label>
                <input 
                  type="text" required placeholder="Ej. Sucursal Poniente"
                  className="w-full p-4 bg-gray-50 border-2 border-transparent focus:border-orange-500 rounded-xl outline-none font-bold text-slate-800"
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Dirección Completa</label>
                <textarea 
                  required placeholder="Calle, Número, Colonia, CP..."
                  className="w-full p-4 bg-gray-50 border-2 border-transparent focus:border-orange-500 rounded-xl outline-none font-medium text-slate-600 h-24 resize-none"
                  value={formData.address}
                  onChange={e => setFormData({...formData, address: e.target.value})}
                />
              </div>
              <div className="flex gap-4 mt-6">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-4 text-gray-500 font-bold">Cancelar</button>
                <button type="submit" className="flex-1 py-4 bg-orange-500 text-white font-black rounded-xl shadow-lg">Registrar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BranchesScreen;
