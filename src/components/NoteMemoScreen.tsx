import { MathInput, DebouncedInput, parseMathOrNumber, focusNewTableRow } from './MathInput';
import React, { useState, useEffect, useRef } from 'react';
import { type Screen } from '../App';
import { ChevronLeft, Plus, MinusCircle, Trash2, CheckCircle2, Undo, Redo } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { MemoSignatureBox } from './MemoSignatureBox';
import { DownloadMenu } from './DownloadMenu';
import { downloadCanvasAsJpeg } from '../utils/exportUtils';
import { useLanguage } from '../i18n/LanguageContext';
import { useHistory } from '../hooks/useHistory';

interface NoteMemoScreenProps {
  onNavigate: (screen: Screen) => void;
  memoId: string;
  onBack?: () => void;
}

interface NoteEntry {
  id: string;
  serial: string;
  date: string;
  name: string;
  description: string;
  type: 'invest' | 'profit' | 'withdraw';
  amount: number | '';
  profitPercent?: number | '';
  total: number | '';
}

interface NoteMemo {
  id: string;
  title?: string;
  noteNumber?: string;
  phone?: string;
  address?: string;
  date: string;
  isEdited: boolean;
  entries: NoteEntry[];
  status: 'active' | 'completed';
  completedAt?: number;
  totalInvest?: number;
  totalProfit?: number;
  totalWithdrawn?: number;
  balance?: number;
  totalAmountText?: string;
  noteRemarks?: string;
  firstSignature?: string;
  secondSignature?: string;
  updatedAt?: string;
}

