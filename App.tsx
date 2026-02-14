
import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, Users, Clock, ClipboardList, Plus, Trash2, 
  LogIn, LogOut, TrendingUp, DollarSign, Hammer, 
  Calendar, UserCircle, Edit3, Save, X, ChevronRight, Briefcase,
  StickyNote, MessageSquare, Filter, Search
} from 'lucide-react';
import { Worker, AttendanceLog, WorkerRole, Equipment, EquipmentStatus, Note } from './types';
import { GoogleGenAI } from "@google/genai";

const DB_KEYS = {
  WORKERS: 'wf_workers',
  LOGS: 'wf_logs',
  EQUIPMENT: 'wf_equipment',
  NOTES: 'wf_notes'
};

const OVERTIME_MULTIPLIER = 1.5;

const App: React.FC = () => {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'workers' | 'attendance' | 'equipment' | 'history' | 'notes'>('dashboard');
  
  // Modals & Forms
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [manualEntryTarget, setManualEntryTarget] = useState<string | null>(null);

  // New Worker Form
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<WorkerRole>('Worker');
  const [newRate, setNewRate] = useState<string>('15');

  // Manual Entry Form
  const [manualRegular, setManualRegular] = useState<string>('8');
  const [manualOvertime, setManualOvertime] = useState<string>('0');
  const [manualDate, setManualDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Equipment Form
  const [newEquipName, setNewEquipName] = useState('');
  const [newEquipCat, setNewEquipCat] = useState('Tools');

  // Note Form
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteTargetId, setNewNoteTargetId] = useState('');
  const [newNoteTargetType, setNewNoteTargetType] = useState<'worker' | 'equipment'>('worker');

  // Persistence
  useEffect(() => {
    const savedWorkers = localStorage.getItem(DB_KEYS.WORKERS);
    const savedLogs = localStorage.getItem(DB_KEYS.LOGS);
    const savedEquip = localStorage.getItem(DB_KEYS.EQUIPMENT);
    const savedNotes = localStorage.getItem(DB_KEYS.NOTES);
    if (savedWorkers) setWorkers(JSON.parse(savedWorkers));
    if (savedLogs) setLogs(JSON.parse(savedLogs));
    if (savedEquip) setEquipment(JSON.parse(savedEquip));
    if (savedNotes) setNotes(JSON.parse(savedNotes));
  }, []);

  useEffect(() => localStorage.setItem(DB_KEYS.WORKERS, JSON.stringify(workers)), [workers]);
  useEffect(() => localStorage.setItem(DB_KEYS.LOGS, JSON.stringify(logs)), [logs]);
  useEffect(() => localStorage.setItem(DB_KEYS.EQUIPMENT, JSON.stringify(equipment)), [equipment]);
  useEffect(() => localStorage.setItem(DB_KEYS.NOTES, JSON.stringify(notes)), [notes]);

  const getWorkerStats = (workerId: string) => {
    const workerLogs = logs.filter(l => l.workerId === workerId);
    const worker = workers.find(w => w.id === workerId);
    let totalRegularHours = 0;
    let totalOTHours = 0;
    
    workerLogs.forEach(log => {
      if (log.manualHours !== undefined) {
        totalRegularHours += log.manualHours;
        totalOTHours += (log.overtimeHours || 0);
      } else if (log.checkIn) {
        const endTime = log.checkOut || Date.now();
        const hrs = (endTime - log.checkIn) / (1000 * 60 * 60);
        totalRegularHours += hrs;
      }
    });

    const rate = worker?.hourlyRate || 0;
    const salary = (totalRegularHours * rate) + (totalOTHours * rate * OVERTIME_MULTIPLIER);
    const currentLog = workerLogs.find(l => !l.checkOut && l.manualHours === undefined);

    return {
      hours: parseFloat(totalRegularHours.toFixed(2)),
      overtime: parseFloat(totalOTHours.toFixed(2)),
      salary: parseFloat(salary.toFixed(2)),
      isActive: !!currentLog,
      currentLogId: currentLog?.id || null
    };
  };

  const totals = useMemo(() => {
    let hours = 0;
    let ot = 0;
    let salary = 0;
    workers.forEach(w => {
      const stats = getWorkerStats(w.id);
      hours += stats.hours;
      ot += stats.overtime;
      salary += stats.salary;
    });
    return { 
      hours: hours.toFixed(1), 
      ot: ot.toFixed(1),
      salary: salary.toLocaleString() 
    };
  }, [workers, logs]);

  const handleManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualEntryTarget) return;
    const newLog: AttendanceLog = {
      id: crypto.randomUUID(),
      workerId: manualEntryTarget,
      checkIn: new Date(manualDate).getTime(),
      checkOut: new Date(manualDate).getTime(),
      manualHours: parseFloat(manualRegular),
      overtimeHours: parseFloat(manualOvertime),
      dateLabel: manualDate
    };
    setLogs([...logs, newLog]);
    setManualEntryTarget(null);
    setManualRegular('8');
    setManualOvertime('0');
  };

  const addWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const worker: Worker = {
      id: crypto.randomUUID(),
      name: newName,
      role: newRole,
      hourlyRate: parseFloat(newRate),
      createdAt: Date.now()
    };
    setWorkers([...workers, worker]);
    setIsAddModalOpen(false);
    setNewName('');
    setNewRole('Worker');
    setNewRate('15');
  };

  const handleCheckIn = (workerId: string) => {
    const newLog: AttendanceLog = {
      id: crypto.randomUUID(),
      workerId,
      checkIn: Date.now(),
      checkOut: null,
      dateLabel: new Date().toISOString().split('T')[0]
    };
    setLogs([...logs, newLog]);
  };

  const handleCheckOut = (logId: string) => {
    setLogs(logs.map(log => 
      log.id === logId ? { ...log, checkOut: Date.now() } : log
    ));
  };

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteContent || !newNoteTargetId) return;
    const note: Note = {
      id: crypto.randomUUID(),
      targetId: newNoteTargetId,
      targetType: newNoteTargetType,
      content: newNoteContent,
      timestamp: Date.now()
    };
    setNotes([note, ...notes]);
    setIsNoteModalOpen(false);
    setNewNoteContent('');
    setNewNoteTargetId('');
  };

  const logsByDay = useMemo(() => {
    const groups: Record<string, AttendanceLog[]> = {};
    logs.forEach(log => {
      const date = log.dateLabel;
      if (!groups[date]) groups[date] = [];
      groups[date].push(log);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [logs]);

  const sortedNotes = useMemo(() => {
    return [...notes].sort((a, b) => b.timestamp - a.timestamp);
  }, [notes]);

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-72 bg-slate-900 text-white flex flex-col shadow-2xl relative z-30">
        <div className="p-8 pb-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Briefcase size={24} className="text-white" />
            </div>
            <h1 className="text-xl font-black tracking-tight italic">
              WF <span className="text-blue-500 underline decoration-2 underline-offset-4">PRO</span>
            </h1>
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">Management Suite v2.0</p>
        </div>
        
        <nav className="flex-1 px-4 space-y-1">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { id: 'workers', icon: Users, label: 'Worker Database' },
            { id: 'attendance', icon: Clock, label: 'Pointage' },
            { id: 'equipment', icon: Hammer, label: 'Equipment' },
            { id: 'history', icon: Calendar, label: 'Logs & Archives' },
            { id: 'notes', icon: StickyNote, label: 'Observations' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl transition-all duration-300 group ${
                activeTab === item.id 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <item.icon size={20} className={activeTab === item.id ? 'scale-110' : 'group-hover:scale-110 transition-transform'} />
              <span className="font-bold text-sm">{item.label}</span>
              {activeTab === item.id && <ChevronRight size={16} className="ml-auto" />}
            </button>
          ))}
        </nav>
        
        <div className="p-8 mt-auto border-t border-slate-800">
          <div className="flex items-center gap-3">
             <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)] animate-pulse"></div>
             <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Database Local</span>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className="flex-1 overflow-y-auto bg-slate-50 p-6 md:p-12 relative">
        <div className="max-w-7xl mx-auto">
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <h2 className="text-5xl font-black tracking-tighter text-slate-900 mb-2 capitalize">
                {activeTab === 'attendance' ? 'Pointage System' : activeTab === 'notes' ? 'Observations' : activeTab}
              </h2>
              <div className="flex items-center gap-2 text-slate-500 font-medium">
                <Calendar size={16} />
                <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              </div>
            </div>
            
            <div className="flex gap-4">
              {activeTab === 'workers' && (
                <button 
                  onClick={() => setIsAddModalOpen(true)}
                  className="px-8 py-4 bg-blue-600 text-white font-black rounded-2xl shadow-xl shadow-blue-600/20 hover:bg-blue-700 active:scale-95 transition-all flex items-center gap-2"
                >
                  <Plus size={20} strokeWidth={3} /> Add Worker
                </button>
              )}
              {activeTab === 'equipment' && (
                <button 
                  onClick={() => setIsEquipmentModalOpen(true)}
                  className="px-8 py-4 bg-slate-900 text-white font-black rounded-2xl shadow-xl shadow-slate-900/20 hover:bg-black active:scale-95 transition-all flex items-center gap-2"
                >
                  <Plus size={20} strokeWidth={3} /> Register Asset
                </button>
              )}
              {activeTab === 'notes' && (
                <button 
                  onClick={() => setIsNoteModalOpen(true)}
                  className="px-8 py-4 bg-indigo-600 text-white font-black rounded-2xl shadow-xl shadow-indigo-600/20 hover:bg-indigo-700 active:scale-95 transition-all flex items-center gap-2"
                >
                  <Plus size={20} strokeWidth={3} /> New Note
                </button>
              )}
            </div>
          </header>

          {activeTab === 'dashboard' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {[
                { label: 'Active Force', value: workers.length, sub: 'Employees', icon: Users, color: 'blue' },
                { label: 'Standard Hours', value: totals.hours + 'h', sub: 'Total Logged', icon: Clock, color: 'emerald' },
                { label: 'Overtime', value: totals.ot + 'h', sub: 'Calculated 1.5x', icon: TrendingUp, color: 'orange' },
                { label: 'Payroll', value: '$' + totals.salary, sub: 'Total Liability', icon: DollarSign, color: 'indigo' },
              ].map((card, i) => (
                <div key={i} className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 group hover:shadow-xl transition-all duration-500">
                  <div className={`p-4 bg-${card.color}-50 text-${card.color}-600 w-fit rounded-2xl mb-6 group-hover:scale-110 transition-transform`}>
                    <card.icon size={28} strokeWidth={2.5} />
                  </div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{card.label}</p>
                  <p className="text-4xl font-black text-slate-900 tracking-tight">{card.value}</p>
                  <p className="text-xs text-slate-500 mt-2 font-medium">{card.sub}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'workers' && (
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 text-[10px] font-black uppercase tracking-[0.2em]">
                    <th className="px-10 py-8">Member Identity</th>
                    <th className="px-10 py-8">Role / Dept</th>
                    <th className="px-10 py-8">Hourly Rate</th>
                    <th className="px-10 py-8">Financials</th>
                    <th className="px-10 py-8 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workers.map(worker => {
                    const stats = getWorkerStats(worker.id);
                    return (
                      <tr key={worker.id} className="hover:bg-slate-50/80 transition-all group">
                        <td className="px-10 py-6">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center font-black text-slate-400 text-lg uppercase shadow-inner">{worker.name.charAt(0)}</div>
                            <span className="font-extrabold text-slate-900 text-xl tracking-tight">{worker.name}</span>
                          </div>
                        </td>
                        <td className="px-10 py-6">
                          <span className="px-4 py-2 rounded-xl text-xs font-black bg-blue-50 text-blue-600 uppercase border border-blue-100 tracking-wider italic">{worker.role}</span>
                        </td>
                        <td className="px-10 py-6 font-bold text-slate-500">${worker.hourlyRate}/hr</td>
                        <td className="px-10 py-6">
                          <div className="flex flex-col">
                            <span className="font-black text-slate-900 text-xl tracking-tighter">${stats.salary}</span>
                            <span className="text-[10px] font-black text-slate-400 uppercase">{stats.hours}h Reg / {stats.overtime}h OT</span>
                          </div>
                        </td>
                        <td className="px-10 py-6 text-right">
                          <button 
                            onClick={() => setWorkers(workers.filter(w => w.id !== worker.id))}
                            className="p-3 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                          >
                            <Trash2 size={20} strokeWidth={2.5} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'attendance' && (
            <div className="space-y-8">
              <div className="bg-blue-600 p-10 rounded-[3rem] text-white flex flex-col md:flex-row justify-between items-center gap-8 shadow-2xl shadow-blue-600/30">
                <div className="max-w-md">
                  <h3 className="text-3xl font-black mb-3 italic">Shift Pointage Control</h3>
                  <p className="text-blue-100 font-medium opacity-90 leading-relaxed">
                    Quick check-in for real-time tracking, or manual entry for historical records (e.g., "Jack worked 8H").
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                   <p className="text-[10px] font-black uppercase tracking-widest text-blue-200 ml-2">Session Date</p>
                   <input 
                      type="date" 
                      value={manualDate} 
                      onChange={e => setManualDate(e.target.value)}
                      className="bg-blue-500/50 border border-blue-400/50 rounded-2xl p-4 font-black outline-none focus:ring-2 ring-white/20 transition-all text-white"
                   />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {workers.map(worker => {
                  const stats = getWorkerStats(worker.id);
                  const isFormActive = manualEntryTarget === worker.id;

                  return (
                    <div key={worker.id} className={`bg-white p-10 rounded-[3rem] shadow-sm border ${stats.isActive ? 'border-green-400 ring-8 ring-green-50' : 'border-slate-100'} transition-all duration-500 group relative overflow-hidden`}>
                      <div className="flex justify-between items-start mb-10">
                        <div>
                          <h4 className="text-2xl font-black text-slate-900 tracking-tight leading-none mb-1">{worker.name}</h4>
                          <p className="text-xs font-black text-blue-500 uppercase italic tracking-widest">{worker.role}</p>
                        </div>
                        <div className={`p-3 rounded-2xl ${stats.isActive ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-400'}`}>
                          <Clock size={24} strokeWidth={2.5} className={stats.isActive ? 'animate-spin-slow' : ''} />
                        </div>
                      </div>

                      {!isFormActive ? (
                        <div className="space-y-4">
                          <button 
                            onClick={() => stats.isActive ? handleCheckOut(stats.currentLogId!) : handleCheckIn(worker.id)}
                            className={`w-full py-5 rounded-2xl font-black flex items-center justify-center gap-3 transition-all ${
                              stats.isActive 
                                ? 'bg-red-50 text-red-600 border-2 border-red-100 hover:bg-red-100' 
                                : 'bg-blue-50 text-blue-600 border-2 border-blue-100 hover:bg-blue-100'
                            }`}
                          >
                            {stats.isActive ? <LogOut size={22} strokeWidth={3} /> : <LogIn size={22} strokeWidth={3} />}
                            <span className="uppercase text-xs tracking-widest">{stats.isActive ? 'Check Out Now' : 'Check In Now'}</span>
                          </button>
                          
                          <button 
                            onClick={() => setManualEntryTarget(worker.id)}
                            className="w-full py-5 bg-slate-900 text-white rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-black transition-all"
                          >
                            <Edit3 size={20} strokeWidth={3} />
                            <span className="uppercase text-xs tracking-widest">Manual Entry</span>
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleManualEntry} className="space-y-5">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Reg Hours</label>
                              <input type="number" step="0.1" value={manualRegular} onChange={e => setManualRegular(e.target.value)} className="w-full bg-slate-100 border-none rounded-2xl p-4 font-black text-slate-900 text-center" />
                            </div>
                            <div>
                              <label className="text-[10px] font-black text-orange-400 uppercase tracking-widest ml-1">Overtime</label>
                              <input type="number" step="0.1" value={manualOvertime} onChange={e => setManualOvertime(e.target.value)} className="w-full bg-orange-50 border-none rounded-2xl p-4 font-black text-orange-600 text-center" />
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button type="submit" className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black flex items-center justify-center gap-2">
                              <Save size={18} strokeWidth={3}/> Log Data
                            </button>
                            <button type="button" onClick={() => setManualEntryTarget(null)} className="p-4 bg-slate-100 text-slate-400 rounded-2xl">
                              <X size={18} strokeWidth={3}/>
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-8">
              <div className="bg-indigo-600 p-10 rounded-[3rem] text-white flex flex-col md:flex-row justify-between items-center gap-8 shadow-2xl shadow-indigo-600/30">
                <div className="max-w-md">
                  <h3 className="text-3xl font-black mb-3 italic">Observations & Field Notes</h3>
                  <p className="text-indigo-100 font-medium opacity-90 leading-relaxed">
                    Track performance logs, equipment maintenance alerts, and general site observations.
                  </p>
                </div>
                <div className="p-4 bg-white/10 rounded-3xl border border-white/20">
                  <StickyNote size={48} className="text-white opacity-40" />
                </div>
              </div>

              <div className="columns-1 md:columns-2 lg:columns-3 gap-8 space-y-8">
                {sortedNotes.map(note => {
                  const targetWorker = note.targetType === 'worker' ? workers.find(w => w.id === note.targetId) : null;
                  const targetEquip = note.targetType === 'equipment' ? equipment.find(e => e.id === note.targetId) : null;
                  
                  return (
                    <div key={note.id} className="break-inside-avoid bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 hover:shadow-xl transition-all duration-300 group">
                      <div className="flex justify-between items-start mb-6">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-xl ${note.targetType === 'worker' ? 'bg-blue-50 text-blue-600' : 'bg-slate-900 text-white'}`}>
                            {note.targetType === 'worker' ? <UserCircle size={20} /> : <Hammer size={20} />}
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900 tracking-tight">
                              {targetWorker?.name || targetEquip?.name || 'Deleted Entity'}
                            </p>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                              {note.targetType} Observation
                            </p>
                          </div>
                        </div>
                        <button 
                          onClick={() => setNotes(notes.filter(n => n.id !== note.id))}
                          className="p-2 text-slate-200 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      
                      <p className="text-slate-700 font-medium leading-relaxed italic mb-6">
                        "{note.content}"
                      </p>
                      
                      <div className="flex items-center justify-between mt-auto pt-6 border-t border-slate-50">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          {new Date(note.timestamp).toLocaleDateString()}
                        </span>
                        <div className="flex items-center gap-1 text-[10px] font-black text-slate-400 uppercase italic">
                          <Clock size={12} />
                          {new Date(note.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {notes.length === 0 && (
                  <div className="col-span-full py-24 text-center opacity-20">
                    <MessageSquare size={64} className="mx-auto mb-4" />
                    <p className="text-xl font-black uppercase tracking-[0.3em]">No Observations Logged</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* New Note Modal */}
          {isNoteModalOpen && (
            <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xl flex items-center justify-center z-50 p-6">
              <div className="bg-white rounded-[4rem] p-12 w-full max-w-xl shadow-2xl">
                <h3 className="text-4xl font-black text-slate-900 mb-2 italic">Capture Observation</h3>
                <p className="text-slate-500 mb-10 font-medium">Record notes about performance or asset conditions.</p>
                
                <form onSubmit={addNote} className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      type="button" 
                      onClick={() => setNewNoteTargetType('worker')}
                      className={`py-4 rounded-3xl font-black text-sm uppercase tracking-widest border-2 transition-all ${newNoteTargetType === 'worker' ? 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-200' : 'bg-slate-50 border-slate-100 text-slate-400'}`}
                    >
                      Worker
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setNewNoteTargetType('equipment')}
                      className={`py-4 rounded-3xl font-black text-sm uppercase tracking-widest border-2 transition-all ${newNoteTargetType === 'equipment' ? 'bg-slate-900 border-slate-900 text-white shadow-xl shadow-slate-200' : 'bg-slate-50 border-slate-100 text-slate-400'}`}
                    >
                      Equipment
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Select {newNoteTargetType}</label>
                    <select 
                      required
                      value={newNoteTargetId} 
                      onChange={e => setNewNoteTargetId(e.target.value)} 
                      className="w-full px-8 py-5 rounded-3xl border-4 border-slate-50 bg-slate-50 font-black outline-none focus:border-indigo-500 transition-all"
                    >
                      <option value="">Choose Target...</option>
                      {newNoteTargetType === 'worker' 
                        ? workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)
                        : equipment.map(e => <option key={e.id} value={e.id}>{e.name}</option>)
                      }
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Observations</label>
                    <textarea 
                      required 
                      value={newNoteContent} 
                      onChange={e => setNewNoteContent(e.target.value)} 
                      className="w-full px-8 py-6 rounded-3xl border-4 border-slate-50 bg-slate-50 focus:border-indigo-500 outline-none font-medium text-lg min-h-[150px] transition-all" 
                      placeholder="e.g. Jack exceeded daily quota today / Forklift X90 requires engine inspection..." 
                    />
                  </div>
                  
                  <div className="flex gap-4 pt-4">
                    <button type="button" onClick={() => setIsNoteModalOpen(false)} className="flex-1 py-6 font-black text-slate-400 uppercase text-xs tracking-[0.3em]">Cancel</button>
                    <button type="submit" className="flex-1 py-6 bg-indigo-600 text-white font-black rounded-3xl shadow-2xl shadow-indigo-600/30 hover:bg-indigo-700 active:scale-95 transition-all uppercase text-xs tracking-[0.2em]">Log Note</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* (Rest of existing tabs: history, equipment, modals same as provided previously but ensured integrated into main App.tsx) */}
          {activeTab === 'equipment' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {equipment.map(item => (
                <div key={item.id} className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100 group hover:shadow-xl hover:-translate-y-1 transition-all duration-500 relative overflow-hidden">
                  <div className={`absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 rounded-full opacity-5 ${item.status === 'Available' ? 'bg-green-500' : item.status === 'In Use' ? 'bg-blue-500' : 'bg-red-500'}`}></div>
                  <div className="mb-8 flex justify-between items-start">
                    <div className="p-4 bg-slate-100 rounded-2xl text-slate-500 group-hover:bg-blue-600 group-hover:text-white transition-all duration-500">
                      <Hammer size={32} strokeWidth={2} />
                    </div>
                    <div className={`flex items-center gap-2 px-4 py-2 rounded-full border text-[10px] font-black uppercase tracking-widest ${
                      item.status === 'Available' ? 'bg-green-50 text-green-600 border-green-100' : 
                      item.status === 'In Use' ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-red-50 text-red-600 border-red-100'
                    }`}>
                      {item.status}
                    </div>
                  </div>
                  <h4 className="text-2xl font-black text-slate-900 mb-1">{item.name}</h4>
                  <p className="text-[10px] font-black text-slate-400 uppercase mb-8">{item.category}</p>
                  <select 
                    value={item.status} 
                    onChange={(e) => setEquipment(equipment.map(eq => eq.id === item.id ? {...eq, status: e.target.value as any} : eq))}
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl text-xs font-bold p-4 outline-none focus:border-blue-500 transition-all mb-4"
                  >
                    <option value="Available">Available</option>
                    <option value="In Use">In Use</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                  <button onClick={() => setEquipment(equipment.filter(eq => eq.id !== item.id))} className="text-[10px] font-black text-slate-300 uppercase hover:text-red-500 tracking-[0.2em] transition-all flex items-center gap-2">
                    <Trash2 size={14} /> Retire Asset
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-10">
              {logsByDay.map(([day, dayLogs]) => (
                <div key={day} className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden hover:shadow-xl transition-all duration-500">
                  <div className="px-12 py-10 bg-slate-50 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
                    <h3 className="text-2xl font-black text-slate-900 flex items-center gap-4">
                      <Calendar size={24} className="text-blue-600" /> {new Date(day).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                    </h3>
                    <div className="bg-white px-6 py-4 rounded-3xl border border-slate-200 font-black text-lg">
                      {dayLogs.length} Records
                    </div>
                  </div>
                  <table className="w-full text-left">
                    <tbody className="divide-y divide-slate-100">
                      {dayLogs.map(log => {
                        const worker = workers.find(w => w.id === log.workerId);
                        return (
                          <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-12 py-6 font-extrabold text-slate-900 text-lg tracking-tight">{worker?.name || 'Deleted Worker'}</td>
                            <td className="px-12 py-6 text-slate-500 font-medium">
                              {log.manualHours !== undefined ? 'Manual Pointage' : `${new Date(log.checkIn).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} Session`}
                            </td>
                            <td className="px-12 py-6 font-black text-slate-800 text-lg">{log.manualHours?.toFixed(1) || '---'}h Reg</td>
                            <td className="px-12 py-6 font-black text-orange-600 text-lg">{log.overtimeHours?.toFixed(1) || '0.0'}h OT</td>
                            <td className="px-12 py-6 text-right">
                               <button onClick={() => setLogs(logs.filter(l => l.id !== log.id))} className="p-3 text-slate-200 hover:text-red-500 transition-all"><Trash2 size={18} /></button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Re-use existing Worker & Equipment Modals from previous context */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xl flex items-center justify-center z-50 p-6">
          <div className="bg-white rounded-[4rem] p-12 w-full max-w-xl shadow-2xl">
            <h3 className="text-4xl font-black text-slate-900 mb-2 italic">Onboard Member</h3>
            <form onSubmit={addWorker} className="space-y-6">
              <input required value={newName} onChange={e => setNewName(e.target.value)} className="w-full px-8 py-5 rounded-3xl border-4 border-slate-50 bg-slate-50 font-bold text-xl" placeholder="Full Name" />
              <div className="grid grid-cols-2 gap-6">
                <select value={newRole} onChange={e => setNewRole(e.target.value as any)} className="w-full px-8 py-5 rounded-3xl border-4 border-slate-50 bg-slate-50 font-black">
                  <option value="Worker">Worker</option>
                  <option value="Guardian">Guardian</option>
                  <option value="Supervisor">Supervisor</option>
                  <option value="Magasin">Magasin</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Geera">Geera</option>
                </select>
                <input required type="number" value={newRate} onChange={e => setNewRate(e.target.value)} className="w-full px-8 py-5 rounded-3xl border-4 border-slate-50 bg-slate-50 font-black text-xl" />
              </div>
              <div className="flex gap-4 pt-8">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="flex-1 py-6 font-black text-slate-400 uppercase text-xs">Cancel</button>
                <button type="submit" className="flex-1 py-6 bg-blue-600 text-white font-black rounded-3xl shadow-2xl">Confirm</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEquipmentModalOpen && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xl flex items-center justify-center z-50 p-6">
          <div className="bg-white rounded-[4rem] p-12 w-full max-w-xl shadow-2xl">
            <h3 className="text-4xl font-black text-slate-900 mb-8 italic">Asset Registration</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              setEquipment([...equipment, { id: crypto.randomUUID(), name: newEquipName, category: newEquipCat, status: 'Available' }]);
              setIsEquipmentModalOpen(false);
              setNewEquipName('');
            }} className="space-y-6">
              <input required value={newEquipName} onChange={e => setNewEquipName(e.target.value)} className="w-full px-8 py-5 rounded-3xl border-4 border-slate-50 bg-slate-50 font-bold text-xl" placeholder="Asset Name" />
              <select value={newEquipCat} onChange={e => setNewEquipCat(e.target.value)} className="w-full px-8 py-5 rounded-3xl border-4 border-slate-50 bg-slate-50 font-black">
                <option value="Tools">Tools</option>
                <option value="Machinery">Machinery</option>
                <option value="Vehicles">Vehicles</option>
              </select>
              <div className="flex gap-4 pt-8">
                <button type="button" onClick={() => setIsEquipmentModalOpen(false)} className="flex-1 py-6 font-black text-slate-400 uppercase text-xs">Cancel</button>
                <button type="submit" className="flex-1 py-6 bg-slate-900 text-white font-black rounded-3xl shadow-2xl">Register</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
