import React, { useState, useEffect } from 'react';
import { type Screen } from '../App';
import { ChevronLeft, Plus, FileText, CheckCircle2, Calendar, Trash2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface NoteMemosListScreenProps {
  onNavigate: (screen: Screen) => void;
  onSelectMemo: (memoId: string) => void;
  onBack?: () => void;
}

const NoteMemosListScreen: React.FC<NoteMemosListScreenProps> = ({ onNavigate, onSelectMemo, onBack }) => {
  const [activeMemos, setActiveMemos] = useState<any[]>([]);
  const [completedMemos, setCompletedMemos] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const { language } = useLanguage();

  useEffect(() => {
    loadMemos();
    window.addEventListener('storage', loadMemos);
    return () => window.removeEventListener('storage', loadMemos);
  }, []);

  const loadMemos = () => {
    const memosListStr = localStorage.getItem('note_memos_list');
    if (memosListStr) {
      try {
        const memoIds: string[] = JSON.parse(memosListStr);
        const active: any[] = [];
        const completed: any[] = [];
        const validMemoIds: string[] = [];

        memoIds.forEach(id => {
          const memoStr = localStorage.getItem(`note_memo_${id}`);
          if (memoStr) {
            try {
              const memo = JSON.parse(memoStr);
              memo.id = id;
              if (memo.status === 'completed') {
                completed.push(memo);
              } else {
                active.push(memo);
              }
              validMemoIds.push(id);
            } catch (e) {}
          }
        });

        if (validMemoIds.length !== memoIds.length) {
          localStorage.setItem('note_memos_list', JSON.stringify(validMemoIds));
        }

        setActiveMemos(active);
        setCompletedMemos(completed.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0)));
      } catch (e) {}
    } else {
      setActiveMemos([]);
      setCompletedMemos([]);
    }
  };

  const handleAddMemo = () => {
    const newId = `note_${Date.now()}`;
    const memosListStr = localStorage.getItem('note_memos_list');
    const memosList = memosListStr ? JSON.parse(memosListStr) : [];

    memosList.unshift(newId);
    localStorage.setItem('note_memos_list', JSON.stringify(memosList));

    const initialMemo = {
      id: newId,
      title: '',
      noteNumber: '',
      date: new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' }),
      isEdited: false,
      entries: [
        {
          id: `entry_${Date.now()}_1`,
          serial: '১',
          date: new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'short', day: 'numeric' }),
          name: '',
          description: '',
          type: 'invest',
          amount: '',
          profitPercent: '',
          total: ''
        }
      ],
      status: 'active'
    };
    localStorage.setItem(`note_memo_${newId}`, JSON.stringify(initialMemo));
    window.dispatchEvent(new Event('storage'));

    onSelectMemo(newId);
  };

  const handleDeleteMemo = (e: React.MouseEvent, memoId: string) => {
    e.stopPropagation();
    const confirmMsg = language === 'bn' 
      ? 'আপনি কি নিশ্চিত যে এই নোট মেমোটি মুছে ফেলতে চান?' 
      : 'Are you sure you want to delete this note memo?';
    if (!window.confirm(confirmMsg)) return;

    localStorage.removeItem(`note_memo_${memoId}`);
    const memosListStr = localStorage.getItem('note_memos_list');
    if (memosListStr) {
      try {
        const memoIds: string[] = JSON.parse(memosListStr);
        const filtered = memoIds.filter(id => id !== memoId);
        localStorage.setItem('note_memos_list', JSON.stringify(filtered));
      } catch (e) {}
    }
    loadMemos();
    window.dispatchEvent(new Event('storage'));
  };

  const filterList = (list: any[]) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(m => 
      (m.title && m.title.toLowerCase().includes(q)) ||
      (m.noteNumber && m.noteNumber.toLowerCase().includes(q)) ||
      (m.date && m.date.toLowerCase().includes(q))
    );
  };

  const filteredActive = filterList(activeMemos);
  const filteredCompleted = filterList(completedMemos);

  return (
    <div className="investor-screen">
      <div className="screen-header">
        <button
          className="btn-icon"
          onClick={(e) => {
            e.stopPropagation();
            if (onBack) onBack();
            else onNavigate('dashboard');
          }}
          title="Back"
        >
          <ChevronLeft size={24} />
        </button>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <h2>{language === 'bn' ? 'নোট মেমোগুলো' : 'Note Memos'}</h2>
          <span style={{ fontSize: '0.85rem', color: '#aaa' }}>
            {language === 'bn' ? 'সাধারণ খসড়া ও স্বাধীন হিসাব' : 'General notes & scratchpad accounting'}
          </span>
        </div>
      </div>

      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="search-input"
            placeholder={language === 'bn' ? 'নোট মেমো খুঁজুন...' : 'Search note memos...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: 1, minWidth: '220px', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.3)', color: '#fff' }}
          />
          <button
            className="btn btn-primary"
            onClick={handleAddMemo}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.2rem', borderRadius: '8px' }}
          >
            <Plus size={18} /> {language === 'bn' ? 'নতুন নোট মেমো' : 'New Note Memo'}
          </button>
        </div>

        {/* Active Memos */}
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem', color: '#72be44', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} /> {language === 'bn' ? 'চলমান নোট মেমো' : 'Active Note Memos'} ({filteredActive.length})
          </h3>
          {filteredActive.length === 0 ? (
            <p style={{ color: '#888', fontStyle: 'italic', padding: '1rem 0' }}>
              {language === 'bn' ? 'কোনো চলমান নোট মেমো নেই। উপরে "+ নতুন নোট মেমো" বাটনে চাপ দিয়ে তৈরি করুন।' : 'No active note memos.'}
            </p>
          ) : (
            <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
              {filteredActive.map(memo => (
                <div
                  key={memo.id}
                  className="dashboard-card"
                  onClick={() => onSelectMemo(memo.id)}
                  style={{ cursor: 'pointer', padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', borderLeft: '4px solid #72be44', background: 'var(--card-bg, #0d2818)', position: 'relative' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <h4 style={{ margin: 0, color: '#fff', fontSize: '1.1rem' }}>
                      {memo.title || (language === 'bn' ? 'সাধারণ নোট' : 'General Note')}
                    </h4>
                    <button
                      className="btn-icon"
                      onClick={(e) => handleDeleteMemo(e, memo.id)}
                      title="Delete"
                      style={{ color: '#ff5252', padding: '4px' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {memo.noteNumber && (
                    <span style={{ fontSize: '0.85rem', color: '#ffb74d' }}>
                      {language === 'bn' ? 'নোট নং: ' : 'Note No: '}{memo.noteNumber}
                    </span>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: '#aaa' }}>
                    <Calendar size={14} /> {memo.date}
                  </div>

                  <div style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                    <span style={{ color: '#aaa' }}>{language === 'bn' ? 'অবশিষ্ট ব্যালেন্স:' : 'Balance:'}</span>
                    <span style={{ fontWeight: 'bold', color: (memo.balance || 0) >= 0 ? '#72be44' : '#ff5252' }}>
                      ৳{(memo.balance !== undefined ? memo.balance : 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Completed Memos */}
        {filteredCompleted.length > 0 && (
          <div>
            <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem', color: '#ff9800', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={18} /> {language === 'bn' ? 'সম্পন্ন নোট মেমো' : 'Completed Note Memos'} ({filteredCompleted.length})
            </h3>
            <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
              {filteredCompleted.map(memo => (
                <div
                  key={memo.id}
                  className="dashboard-card"
                  onClick={() => onSelectMemo(memo.id)}
                  style={{ cursor: 'pointer', padding: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', borderLeft: '4px solid #ff9800', background: 'var(--card-bg, #0d2818)', opacity: 0.85 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <h4 style={{ margin: 0, color: '#fff', fontSize: '1.1rem' }}>
                      {memo.title || (language === 'bn' ? 'সাধারণ নোট' : 'General Note')}
                    </h4>
                    <button
                      className="btn-icon"
                      onClick={(e) => handleDeleteMemo(e, memo.id)}
                      title="Delete"
                      style={{ color: '#ff5252', padding: '4px' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {memo.noteNumber && (
                    <span style={{ fontSize: '0.85rem', color: '#ffb74d' }}>
                      {language === 'bn' ? 'নোট নং: ' : 'Note No: '}{memo.noteNumber}
                    </span>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: '#aaa' }}>
                    <Calendar size={14} /> {memo.date}
                  </div>

                  <div style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                    <span style={{ color: '#aaa' }}>{language === 'bn' ? 'চূড়ান্ত ব্যালেন্স:' : 'Final Balance:'}</span>
                    <span style={{ fontWeight: 'bold', color: '#ffb74d' }}>
                      ৳{(memo.balance !== undefined ? memo.balance : 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NoteMemosListScreen;
