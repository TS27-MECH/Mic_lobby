import React, { useState, useEffect, useRef } from 'react';
// Imported RefreshCw from 'lucide-react'
import { ArrowRightLeft, Plus, Trash2, GraduationCap, ChevronDown, BookOpen, Calculator, RefreshCw, FileText, Upload, AlertCircle, UserCheck } from 'lucide-react';

const LobbySync = () => {
  // Shared Database State
  const [queue, setQueue] = useState([
    { id: 'CAND-01', name: 'Tahsin Sarker', boardId: 1, status: 'waiting' },
    { id: 'CAND-02', name: 'Zamil Ahmed', boardId: 1, status: 'waiting' },
    { id: 'CAND-03', name: 'Anika Rahman', boardId: 2, status: 'waiting' },
    { id: 'CAND-04', name: 'Sajid Islam', boardId: 3, status: 'waiting' }
  ]);

  const [boards, setBoards] = useState([
    { id: 1, name: 'Board 1 ', interviewer: '', status: 'active', currentCandidate: 'Nafis Fuad', elapsed: 0 },
    { id: 2, name: 'Board 2 ', interviewer: '', status: 'vacant', currentCandidate: null, elapsed: 0 },
    { id: 3, name: 'Board 3 ', interviewer: '', status: 'active', currentCandidate: 'Rashedul Alam', elapsed: 0 }
  ]);

  // Real-Time Active Dispatch Checklist for the Lobby Host
  const [dispatches, setDispatches] = useState([]);

  // UI Control States
  const [activeRole, setActiveRole] = useState('host'); // 'host' or 'interviewer'
  const [hostTab, setHostTab] = useState('dashboard'); // 'dashboard' or 'manage'
  const [selectedBoardId, setSelectedBoardId] = useState(1);
  const [csvInput, setCsvInput] = useState('');
  
  // Custom Dynamic Input States (For Adding/Modifying)
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardInterviewer, setNewBoardInterviewer] = useState('');
  // CHANGED: Removed manual ID inputs to support auto-generating sequential IDs
  const [newCandidateName, setNewCandidateName] = useState('');
  const [newCandidateBoardId, setNewCandidateBoardId] = useState(1);

  const timerRef = useRef(null);

  // Auto-ticking session timers for active boards
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setBoards(prev => prev.map(b => {
        if (b.status === 'active') {
          return { ...b, elapsed: b.elapsed + 1 };
        }
        return b;
      }));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  // Format seconds to MM:SS
  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const remaining = secs % 60;
    return `${mins}:${remaining < 10 ? '0' : ''}${remaining}`;
  };

  // Called when interviewer clicks [Done - Call Next]
  const handleCallNext = (boardId) => {
    setQueue(prev => prev.map(c => {
      if (c.boardId === boardId && c.status === 'interviewing') {
        return { ...c, status: 'completed' };
      }
      return c;
    }));

    const nextCandidate = queue.find(c => c.boardId === boardId && c.status === 'waiting');

    if (nextCandidate) {
      setQueue(prev => prev.map(c => {
        if (c.id === nextCandidate.id) {
          return { ...c, status: 'dispatching' };
        }
        return c;
      }));

      setBoards(prev => prev.map(b => {
        if (b.id === boardId) {
          return { ...b, status: 'dispatching', currentCandidate: 'Waiting for Host...' };
        }
        return b;
      }));

      const boardObj = boards.find(b => b.id === boardId);
      setDispatches(prev => [...prev, {
        id: Date.now(),
        candidateId: nextCandidate.id,
        candidateName: nextCandidate.name,
        boardId: boardId,
        boardName: boardObj ? boardObj.name : `Board ${boardId}`
      }]);
    } else {
      setBoards(prev => prev.map(b => {
        if (b.id === boardId) {
          return { ...b, status: 'vacant', currentCandidate: null, elapsed: 0 };
        }
        return b;
      }));
    }
  };

  // HOST ACTION: Commits the Zoom assignment and officially starts the board room session
  const handleDispatch = (dispatch) => {
    setQueue(prev => prev.map(c => {
      if (c.id === dispatch.candidateId) {
        return { ...c, status: 'interviewing' };
      }
      return c;
    }));

    setBoards(prev => prev.map(b => {
      if (b.id === dispatch.boardId) {
        return {
          ...b,
          status: 'active',
          currentCandidate: dispatch.candidateName,
          elapsed: 0
        };
      }
      return b;
    }));

    setDispatches(prev => prev.filter(d => d.id !== dispatch.id));
  };

  // ADMIN ACTION: Adds a new Board Chamber dynamically from the Web UI
  const handleAddBoard = () => {
    if (!newBoardName.trim() || !newBoardInterviewer.trim()) return;
    const nextId = boards.length > 0 ? Math.max(...boards.map(b => b.id)) + 1 : 1;
    
    setBoards([...boards, {
      id: nextId,
      name: newBoardName.trim(),
      interviewer: newBoardInterviewer.trim(),
      status: 'vacant',
      currentCandidate: null,
      elapsed: 0
    }]);
    setNewBoardName('');
    setNewBoardInterviewer('');
  };

  // ADMIN ACTION: Deletes a Board Chamber dynamically
  const handleDeleteBoard = (id) => {
    setBoards(boards.filter(b => b.id !== id));
  };

  // CHANGED: Simplified single addition to automatically generate sequential IDs based on active queue length
  const handleAddCandidate = () => {
    if (!newCandidateName.trim()) return;
    
    const nextIndex = queue.length + 1;
    const generatedId = `CAND-${nextIndex < 10 ? '0' : ''}${nextIndex}`;

    setQueue([...queue, {
      id: generatedId,
      name: newCandidateName.trim(),
      boardId: parseInt(newCandidateBoardId),
      status: 'waiting'
    }]);
    setNewCandidateName('');
  };

  // ADMIN ACTION: Deletes a Candidate from the queue roster
  const handleDeleteCandidate = (id) => {
    setQueue(queue.filter(c => c.id !== id));
  };

  // CHANGED: Upgraded bulk parser to support both comma and tab separations (for direct copy-pasting from Excel/PDFs) [21]
  const handleBulkImport = () => {
    if (!csvInput.trim()) return;
    const lines = csvInput.split('\n');
    const newCandidates = [];

    lines.forEach((line, index) => {
      // Split by comma or tab to support various sheet exports cleanly
      const parts = line.split(/[,\t]+/);
      if (parts.length >= 2) {
        newCandidates.push({
          name: parts[1].trim(),
          status: 'waiting'
        });
      }
    });

    if (newCandidates.length > 0) {
      setQueue([...queue, ...newCandidates]);
      setCsvInput('');
      alert(`Successfully imported ${newCandidates.length} applicants into the queue!`);
    } else {
      alert("Invalid format!\n\nExample:\nSadman Sakib");
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-amber-700 text-white flex flex-col justify-center items-center p-4 sm:p-6 md:p-8 overflow-hidden font-sans">
      
      {/* Background Decorative Stars */}
      <div className="absolute inset-0 pointer-events-none z-0 opacity-40">
        <div className="w-1.5 h-1.5 bg-white rounded-full absolute top-12 left-1/4 shadow-[0_0_8px_#fff]"></div>
        <div className="w-1 h-1 bg-white rounded-full absolute top-32 left-3/4 shadow-[0_0_8px_#fff]"></div>
        <div className="w-2 h-2 bg-yellow-300 rounded-full absolute top-48 left-1/3 shadow-[0_0_12px_rgba(253,224,71,0.8)] animate-pulse"></div>
        <div className="w-1.5 h-1.5 bg-white rounded-full absolute top-80 left-2/3 shadow-[0_0_8px_#fff]"></div>
      </div>

      {/* Background Twilight Setting Sun */}
      <div className="absolute bottom-12 left-8 z-0">
        <div className="w-32 h-32 bg-orange-500 rounded-full shadow-[0_0_80px_rgba(249,115,22,0.8)] relative z-10"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 bg-orange-400/20 rounded-full blur-3xl z-0 animate-pulse"></div>
      </div>

      {/* Main Container Card (3D Beveled Glass) */}
      <div className="relative z-10 w-full max-w-[430px] rounded-[24px] bg-indigo-950/40 border-t-white/30 border-l-white/30 border-r-white/5 border-b-white/5 border backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-5 sm:p-6 flex flex-col min-h-[580px]">
        
        {/* Card Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-amber-300">Lobby</h1>
            <p className="text-[10px] text-white/60 uppercase tracking-widest font-bold">MIC Recruitment Panel</p>
          </div>
          <button onClick={() => window.location.reload()} className="p-2.5 rounded-full bg-white/5 border border-white/10 text-white/80 hover:bg-white/10 transition-all hover:rotate-90">
            <RefreshCw size={18} />
          </button>
        </div>

        {/* Admin Role Slider */}
        <div className="flex rounded-xl p-1 mb-5 bg-black/40 border border-white/5">
          <button 
            onClick={() => setActiveRole('host')} 
            className={`flex-1 py-2.5 text-xs uppercase tracking-wider font-extrabold rounded-lg transition-all ${activeRole === 'host' ? 'bg-amber-500 text-white shadow-sm' : 'text-white/60 hover:bg-white/5'}`}
          >
            Lobby Host
          </button>
          <button 
            onClick={() => setActiveRole('interviewer')} 
            className={`flex-1 py-2.5 text-xs uppercase tracking-wider font-extrabold rounded-lg transition-all ${activeRole === 'interviewer' ? 'bg-amber-500 text-white shadow-sm' : 'text-white/60 hover:bg-white/5'}`}
          >
            Interviewer
          </button>
        </div>

        {/* VIEW 1: LOBBY HOST PANEL */}
        {activeRole === 'host' && (
          <div className="flex-1 flex flex-col space-y-5">
            {/* Host Inner Sub-Tabs */}
            <div className="flex border-b border-white/10 pb-2 gap-4">
              <button 
                onClick={() => setHostTab('dashboard')} 
                className={`text-xs font-black uppercase tracking-wider transition-all ${hostTab === 'dashboard' ? 'text-amber-300 border-b-2 border-amber-300 pb-1' : 'text-white/50 hover:text-white/80'}`}
              >
                Dashboard
              </button>
              <button 
                onClick={() => setHostTab('manage')} 
                className={`text-xs font-black uppercase tracking-wider transition-all ${hostTab === 'manage' ? 'text-amber-300 border-b-2 border-amber-300 pb-1' : 'text-white/50 hover:text-white/80'}`}
              >
                Roster & Boards
              </button>
            </div>

            {/* SUB-VIEW A: ACTIVE DASHBOARD */}
            {hostTab === 'dashboard' && (
              <div className="space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Actionable Live Dispatch checklist */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-black uppercase tracking-wider opacity-60 flex items-center gap-1">Lobby Dispatch Checklist ({dispatches.length})</div>
                    {dispatches.length === 0 ? (
                      <div className="p-4 rounded-xl border border-white/5 bg-black/20 text-center text-xs text-white/40">
                        No pending dispatches. All chambers are aligned.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                        {dispatches.map(d => (
                          <div key={d.id} className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 flex flex-col gap-2.5 animate-pulse">
                            <div className="text-[9px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded self-start">Done - Route Next</div>
                            <p className="text-xs font-semibold leading-relaxed">
                              Move <strong>{d.candidateName} ({d.candidateId})</strong> to <strong>{d.boardName}</strong> in Zoom.
                            </p>
                            <button 
                              onClick={() => handleDispatch(d)}
                              className="w-full py-2 rounded-lg text-[9px] uppercase tracking-widest font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all flex items-center justify-center gap-1"
                            >
                              <UserCheck size={12} /> Assign & Dispatch
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Dynamic Chambers Monitor */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-black uppercase tracking-wider opacity-60">Board Chambers Status ({boards.length})</div>
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                      {boards.map(b => (
                        <div key={b.id} className="p-3 rounded-xl border border-white/5 bg-black/20 flex justify-between items-center">
                          <div>
                            <div className="text-xs font-bold text-white">{b.name}</div>
                            <div className="text-[9px] text-white/50">{b.interviewer}</div>
                            {b.status === 'active' && <div className="text-[10px] text-teal-400 font-bold mt-1">👤 {b.currentCandidate}</div>}
                            {b.status === 'dispatching' && <div className="text-[10px] text-amber-400 font-black animate-pulse mt-1">⏳ Waiting for Host</div>}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-mono font-bold text-white/70">{b.status === 'active' ? formatTime(b.elapsed) : '--:--'}</span>
                            <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${b.status === 'active' ? 'bg-amber-500/10 text-amber-400' : b.status === 'dispatching' ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                              {b.status === 'active' ? 'Busy' : b.status === 'dispatching' ? 'Dispatching' : 'Vacant'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-VIEW B: MANAGE ROSTER & BOARDS (DYNAMIC ADD/DELETE) */}
            {hostTab === 'manage' && (
              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                {/* 1. Add Board Chamber Form */}
                <div className="p-4 rounded-xl border border-white/5 bg-black/20 space-y-3">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">Add New Board Chamber</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input 
                      type="text" 
                      placeholder="Board 4 (Tech)" 
                      value={newBoardName} 
                      onChange={(e) => setNewBoardName(e.target.value)} 
                      className="bg-white/5 rounded-lg p-2 text-xs border border-white/10 outline-none font-bold placeholder:text-white/20"
                    />
                    <input 
                      type="text" 
                      placeholder="Interviewer Name" 
                      value={newBoardInterviewer} 
                      onChange={(e) => setNewBoardInterviewer(e.target.value)} 
                      className="bg-white/5 rounded-lg p-2 text-xs border border-white/10 outline-none font-bold placeholder:text-white/20"
                    />
                  </div>
                  <button 
                    onClick={handleAddBoard}
                    className="w-full py-2 rounded-lg text-[10px] uppercase tracking-wider font-extrabold bg-amber-500 hover:bg-amber-600 text-white transition-all flex items-center justify-center gap-1"
                  >
                    <Plus size={12} /> Create Board Chamber
                  </button>
                </div>

                {/* 2. Add Candidate Form */}
                <div className="p-4 rounded-xl border border-white/5 bg-black/20 space-y-3">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">Add Single Candidate</div>
                  {/* CHANGED: Completely removed the "Student ID" input box to support seamless background ID generation */}
                  <input 
                    type="text" 
                    placeholder="Student Name" 
                    value={newCandidateName} 
                    onChange={(e) => setNewCandidateName(e.target.value)} 
                    className="w-full bg-white/5 rounded-lg p-2 text-xs border border-white/10 outline-none font-bold placeholder:text-white/20"
                  />
                  <div className="bg-white/5 rounded-lg p-2 text-xs border border-white/10">
                    <label className="text-[8px] font-bold block mb-1 text-white/40 uppercase">Assign to Chamber</label>
                    <select 
                      value={newCandidateBoardId} 
                      onChange={(e) => setNewCandidateBoardId(parseInt(e.target.value))}
                      className="w-full bg-transparent font-bold outline-none text-white cursor-pointer"
                    >
                      {boards.map(b => <option key={b.id} value={b.id} className="bg-slate-900 text-white">{b.name}</option>)}
                    </select>
                  </div>
                  <button 
                    onClick={handleAddCandidate}
                    className="w-full py-2 rounded-lg text-[10px] uppercase tracking-wider font-extrabold bg-amber-500 hover:bg-amber-600 text-white transition-all flex items-center justify-center gap-1"
                  >
                    <Plus size={12} /> Add Candidate
                  </button>
                </div>

                {/* 3. Bulk CSV Roster Importer */}
                <div className="p-4 rounded-xl border border-white/5 bg-black/20 space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black text-amber-300 uppercase">Bulk Roster Importer</label>
                    <span className="text-[8px] text-white/40 font-bold">Format: Roll, Name, BoardID</span>
                  </div>
                  <textarea 
                    rows="2"
                    placeholder="Sadman Sakib&#10;Nusrat Jahan"
                    value={csvInput}
                    onChange={(e) => setCsvInput(e.target.value)}
                    className="w-full bg-white/5 rounded-lg p-2 text-xs outline-none border border-white/10 resize-none font-mono text-white placeholder:text-white/20"
                  />
                  <button 
                    onClick={handleBulkImport}
                    className="w-full py-2.5 rounded-lg text-[10px] uppercase tracking-wider font-extrabold bg-white/10 hover:bg-white/20 text-white transition-all flex items-center justify-center gap-1"
                  >
                    <Upload size={12} /> Import Roster
                  </button>
                </div>

                {/* 4. Active Boards Manager */}
                <div className="space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-wider opacity-60">Manage Board Chambers</div>
                  {boards.map(b => (
                    <div key={b.id} className="p-3 rounded-xl border border-white/5 bg-black/20 flex justify-between items-center">
                      <div>
                        <div className="text-xs font-bold text-white">{b.name}</div>
                        <div className="text-[9px] text-white/50">{b.interviewer}</div>
                      </div>
                      <button onClick={() => handleDeleteBoard(b.id)} className="text-red-400 hover:text-red-500 p-1.5"><Trash2 size={14}/></button>
                    </div>
                  ))}
                </div>

                {/* 5. Active Candidates Manager */}
                <div className="space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-wider opacity-60">Manage Active Queue ({queue.length})</div>
                  {queue.map(c => {
                    const bObj = boards.find(b => b.id === c.boardId);
                    return (
                      <div key={c.id} className="p-3 rounded-xl border border-white/5 bg-black/20 flex justify-between items-center">
                        <div>
                          <div className="text-xs font-bold text-white">{c.name} ({c.id})</div>
                          <div className="text-[9px] text-teal-400 font-bold">{bObj ? bObj.name : `Board ${c.boardId}`}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${c.status === 'waiting' ? 'bg-amber-500/10 text-amber-400' : c.status === 'interviewing' ? 'bg-teal-500/10 text-teal-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                            {c.status}
                          </span>
                          <button onClick={() => handleDeleteCandidate(c.id)} className="text-red-400 hover:text-red-500 p-1.5"><Trash2 size={14}/></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: INTERVIEWER PANEL (BOARD ROOM) */}
        {activeRole === 'interviewer' && (
          <div className="flex-1 flex flex-col space-y-4">
            {/* Selector Grid */}
            <div className="p-3 rounded-xl border border-white/5 bg-black/20">
              <label className="text-[9px] font-bold block mb-1 text-white/50 uppercase">Active Board Chamber</label>
              <select 
                value={selectedBoardId} 
                onChange={(e) => setSelectedBoardId(parseInt(e.target.value))}
                className="w-full bg-transparent font-bold outline-none text-sm cursor-pointer text-amber-300 animate-pulse"
              >
                {boards.map(b => <option key={b.id} value={b.id} className="bg-slate-900 text-white">{b.name}</option>)}
              </select>
            </div>

            {/* Current Candidate Monitor Card */}
            {(() => {
              const currentBoard = boards.find(b => b.id === selectedBoardId);
              if (!currentBoard) {
                return (
                  <div className="p-5 rounded-2xl border border-white/5 bg-black/20 flex flex-col items-center justify-center text-center flex-1">
                    <AlertCircle size={24} className="text-white/30 mb-2" />
                    <div className="text-sm font-bold text-white/60">No Chamber Selected</div>
                  </div>
                );
              }
              return (
                <div className="p-5 rounded-2xl border border-white/10 bg-white/5 flex flex-col justify-between flex-1">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black uppercase tracking-wider opacity-60">Session Monitor</span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${currentBoard.status === 'active' ? 'bg-amber-500/10 text-amber-400' : currentBoard.status === 'dispatching' ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                        {currentBoard.status === 'active' ? 'Interviewing' : currentBoard.status === 'dispatching' ? 'Waiting for Host' : 'Vacant'}
                      </span>
                    </div>

                    <div>
                      <div className="text-[10px] text-white/50 uppercase font-bold mb-1">Current Candidate</div>
                      <div className="text-2xl font-black text-white">{currentBoard.currentCandidate || 'No Candidate'}</div>
                    </div>

                    <div className="flex justify-between items-center pt-4 border-t border-white/10">
                      <span className="text-xs text-white/50">Interview Time Elapsed:</span>
                      <span className="text-lg font-mono font-bold text-white">{currentBoard.status === 'active' ? formatTime(currentBoard.elapsed) : '0:00'}</span>
                    </div>
                  </div>

                  {/* NEXT BUTTON */}
                  <button 
                    onClick={() => handleCallNext(selectedBoardId)}
                    className="w-full py-4 rounded-xl text-sm uppercase tracking-widest font-black bg-amber-500 hover:bg-amber-600 text-white transition-all flex items-center justify-center gap-2 mt-6 shadow-lg shadow-amber-500/10"
                  >
                    <UserCheck size={16} /> Done - Call Next
                  </button>
                </div>
              );
            })()}
          </div>
        )}

      </div>
    </div>
  );
};

export default LobbySync;