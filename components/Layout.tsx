
import React, { useState } from 'react';
import { User, Role, Branch } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: User;
  onLogout: () => void;
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  branches: Branch[];
}

interface NavItem {
  id: string;
  label: string;
  icon: string;
  roles: Role[];
}

interface NavGroup {
  id: string;
  label: string;
  icon: string;
  items: NavItem[];
}

const Layout: React.FC<LayoutProps> = ({ 
  children, activeTab, setActiveTab, currentUser, onLogout, 
  selectedBranchId, setSelectedBranchId, branches
}) => {
  const [expandedGroups, setExpandedGroups] = useState<string[]>(['materiales', 'concretera', 'diesel-group']);

  const navigation: NavGroup[] = [
    {
      id: 'materiales',
      label: 'Materiales',
      icon: '🏗️',
      items: [
        { id: 'pos', label: 'Puntos de Venta', icon: '🛒', roles: [Role.ADMIN, Role.CAJERO, Role.ALMACEN] },
        { id: 'inventory', label: 'Inventario', icon: '📦', roles: [Role.ADMIN, Role.ALMACEN] },
        { id: 'customers', label: 'Clientes', icon: '👥', roles: [Role.ADMIN, Role.ALMACEN, Role.CAJERO] },
        { id: 'products', label: 'Productos', icon: '🏷️', roles: [Role.ADMIN, Role.ALMACEN] },
        { id: 'branches', label: 'Sucursales', icon: '🏢', roles: [Role.ADMIN] },
        { id: 'users', label: 'Personal', icon: '🛡️', roles: [Role.ADMIN] },
        { id: 'reports', label: 'Reportes', icon: '📊', roles: [Role.ADMIN] },
      ]
    },
    {
      id: 'concretera',
      label: 'Concretera',
      icon: '🚛',
      items: [
        { id: 'concrete-ops', label: 'Panel de Producción', icon: '🏭', roles: [Role.ADMIN, Role.ALMACEN] },
        { id: 'concrete-fleet', label: 'Control de Ollas', icon: '🚚', roles: [Role.ADMIN, Role.ALMACEN] },
        { id: 'concrete-formulas', label: 'Mezclas y Fórmulas', icon: '🧪', roles: [Role.ADMIN, Role.ALMACEN] },
        { id: 'concrete-schedule', label: 'Agenda de Colados', icon: '📅', roles: [Role.ADMIN, Role.CAJERO] },
      ]
    },
    {
      id: 'diesel-group',
      label: 'Control de Diésel',
      icon: '⛽',
      items: [
        { id: 'diesel', label: 'Gestión de Combustible', icon: '🔥', roles: [Role.ADMIN, Role.ALMACEN] },
      ]
    }
  ];

  const toggleGroup = (id: string) => {
    setExpandedGroups(prev => 
      prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]
    );
  };

  const currentItem = navigation.flatMap(g => g.items).find(i => i.id === activeTab);
  const currentGroup = navigation.find(g => g.items.some(i => i.id === activeTab));
  const isBranchLocked = !!currentUser.branchId && currentUser.role !== Role.ADMIN;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="w-full md:w-72 bg-slate-900 text-white flex flex-col shadow-2xl z-30 overflow-hidden">
        <div className="p-8 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="bg-orange-600 w-10 h-10 rounded-xl flex items-center justify-center shadow-lg shadow-orange-600/20">
              <span className="text-2xl">⚒️</span>
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-black leading-none tracking-tighter">FerrePOS</span>
              <span className="text-[9px] text-orange-500 font-bold uppercase tracking-widest mt-1 italic">Enterprise Edition</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 mt-4 overflow-y-auto no-scrollbar p-3 space-y-4">
          {navigation.map((group) => (
            <div key={group.id} className="space-y-1">
              <button
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between px-4 py-3 text-slate-400 hover:text-white transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl group-hover:scale-110 transition-transform">{group.icon}</span>
                  <span className="text-xs font-black uppercase tracking-widest">{group.label}</span>
                </div>
                <span className={`text-[10px] transition-transform duration-300 ${expandedGroups.includes(group.id) ? 'rotate-180' : ''}`}>
                  ▼
                </span>
              </button>

              {expandedGroups.includes(group.id) && (
                <div className="space-y-1 ml-2 border-l border-slate-800 pl-2 animate-in slide-in-from-top-2 duration-200">
                  {group.items.filter(item => item.roles.includes(currentUser.role)).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all ${
                        activeTab === item.id 
                          ? 'bg-orange-600 text-white font-bold shadow-lg shadow-orange-600/20' 
                          : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="text-lg">{item.icon}</span>
                      <span className="tracking-tight">{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="p-6 bg-slate-950 border-t border-slate-800">
          <div className="flex items-center gap-4 mb-6 p-3 bg-slate-900/50 rounded-2xl border border-slate-800">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center font-black text-white">
              {currentUser.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black text-white truncate uppercase tracking-tighter">{currentUser.name}</p>
              <p className="text-[9px] text-orange-400 font-black uppercase tracking-widest truncate">
                {currentUser.role}
              </p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="w-full py-4 bg-slate-800 hover:bg-red-500/10 hover:text-red-500 transition-all rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-500 border border-transparent hover:border-red-500/20"
          >
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto h-screen bg-slate-50">
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-md px-8 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-4">
             <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-xl shadow-lg">
                {currentItem?.icon || '🏢'}
             </div>
             <div>
               <h1 className="text-xl font-black text-slate-900 uppercase tracking-tighter leading-none">
                {currentItem?.label || 'Escritorio'}
               </h1>
               <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                 {currentGroup?.label || 'General'}
               </p>
             </div>
          </div>

          <div className={`bg-white border border-slate-200 rounded-2xl px-5 py-2.5 flex items-center gap-3 shadow-sm ${isBranchLocked ? 'opacity-70' : ''}`}>
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Ubicación Activa</span>
              <select 
                disabled={isBranchLocked}
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="bg-transparent font-black text-slate-800 outline-none text-xs uppercase tracking-tight"
              >
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            {isBranchLocked ? <span className="text-slate-400">🔒</span> : <span className="text-orange-500 animate-pulse">●</span>}
          </div>
        </header>

        <div className="p-8 max-w-[1600px] mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
