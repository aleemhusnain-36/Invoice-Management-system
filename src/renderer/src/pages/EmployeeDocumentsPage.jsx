import React, { useState, useEffect } from 'react';
import { useSession } from '../lib/useSession';

export default function EmployeeDocumentsPage() {
  const { token } = useSession();
  const [step, setStep] = useState(1);
  const [folderPath, setFolderPath] = useState('');
  
  // Scanning state
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, currentFile: '' });
  
  // Results / review state
  const [groups, setGroups] = useState([]);
  const [unmatched, setUnmatched] = useState([]);
  
  // Final generation state
  const [genResults, setGenResults] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);

  // History state
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Drag and drop tracking
  const [draggedFile, setDraggedFile] = useState(null); // { file, sourceGroupTempId } - tempId represents groups, 'unmatched' for unmatched

  useEffect(() => {
    loadHistory();
  }, [token]);

  const loadHistory = async () => {
    if (!token) return;
    try {
      setLoadingHistory(true);
      const res = await window.api.employeeDocuments.listAllBatches(token);
      if (res.ok && res.batches) {
        setHistory(res.batches);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handlePickFolder = async () => {
    try {
      const res = await window.api.employeeDocScan.pickFolder(token);
      if (res.ok && res.folderPath) {
        setFolderPath(res.folderPath);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleStartScan = async () => {
    if (!folderPath) return;
    setIsScanning(true);
    setStep(2);
    setProgress({ current: 0, total: 0, currentFile: '' });
    
    // Subscribe to progress
    const cleanProgressSub = window.api.employeeDocScan.onProgress((data) => {
      setProgress(data);
    });

    try {
      const res = await window.api.employeeDocScan.scanFolder(token, folderPath);
      if (res.ok) {
        setGroups(res.clusters || []);
        setUnmatched(res.unmatched || []);
        setStep(3);
      } else {
        alert('Scan failed: ' + (res.error || 'Unknown error'));
        setStep(1);
      }
    } catch (e) {
      alert('Scan failed with crash: ' + e.message);
      setStep(1);
    } finally {
      setIsScanning(false);
      cleanProgressSub();
    }
  };

  // Drag and Drop Handlers
  const handleDragStart = (file, sourceGroupTempId) => {
    setDraggedFile({ file, sourceGroupTempId });
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDropOnGroup = (targetGroupTempId) => {
    if (!draggedFile) return;
    const { file, sourceGroupTempId } = draggedFile;
    if (sourceGroupTempId === targetGroupTempId) return;

    // Remove from source
    if (sourceGroupTempId === 'unmatched') {
      setUnmatched(prev => prev.filter(f => f.path !== file.path));
    } else {
      setGroups(prev => prev.map(g => {
        if (g.tempId === sourceGroupTempId) {
          return { ...g, files: g.files.filter(f => f.path !== file.path) };
        }
        return g;
      }).filter(g => g.files.length > 0)); // Delete group if empty
    }

    // Add to target
    setGroups(prev => prev.map(g => {
      if (g.tempId === targetGroupTempId) {
        return { ...g, files: [...g.files, file] };
      }
      return g;
    }));
    
    setDraggedFile(null);
  };

  const handleDropOnUnmatched = () => {
    if (!draggedFile) return;
    const { file, sourceGroupTempId } = draggedFile;
    if (sourceGroupTempId === 'unmatched') return;

    // Remove from group
    setGroups(prev => prev.map(g => {
      if (g.tempId === sourceGroupTempId) {
        return { ...g, files: g.files.filter(f => f.path !== file.path) };
      }
      return g;
    }).filter(g => g.files.length > 0));

    // Add to unmatched
    setUnmatched(prev => [...prev, file]);
    setDraggedFile(null);
  };

  const handleCreateNewGroupFromUnmatched = (file) => {
    const tempId = 'c_' + Math.random().toString(36).substr(2, 9);
    const newGroup = {
      tempId,
      guessedName: file.extractedName || 'NEW EMPLOYEE',
      guessedFatherName: file.extractedFatherName || '',
      files: [file]
    };
    setGroups(prev => [...prev, newGroup]);
    setUnmatched(prev => prev.filter(f => f.path !== file.path));
  };

  const handleGroupDetailsChange = (tempId, field, value) => {
    setGroups(prev => prev.map(g => {
      if (g.tempId === tempId) {
        return { ...g, [field]: value.toUpperCase() };
      }
      return g;
    }));
  };

  const handleConfirmAndGenerate = async () => {
    if (groups.length === 0) {
      alert('Please have at least one group to generate.');
      return;
    }
    setIsGenerating(true);
    setStep(4);
    try {
      const res = await window.api.employeeDocScan.confirmAndGenerate(token, groups);
      if (res.ok && res.results) {
        setGenResults(res.results);
        loadHistory();
      } else {
        alert('Generation failed: ' + (res.error || 'Unknown error'));
        setStep(3);
      }
    } catch (e) {
      alert('Generation error: ' + e.message);
      setStep(3);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenFile = async (filePath) => {
    try {
      const res = await window.api.employeeDocuments.openFile(token, filePath);
      if (!res.ok) alert(res.error || 'Failed to open file.');
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteBatch = async (batchId) => {
    if (!confirm('Are you sure you want to delete this batch and its generated PDF?')) return;
    try {
      const res = await window.api.employeeDocuments.deleteBatch(token, batchId);
      if (res.ok) {
        loadHistory();
      } else {
        alert('Failed to delete: ' + res.error);
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="employee-docs-container">
      <div className="dashboard-hero">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent)' }}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
        <div>
          <h1>Employee Document Auto-Manager</h1>
          <p>Scan employee folders, run offline OCR text-extraction, auto-group documents, and merge to PDFs.</p>
        </div>
      </div>

      {/* Step 1: Pick Folder */}
      {step === 1 && (
        <div className="card">
          <h2>Step 1: Select Mixed Documents Folder</h2>
          <p style={{ color: 'var(--muted)', marginBottom: '1.5rem' }}>
            Select a directory containing scanned employee ID cards, certificates, and folders (images and PDFs).
          </p>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button className="btn btn-primary" onClick={handlePickFolder}>
              Choose Folder
            </button>
            <span style={{ fontSize: '0.9rem', color: folderPath ? 'var(--text)' : 'var(--muted)' }}>
              {folderPath || 'No folder selected'}
            </span>
          </div>
          {folderPath && (
            <button className="btn btn-primary" style={{ marginTop: '2rem' }} onClick={handleStartScan}>
              Scan & run OCR Matches
            </button>
          )}
        </div>
      )}

      {/* Step 2: Scanning Progress */}
      {step === 2 && (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <h2>Step 2: Scanning & Processing Documents</h2>
          <p style={{ color: 'var(--muted)' }}>Running offline Tesseract OCR text extraction...</p>
          
          <div style={{ margin: '2rem auto', maxWidth: '500px' }}>
            <div style={{ background: 'var(--border)', height: '12px', borderRadius: '6px', overflow: 'hidden' }}>
              <div style={{ 
                background: 'var(--accent-gradient)', 
                height: '100%', 
                width: `${progress.total ? (progress.current / progress.total) * 100 : 0}%`,
                transition: 'width 0.2s ease'
              }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginTop: '0.5rem', color: 'var(--muted)' }}>
              <span>File {progress.current} of {progress.total}</span>
              <span>{progress.total ? Math.round((progress.current / progress.total) * 100) : 0}%</span>
            </div>
          </div>
          <p style={{ fontSize: '0.9rem', fontStyle: 'italic', color: 'var(--accent)' }}>
            Processing: {progress.currentFile || 'Please wait...'}
          </p>
        </div>
      )}

      {/* Step 3: Review Groups */}
      {step === 3 && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2>Step 3: Review Employee Grouping Suggestions</h2>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button className="btn" onClick={() => setStep(1)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleConfirmAndGenerate}>Confirm & Generate PDFs</button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
            {/* Left side: Suggested Groups */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {groups.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>
                  No grouped employees detected. You can assign files from the unmatched column.
                </div>
              ) : (
                groups.map((group) => (
                  <div 
                    key={group.tempId} 
                    className="card"
                    onDragOver={handleDragOver}
                    onDrop={() => handleDropOnGroup(group.tempId)}
                    style={{ border: '2px dashed var(--border)', transition: 'border-color 0.2s ease' }}
                  >
                    <div className="grid-3" style={{ marginBottom: '1rem' }}>
                      <div>
                        <label>Employee Name</label>
                        <input 
                          value={group.guessedName} 
                          onChange={(e) => handleGroupDetailsChange(group.tempId, 'guessedName', e.target.value)}
                        />
                      </div>
                      <div>
                        <label>Father's Name (S/O)</label>
                        <input 
                          value={group.guessedFatherName} 
                          onChange={(e) => handleGroupDetailsChange(group.tempId, 'guessedFatherName', e.target.value)}
                        />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
                        <span style={{ fontSize: '0.85rem', color: 'var(--muted)', background: 'var(--accent-dim)', padding: '0.4rem 0.8rem', borderRadius: '20px' }}>
                          {group.files.length} document(s)
                        </span>
                      </div>
                    </div>

                    <table className="data">
                      <thead>
                        <tr>
                          <th>File Name</th>
                          <th>OCR Parsed Heuristics</th>
                          <th style={{ width: '80px' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.files.map((file) => (
                          <tr 
                            key={file.path} 
                            draggable 
                            onDragStart={() => handleDragStart(file, group.tempId)}
                            style={{ cursor: 'grab' }}
                          >
                            <td>
                              <div style={{ fontWeight: '500' }}>{file.name}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{file.path}</div>
                            </td>
                            <td>
                              <div style={{ fontSize: '0.8rem' }}>Guessed: <strong>{file.extractedName || '—'}</strong> {file.extractedFatherName ? `S/O ${file.extractedFatherName}` : ''}</div>
                            </td>
                            <td>
                              <button 
                                className="btn btn-ghost" 
                                style={{ color: 'var(--danger)', padding: '0.2rem' }}
                                onClick={() => {
                                  setDraggedFile({ file, sourceGroupTempId: group.tempId });
                                  setTimeout(() => handleDropOnUnmatched(), 0);
                                }}
                              >
                                Unmatch
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
            </div>

            {/* Right side: Unmatched Files (Drag panel) */}
            <div 
              className="card"
              onDragOver={handleDragOver}
              onDrop={handleDropOnUnmatched}
              style={{ background: 'var(--panel-solid)', position: 'sticky', top: '2rem', maxHeight: 'calc(100vh - 150px)', overflowY: 'auto' }}
            >
              <h3 style={{ margin: '0 0 1rem', fontSize: '1rem' }}>Unmatched Files</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '1rem' }}>
                Drag these files into an employee card, or click (+) to start a new group.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {unmatched.length === 0 ? (
                  <div style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--muted)', padding: '1rem' }}>
                    No unmatched files!
                  </div>
                ) : (
                  unmatched.map((file) => (
                    <div 
                      key={file.path}
                      draggable
                      onDragStart={() => handleDragStart(file, 'unmatched')}
                      style={{ 
                        background: 'var(--bg)', 
                        border: '1px solid var(--border)', 
                        borderRadius: '8px', 
                        padding: '0.75rem',
                        cursor: 'grab' 
                      }}
                    >
                      <div style={{ fontSize: '0.8rem', fontWeight: '600', wordBreak: 'break-all' }}>{file.name}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>Unreadable / New</span>
                        <button 
                          className="btn btn-primary" 
                          style={{ padding: '0.2rem 0.4rem', fontSize: '0.75rem' }}
                          onClick={() => handleCreateNewGroupFromUnmatched(file)}
                          title="Create new group for this document"
                        >
                          + New Group
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Final Generation Results */}
      {step === 4 && (
        <div className="card">
          <h2>Step 4: Compiling PDFs</h2>
          {isGenerating ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <div className="spinner" style={{ margin: '0 auto 1.5rem' }} />
              <p>Merging document files, creating A4 PDF directories, and updating local SQLite database...</p>
            </div>
          ) : (
            <div>
              <p style={{ color: 'var(--success)', fontWeight: '600', marginBottom: '1.5rem' }}>
                ✓ Document compilation process completed!
              </p>
              <table className="data">
                <thead>
                  <tr>
                    <th>Employee / Group</th>
                    <th>Status</th>
                    <th>File Details</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {genResults.map((r, idx) => (
                    <tr key={idx}>
                      <td><strong>{r.name}</strong></td>
                      <td>
                        {r.ok ? (
                          <span style={{ color: 'var(--success)' }}>Success</span>
                        ) : (
                          <span style={{ color: 'var(--danger)' }}>Failed: {r.error}</span>
                        )}
                      </td>
                      <td>
                        {r.ok && (
                          <div style={{ fontSize: '0.85rem' }}>
                            <div>Pages: {r.pageCount}</div>
                            <div style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>{r.combinedPdfPath}</div>
                          </div>
                        )}
                      </td>
                      <td>
                        {r.ok && (
                          <button className="btn btn-ghost" onClick={() => handleOpenFile(r.combinedPdfPath)}>
                            Open PDF
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className="btn btn-primary" style={{ marginTop: '2rem' }} onClick={() => setStep(1)}>
                Start New Scan Batch
              </button>
            </div>
          )}
        </div>
      )}

      {/* Batches History List (Visible at all times except progress states) */}
      {step !== 2 && (
        <div className="card" style={{ marginTop: '2rem' }}>
          <h2>Generated Document Batches History</h2>
          {loadingHistory ? (
            <p>Loading document history...</p>
          ) : history.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>No batches generated yet.</p>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>Employee Name</th>
                  <th>Father's Name (S/O)</th>
                  <th>Original Files Included</th>
                  <th>PDF Path</th>
                  <th>Created At</th>
                  <th style={{ width: '180px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => {
                  let files = [];
                  try {
                    files = JSON.parse(h.source_file_names);
                  } catch (e) {}
                  return (
                    <tr key={h.id}>
                      <td><strong>{h.full_name}</strong></td>
                      <td>{h.father_name || '—'}</td>
                      <td>
                        <details>
                          <summary style={{ cursor: 'pointer', fontSize: '0.8rem', color: 'var(--accent)' }}>
                            {files.length} document(s)
                          </summary>
                          <ul style={{ paddingLeft: '1.2rem', marginTop: '0.25rem', fontSize: '0.75rem', color: 'var(--muted)' }}>
                            {files.map((f, i) => <li key={i}>{f}</li>)}
                          </ul>
                        </details>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--muted)', wordBreak: 'break-all' }}>
                        {h.combined_pdf_path}
                      </td>
                      <td>{h.created_at}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn btn-ghost" style={{ padding: '0.4rem' }} onClick={() => handleOpenFile(h.combined_pdf_path)}>
                            Open
                          </button>
                          <button className="btn btn-danger" style={{ padding: '0.4rem' }} onClick={() => handleDeleteBatch(h.id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