const NoteMemoScreen: React.FC<NoteMemoScreenProps> = ({ onNavigate, memoId, onBack }) => {
  const getInitialMemo = (): NoteMemo => {
    const memoStr = localStorage.getItem(`note_memo_${memoId}`);
    if (memoStr) {
      try {
        const parsed = JSON.parse(memoStr);
        if (!parsed.date) {
          parsed.date = new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' });
          parsed.isEdited = false;
        }
        return parsed;
      } catch (e) {}
    }
    return {
      id: memoId,
      title: '',
      noteNumber: '',
      date: new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' }),
      isEdited: false,
      entries: [],
      status: 'active'
    };
  };

  const [memo, setMemo, undo, redo, canUndo, canRedo] = useHistory<NoteMemo>(getInitialMemo(), `note_memo_${memoId}`);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const memoRef = useRef<HTMLDivElement>(null);
  const { t, language } = useLanguage();

  useEffect(() => {
    const memoStr = localStorage.getItem(`note_memo_${memoId}`);
    if (memoStr) {
      try {
        const parsed = JSON.parse(memoStr);
        if (!parsed.date) {
          parsed.date = new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' });
          parsed.isEdited = false;
        }
        setMemo(parsed);
      } catch (e) {}
    }

    const handleStorage = () => {
      const memoStr = localStorage.getItem(`note_memo_${memoId}`);
      if (memoStr) {
        try { setMemo(JSON.parse(memoStr)); } catch (e) {}
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [memoId]);

  const handleSaveFirstSig = (dataUrl: string) => {
    setMemo(prev => {
      const next = { ...prev, firstSignature: dataUrl };
      try { localStorage.setItem(`note_memo_${memoId}`, JSON.stringify(next)); } catch(e) {}
      return next;
    });
  };

  const handleClearFirstSig = () => {
    setMemo(prev => {
      const next = { ...prev, firstSignature: undefined };
      try { localStorage.setItem(`note_memo_${memoId}`, JSON.stringify(next)); } catch(e) {}
      return next;
    });
  };

  const handleSaveSecondSig = (dataUrl: string) => {
    setMemo(prev => {
      const next = { ...prev, secondSignature: dataUrl };
      try { localStorage.setItem(`note_memo_${memoId}`, JSON.stringify(next)); } catch(e) {}
      return next;
    });
  };

  const handleClearSecondSig = () => {
    setMemo(prev => {
      const next = { ...prev, secondSignature: undefined };
      try { localStorage.setItem(`note_memo_${memoId}`, JSON.stringify(next)); } catch(e) {}
      return next;
    });
  };

  // Calculations
  const calculateTotals = () => {
    let totalInvested = 0;
    let totalProfit = 0;
    let totalWithdrawn = 0;

    memo.entries.forEach(entry => {
      const amount = typeof entry.amount === 'number' ? entry.amount : 0;
      if (entry.type === 'invest') {
        totalInvested += amount;
        const profit = typeof entry.total === 'number' ? entry.total : 0;
        totalProfit += profit;
      } else if (entry.type === 'profit') {
        totalProfit += amount;
      } else if (entry.type === 'withdraw') {
        totalWithdrawn += amount;
      }
    });

    const balance = (totalInvested + totalProfit) - totalWithdrawn;
    return { totalInvested, totalProfit, totalWithdrawn, balance };
  };

  const { totalInvested, totalProfit, totalWithdrawn, balance } = calculateTotals();

  // Auto-save logic
  useEffect(() => {
    setSaveStatus('Saving...');
    const timer = setTimeout(() => {
      const updatedMemo = {
        ...memo,
        totalInvest: totalInvested,
        totalProfit: totalProfit,
        totalWithdrawn: totalWithdrawn,
        balance: balance
      };
      try {
        localStorage.setItem(`note_memo_${memoId}`, JSON.stringify(updatedMemo));
      } catch (e) {}
      setSaveStatus('Saved');
    }, 500);

    return () => clearTimeout(timer);
  }, [memo, totalInvested, totalProfit, totalWithdrawn, balance, memoId]);

  const addEntry = () => {
    if (memo.status === 'completed') return;
    const newEntry: NoteEntry = {
      id: `entry_${Date.now()}`,
      serial: (memo.entries.length + 1).toString(),
      date: new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' }),
      name: '',
      description: '',
      type: 'invest',
      amount: '',
      profitPercent: '',
      total: ''
    };
    setMemo(prev => ({
      ...prev,
      entries: [...prev.entries, newEntry],
      updatedAt: new Date().toISOString()
    }));
    setTimeout(() => {
      focusNewTableRow('.memo-dark-table');
    }, 50);
  };

  const addWithdrawEntry = () => {
    if (memo.status === 'completed') return;
    const newEntry: NoteEntry = {
      id: `entry_${Date.now()}`,
      serial: (memo.entries.length + 1).toString(),
      date: new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' }),
      name: '',
      description: '',
      type: 'withdraw',
      amount: '',
      profitPercent: '',
      total: ''
    };
    setMemo(prev => ({
      ...prev,
      entries: [...prev.entries, newEntry],
      updatedAt: new Date().toISOString()
    }));
    setTimeout(() => {
      focusNewTableRow('.memo-dark-table');
    }, 50);
  };

  const updateEntry = (id: string, field: keyof NoteEntry, value: any) => {
    if (memo.status === 'completed') return;
    setMemo(prev => {
      const updatedEntries = prev.entries.map(entry => {
        if (entry.id === id) {
          const updated = { ...entry, [field]: value };
          if (field === 'amount' || field === 'profitPercent') {
            const amount = field === 'amount' ? (typeof value === 'number' ? value : 0) : (typeof entry.amount === 'number' ? entry.amount : 0);
            const percent = field === 'profitPercent' ? (typeof value === 'number' ? value : 0) : (typeof entry.profitPercent === 'number' ? entry.profitPercent : 0);

            if (updated.type === 'invest' && percent > 0 && amount > 0) {
              updated.total = Number(((amount * percent) / 100).toFixed(2));
            } else if (field === 'profitPercent' && value === '') {
              updated.total = '';
            }
          }
          return updated;
        }
        return entry;
      });
      return { ...prev, entries: updatedEntries, updatedAt: new Date().toISOString() };
    });
  };

  const deleteEntry = (id: string) => {
    if (memo.status === 'completed') return;
    setMemo(prev => ({
      ...prev,
      entries: prev.entries.filter(e => e.id !== id),
      updatedAt: new Date().toISOString()
    }));
  };

  const handleCompleteMemo = () => {
    const confirmMsg = language === 'bn' 
      ? 'আপনি কি নিশ্চিত যে এই নোট মেমোটি সম্পন্ন করতে চান?' 
      : 'Are you sure you want to complete this note memo?';
    if (!window.confirm(confirmMsg)) return;

    setMemo(prev => ({
      ...prev,
      status: 'completed',
      completedAt: Date.now()
    }));
  };

  const handleDownload = async () => {
    if (!memoRef.current) return;
    try {
      const element = memoRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#092115'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`note_memo_${memo.noteNumber || memo.title || memoId}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert(language === 'bn' ? 'পিডিএফ ডাউনলোডে সমস্যা হয়েছে।' : 'Failed to generate PDF.');
    }
  };

  const handleDownloadJpeg = async () => {
    if (!memoRef.current) return;
    try {
      const element = memoRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#092115'
      });
      await downloadCanvasAsJpeg(canvas, `note_memo_${memo.noteNumber || memo.title || memoId}.jpg`);
    } catch (error) {
      console.error('Error generating JPEG:', error);
      alert(language === 'bn' ? 'JPEG ডাউনলোডে সমস্যা হয়েছে।' : 'Failed to generate JPEG.');
    }
  };

  const typeColor = (type: string) => {
    if (type === 'invest') return '#72be44';
    if (type === 'profit') return '#64b5f6';
    return '#ff9800';
  };

  return (
    <div className="memo-screen">
      <div className="screen-header memo-action-bar" data-html2canvas-ignore>
        <button
          key="btn-back-note-memo"
          type="button"
          className="btn-icon"
          onClick={(e) => {
            e.stopPropagation();
            if (onBack) onBack();
            else onNavigate('note-list');
          }}
          title="Back"
        >
          <ChevronLeft size={24} />
        </button>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <h2>{language === 'bn' ? 'নোট মেমো' : 'Note Memo'}</h2>
          <span style={{ fontSize: '0.8rem', color: saveStatus === 'Saved' ? '#72be44' : '#fff', transition: 'color 0.3s' }}>
            {saveStatus === 'Saved' ? (language === 'bn' ? '✔ সেভ হয়েছে' : '✔ Saved') : (language === 'bn' ? 'সেভ হচ্ছে...' : 'Saving...')}
          </span>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
          <button className="btn-icon action-undo" onClick={undo} disabled={!canUndo} title="Undo" style={{ opacity: canUndo ? 1 : 0.4 }}>
            <Undo size={24} />
          </button>
          <button className="btn-icon action-redo" onClick={redo} disabled={!canRedo} title="Redo" style={{ opacity: canRedo ? 1 : 0.4 }}>
            <Redo size={24} />
          </button>
          <DownloadMenu
            onDownloadPdf={handleDownload}
            onDownloadJpeg={handleDownloadJpeg}
            language={language}
            title={language === 'bn' ? 'ডাউনলোড (PDF / JPEG)' : 'Download (PDF / JPEG)'}
          />
        </div>
      </div>

      <div className="memo-wrapper">
        <div className="memo-paper-dark" ref={memoRef}>

          <div className="memo-dark-header">
            <div className="memo-logo-area-dark">
              <div className="memo-logo-rect-dark">
                <img src="./see fish logo.png" alt="Logo" />
              </div>
              <h1>{t('memoHeaderTitle')}</h1>
            </div>
          </div>

          <div className="memo-dark-title">
            <h2 style={{ color: '#72be44' }}>{language === 'bn' ? 'নোট মেমো (খসড়া হিসাব)' : 'Note Memo (General)'}</h2>
          </div>

          <div className="memo-top-meta" style={{ alignItems: 'flex-start' }}>
            <div className="meta-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span className="memo-label-dark" style={{ width: '90px' }}>{language === 'bn' ? 'শিরোনাম/নাম: ' : 'Title/Name: '}</span>
                <input 
                  type="text"
                  className="supplier-input"
                  value={memo.title || ''}
                  onChange={e => setMemo(prev => ({ ...prev, title: e.target.value }))}
                  placeholder={language === 'bn' ? 'নোটের বিষয় বা নাম' : 'Note subject / name'}
                  style={{ width: '220px', padding: '4px 8px', fontSize: '1rem', fontWeight: 'bold' }}
                  disabled={memo.status === 'completed'}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span className="memo-label-dark" style={{ width: '90px' }}>{t('phoneLabel')}: </span>
                <input 
                  type="text"
                  className="supplier-input"
                  value={memo.phone || ''}
                  onChange={e => setMemo(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder={language === 'bn' ? 'মোবাইল (যদি থাকে)' : 'Phone (optional)'}
                  style={{ width: '220px', padding: '4px 8px', fontSize: '0.9rem' }}
                  disabled={memo.status === 'completed'}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span className="memo-label-dark" style={{ width: '90px' }}>{t('addressLabel')}: </span>
                <input 
                  type="text"
                  className="supplier-input"
                  value={memo.address || ''}
                  onChange={e => setMemo(prev => ({ ...prev, address: e.target.value }))}
                  placeholder={language === 'bn' ? 'ঠিকানা/মন্তব্য' : 'Address/Remarks'}
                  style={{ width: '220px', padding: '4px 8px', fontSize: '0.9rem' }}
                  disabled={memo.status === 'completed'}
                />
              </div>
            </div>
            
            <div className="meta-item right-align" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="memo-label-dark">{t('dateLabel')}: </span>
                  <input 
                    type="text" 
                    className="supplier-input" 
                    value={memo.date} 
                    onChange={e => setMemo(prev => ({ ...prev, date: e.target.value, isEdited: true }))}
                    style={{ background: 'transparent', border: 'none', color: '#fff', width: '130px', padding: '4px 8px', fontSize: '0.9rem', textAlign: 'right', outline: 'none' }}
                    disabled={memo.status === 'completed'}
                  />
                </div>
                {memo.updatedAt && (
                  <div style={{ fontSize: '0.75rem', color: '#ffb74d', marginTop: '2px' }}>
                    {language === 'bn' ? 'পরিবর্তিত তারিখ: ' : 'Updated: '}{memo.updatedAt}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <span className="memo-label-dark" style={{ fontSize: '0.85rem' }}>{language === 'bn' ? 'নোট নং: ' : 'Note No: '}</span>
                <input 
                  type="text" 
                  className="supplier-input" 
                  value={memo.noteNumber || ''} 
                  onChange={e => setMemo(prev => ({ ...prev, noteNumber: e.target.value }))}
                  placeholder="01"
                  style={{ width: '130px', padding: '4px 8px', fontSize: '0.9rem', textAlign: 'right' }}
                  disabled={memo.status === 'completed'}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <span className="memo-label-dark" style={{ fontSize: '0.85rem' }}>{language === 'bn' ? 'মোট লক্ষ্য/টাকা: ' : 'Target/Total: '}</span>
                <input 
                  type="text" 
                  className="supplier-input" 
                  value={memo.totalAmountText || ''} 
                  onChange={e => setMemo(prev => ({ ...prev, totalAmountText: e.target.value }))}
                  placeholder="0.00"
                  style={{ width: '130px', padding: '4px 8px', fontSize: '0.9rem', textAlign: 'right' }}
                  disabled={memo.status === 'completed'}
                />
              </div>
            </div>
          </div>

          <div className="table-responsive">
            <table className="memo-dark-table">
              <thead>
                <tr>
                  <th>{t('serial')}</th>
                  <th>{t('dateLabel')}</th>
                  <th>{language === 'bn' ? 'বিবরণ / নাম' : 'Description / Name'}</th>
                  <th>{t('typeCol')}</th>
                  <th>{language === 'bn' ? 'টাকা / পরিমাণ' : 'Amount'}</th>
                  <th>{language === 'bn' ? 'শতকরা %' : 'Percent %'}</th>
                  <th>{language === 'bn' ? 'মোট / লাভ' : 'Total / Profit'}</th>
                  <th>{language === 'bn' ? 'নোট / বিস্তারিত' : 'Remarks'}</th>
                  {memo.status !== 'completed' && <th data-html2canvas-ignore></th>}
                </tr>
              </thead>
              <tbody>
                {memo.entries.map((entry, index) => {
                  const isLastRow = index === memo.entries.length - 1;
                  const handleAdd = () => { if (memo.status !== 'completed') addEntry(); };

                  return (
                    <tr key={entry.id}>
                      <td data-label={t('serial')}>
                        <DebouncedInput 
                          value={entry.serial || ''} 
                          onChange={e => updateEntry(entry.id, 'serial', e.target.value)} 
                          onAddRow={handleAdd}
                          isLastRow={isLastRow}
                          style={{ width: '50px', fontSize: '0.85rem', textAlign: 'center' }} 
                          disabled={memo.status === 'completed'}
                        />
                      </td>
                      <td>
                        <DebouncedInput 
                          value={entry.date || ''} 
                          onChange={e => updateEntry(entry.id, 'date', e.target.value)} 
                          onAddRow={handleAdd}
                          isLastRow={isLastRow}
                          style={{ width: '100px', fontSize: '0.85rem' }} 
                          disabled={memo.status === 'completed'}
                        />
                      </td>
                      <td data-label={language === 'bn' ? 'বিবরণ / নাম' : 'Name'}>
                        <DebouncedInput 
                          value={entry.name || ''} 
                          onChange={e => updateEntry(entry.id, 'name', e.target.value)} 
                          onAddRow={handleAdd}
                          isLastRow={isLastRow}
                          placeholder={language === 'bn' ? 'নাম বা খাত' : 'Name / Sector'}
                          style={{ width: '120px' }}
                          disabled={memo.status === 'completed'}
                        />
                      </td>
                      <td data-label={t('typeCol')}>
                        <select
                          value={entry.type}
                          onChange={e => updateEntry(entry.id, 'type', e.target.value)}
                          style={{ padding: '4px 8px', borderRadius: '4px', border: 'none', background: typeColor(entry.type), color: '#fff', cursor: memo.status === 'completed' ? 'default' : 'pointer', fontWeight: 'bold', fontSize: '0.85rem' }}
                          disabled={memo.status === 'completed'}
                        >
                          <option value="invest">{language === 'bn' ? 'হিসাব / জমা' : 'Invest / Credit'}</option>
                          <option value="profit">{language === 'bn' ? 'লাভ / অতিরিক্ত' : 'Profit / Extra'}</option>
                          <option value="withdraw">{language === 'bn' ? 'খরচ / উত্তোলন' : 'Expense / Debit'}</option>
                        </select>
                      </td>
                      <td data-label={t('amountCol')} style={{ fontWeight: 'bold', color: typeColor(entry.type) }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {entry.type === 'withdraw' && <span style={{ color: '#ff9800', fontWeight: 'bold' }}>(-)</span>}
                          <MathInput
                            value={entry.amount}
                            onChange={e => updateEntry(entry.id, 'amount', parseMathOrNumber(e.target.value))}
                            onAddRow={handleAdd}
                            isLastRow={isLastRow}
                            placeholder="0.00"
                            style={{ color: typeColor(entry.type), width: '90px' }}
                            disabled={memo.status === 'completed'}
                          />
                        </div>
                      </td>
                      <td data-label={language === 'bn' ? 'শতকরা %' : 'Percent %'}>
                        {entry.type === 'invest' ? (
                          <MathInput
                            value={entry.profitPercent !== undefined ? entry.profitPercent : ''}
                            onChange={e => updateEntry(entry.id, 'profitPercent', parseMathOrNumber(e.target.value))}
                            onAddRow={handleAdd}
                            isLastRow={isLastRow}
                            placeholder="%"
                            style={{ width: '50px' }}
                            disabled={memo.status === 'completed'}
                          />
                        ) : (
                          <span style={{ color: '#888' }}>-</span>
                        )}
                      </td>
                      <td data-label={language === 'bn' ? 'মোট / লাভ' : 'Total'}>
                        {entry.type === 'withdraw' ? (
                          <span style={{ color: '#ff9800', fontWeight: 'bold' }}>-</span>
                        ) : (
                          <MathInput
                            value={entry.total}
                            onChange={e => updateEntry(entry.id, 'total', parseMathOrNumber(e.target.value))}
                            onAddRow={handleAdd}
                            isLastRow={isLastRow}
                            placeholder="0.00"
                            style={{ fontWeight: 'bold', width: '80px' }}
                            disabled={memo.status === 'completed' || (entry.type === 'invest' && !!entry.profitPercent)}
                          />
                        )}
                      </td>
                      <td data-label={language === 'bn' ? 'নোট / বিস্তারিত' : 'Details'}>
                        <DebouncedInput 
                          value={entry.description || ''} 
                          onChange={e => updateEntry(entry.id, 'description', e.target.value)} 
                          onAddRow={handleAdd}
                          isLastRow={isLastRow}
                          placeholder={language === 'bn' ? 'বিবরণ বা মন্তব্য' : 'Description'}
                          disabled={memo.status === 'completed'}
                        />
                      </td>
                      {memo.status !== 'completed' && (
                        <td data-label="" data-html2canvas-ignore>
                          <button className="btn-icon delete-btn" onClick={() => deleteEntry(entry.id)}>
                            <Trash2 size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ padding: '1rem 2rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            {memo.status !== 'completed' ? (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }} data-html2canvas-ignore>
                <button className="add-row-dark-btn" onClick={addEntry} style={{ margin: 0 }}>
                  <Plus size={16} /> {language === 'bn' ? 'নতুন লাইন যোগ করুন' : 'Add New Row'}
                </button>
                <button 
                  className="add-row-dark-btn" 
                  onClick={addWithdrawEntry} 
                  style={{ 
                    margin: 0, 
                    background: 'rgba(255, 152, 0, 0.2)', 
                    border: '1px solid #ff9800', 
                    color: '#ffb74d' 
                  }}
                >
                  <MinusCircle size={16} /> {language === 'bn' ? 'খরচ / উত্তোলন লাইন' : 'Add Expense / Debit'}
                </button>
              </div>
            ) : (
              <div>
                <span style={{ color: '#ff9800', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CheckCircle2 size={18} /> {language === 'bn' ? 'নোট মেমো সম্পন্ন' : 'Completed Note Memo'}
                </span>
                <span style={{ fontSize: '0.85rem', color: '#aaa', display: 'block', marginTop: '4px' }}>
                  {t('dateLabel')}: {memo.completedAt ? new Date(memo.completedAt).toLocaleDateString('bn-BD') : ''}
                </span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', minWidth: '240px', background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="memo-label-dark">{language === 'bn' ? 'মোট হিসাব/জমা:' : 'Total In / Credit:'}</span>
                <span style={{ fontWeight: 'bold', color: '#72be44' }}>৳{totalInvested.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="memo-label-dark">{language === 'bn' ? 'মোট লাভ/অতিরিক্ত:' : 'Total Profit:'}</span>
                <span style={{ fontWeight: 'bold', color: '#64b5f6' }}>৳{totalProfit.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="memo-label-dark">{language === 'bn' ? 'মোট খরচ/উত্তোলন:' : 'Total Expense/Out:'}</span>
                <span style={{ fontWeight: 'bold', color: '#ff9800' }}>৳{totalWithdrawn.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: '0.5rem' }}>
                <span className="memo-label-dark" style={{ fontWeight: 'bold' }}>{language === 'bn' ? 'বর্তমান ব্যালেন্স:' : 'Current Balance:'}</span>
                <span style={{ fontWeight: 'bold', fontSize: '1.2rem', color: balance >= 0 ? '#72be44' : '#ff5252' }}>৳{balance.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="memo-dark-footer">
            <MemoSignatureBox 
              label={language === 'bn' ? 'স্বাক্ষর (১)' : 'Signature (1)'}
              signatureData={memo.firstSignature}
              penColor="#72be44"
              disabled={memo.status === 'completed'}
              onSave={handleSaveFirstSig}
              onClear={handleClearFirstSig}
            />
            
            <MemoSignatureBox 
              label={language === 'bn' ? 'স্বাক্ষর (২)' : 'Signature (2)'}
              signatureData={memo.secondSignature}
              penColor="#64b5f6"
              disabled={memo.status === 'completed'}
              onSave={handleSaveSecondSig}
              onClear={handleClearSecondSig}
            />
          </div>

          {memo.status !== 'completed' && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem 0 2rem 0', width: '100%' }} data-html2canvas-ignore>
              <button 
                className="btn btn-primary" 
                onClick={handleCompleteMemo}
                style={{ background: '#ff9800', border: 'none', display: 'flex', alignItems: 'center', gap: '8px', padding: '0.8rem 1.5rem', fontSize: '1rem', borderRadius: '8px', cursor: 'pointer' }}
              >
                <CheckCircle2 size={18} /> {language === 'bn' ? 'মেমোটি সম্পন্ন করুন' : 'Complete Note Memo'}
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default NoteMemoScreen;
