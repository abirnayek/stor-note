import React, { useState, useMemo } from 'react';
import { X, Plus, Trash2, Calendar, History, CheckCircle2 } from 'lucide-react';
import { type SalesMemoGlobalItem } from '../utils/dueSyncUtils';
import {
  type FolderPayment,
  previewFolderPaymentDistribution
} from '../utils/folderPaymentUtils';
import { parseMathOrNumber } from './MathInput';

interface FolderPaymentModalProps {
  isOpen: boolean;
  initialTab?: 'pay' | 'history';
  folderName: string;
  folderMemos: SalesMemoGlobalItem[];
  totalDue: number;
  totalPaid: number;
  payments: FolderPayment[];
  language: 'bn' | 'en';
  onClose: () => void;
  onSavePayment: (amount: number, formattedDate: string, time: string, note: string) => void;
  onDeletePayment: (payment: FolderPayment) => void;
}

const getTodayIso = (): string => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatIsoToDisplay = (iso: string): string => {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return iso;
};

export const FolderPaymentModal: React.FC<FolderPaymentModalProps> = ({
  isOpen,
  initialTab = 'pay',
  folderName,
  folderMemos,
  totalDue,
  totalPaid,
  payments,
  language,
  onClose,
  onSavePayment,
  onDeletePayment
}) => {
  const [activeTab, setActiveTab] = useState<'pay' | 'history'>(initialTab);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(getTodayIso);
  const [payNote, setPayNote] = useState<string>('');

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setPayAmount('');
      setPayDate(getTodayIso());
      setPayNote('');
    }
  }, [isOpen, initialTab]);

  const parsedAmount = useMemo(() => {
    const val = parseMathOrNumber(payAmount);
    return typeof val === 'number' && val > 0 ? val : 0;
  }, [payAmount]);

  const previewAllocations = useMemo(() => {
    return previewFolderPaymentDistribution(folderMemos, parsedAmount);
  }, [folderMemos, parsedAmount]);

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (parsedAmount <= 0) {
      alert(language === 'bn' ? 'দয়া করে সঠিক জমার পরিমাণ লিখুন।' : 'Please enter a valid payment amount.');
      return;
    }
    const formattedDate = formatIsoToDisplay(payDate) || formatIsoToDisplay(getTodayIso());
    const currentTime = new Date().toLocaleTimeString(language === 'bn' ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    onSavePayment(parsedAmount, formattedDate, currentTime, payNote);
    setPayAmount('');
    setPayNote('');
  };

  const sortedHistory = [...payments].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  return (
    <div
      className="modal-overlay"
      style={{ zIndex: 9999, padding: '1rem' }}
      onClick={onClose}
    >
      <div
        className="modal-content"
        style={{
          maxWidth: '520px',
          width: '100%',
          background: '#072216',
          border: '1px solid rgba(52, 211, 153, 0.35)',
          borderRadius: '14px',
          padding: '1.25rem',
          maxHeight: '90vh',
          overflowY: 'auto'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
          <div>
            <h3 style={{ margin: 0, color: '#fff', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#34d399' }}>৳</span>
              {folderName} — {language === 'bn' ? 'ফোল্ডার জমা ও কিস্তি' : 'Folder Deposit & History'}
            </h3>
            <div style={{ fontSize: '0.78rem', color: '#aaa', marginTop: '2px' }}>
              {language === 'bn'
                ? `মোট জমা: ৳${totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} • মোট বাকি: ৳${totalDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : `Total Paid: ৳${totalPaid.toFixed(2)} • Total Due: ৳${totalDue.toFixed(2)}`}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#aaa', cursor: 'pointer', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', background: 'rgba(0,0,0,0.25)', padding: '4px', borderRadius: '8px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('pay')}
            style={{
              flex: 1,
              padding: '0.5rem',
              borderRadius: '6px',
              border: 'none',
              background: activeTab === 'pay' ? '#10b981' : 'transparent',
              color: activeTab === 'pay' ? '#fff' : '#cbd5e1',
              fontWeight: 'bold',
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Plus size={15} />
            {language === 'bn' ? 'নতুন জমা দিন' : 'Add Payment'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            style={{
              flex: 1,
              padding: '0.5rem',
              borderRadius: '6px',
              border: 'none',
              background: activeTab === 'history' ? '#3b82f6' : 'transparent',
              color: activeTab === 'history' ? '#fff' : '#cbd5e1',
              fontWeight: 'bold',
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <History size={15} />
            {language === 'bn' ? `জমার ইতিহাস (${payments.length})` : `History (${payments.length})`}
          </button>
        </div>

        {activeTab === 'pay' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {/* Amount */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                {language === 'bn' ? 'জমার পরিমাণ (টাকা):' : 'Payment Amount (Tk):'} <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                autoFocus
                style={{
                  width: '100%',
                  padding: '0.6rem 0.8rem',
                  background: 'rgba(0, 0, 0, 0.4)',
                  border: '1px solid rgba(52, 211, 153, 0.5)',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '1.15rem',
                  fontWeight: 'bold',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
                placeholder="0.00"
                value={payAmount}
                onChange={e => setPayAmount(e.target.value)}
              />
              {totalDue > 0 && (
                <button
                  type="button"
                  onClick={() => setPayAmount(totalDue.toFixed(2))}
                  style={{
                    background: 'rgba(255, 152, 0, 0.15)',
                    border: '1px solid rgba(255, 152, 0, 0.4)',
                    borderRadius: '4px',
                    color: '#ffb74d',
                    fontSize: '0.74rem',
                    padding: '3px 8px',
                    marginTop: '6px',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  {language === 'bn'
                    ? `সম্পূর্ণ বকেয়া পরিশোধ (৳ ${totalDue.toFixed(2)})`
                    : `Full Due Pay (Tk ${totalDue.toFixed(2)})`}
                </button>
              )}
            </div>

            {/* Date */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 600 }}>
                  {language === 'bn' ? 'জমার তারিখ:' : 'Payment Date:'}
                </label>
                <button
                  type="button"
                  onClick={() => setPayDate(getTodayIso())}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#34d399',
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                    fontWeight: 600,
                    textDecoration: 'underline'
                  }}
                >
                  {language === 'bn' ? 'আজকের তারিখ' : 'Today'}
                </button>
              </div>
              <input
                type="date"
                style={{
                  width: '100%',
                  padding: '0.55rem 0.8rem',
                  background: 'rgba(0, 0, 0, 0.4)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
                value={payDate}
                onChange={e => setPayDate(e.target.value)}
              />
            </div>

            {/* Method / Note */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '4px', fontWeight: 600 }}>
                {language === 'bn' ? 'পরিশোধের মাধ্যম / মন্তব্য:' : 'Payment Method / Note:'}
              </label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                {['ক্যাশ', 'বিকাশ', 'নগদ', 'ব্যাংক', 'রকেট'].map(chip => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setPayNote(chip)}
                    style={{
                      background: payNote === chip ? 'rgba(52, 211, 153, 0.3)' : 'rgba(255, 255, 255, 0.08)',
                      border: payNote === chip ? '1px solid #34d399' : '1px solid rgba(255, 255, 255, 0.15)',
                      borderRadius: '12px',
                      color: payNote === chip ? '#34d399' : '#cbd5e1',
                      padding: '2px 10px',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      fontWeight: 600
                    }}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                style={{
                  width: '100%',
                  padding: '0.55rem 0.8rem',
                  background: 'rgba(0, 0, 0, 0.4)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
                placeholder={language === 'bn' ? 'যেমন: ক্যাশ, বিকাশ বা মন্তব্য...' : 'e.g. Cash, bKash or note...'}
                value={payNote}
                onChange={e => setPayNote(e.target.value)}
              />
            </div>

            {/* Live Auto-Distribution Preview */}
            {previewAllocations.length > 0 && (
              <div style={{
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '8px',
                padding: '0.7rem 0.85rem'
              }}>
                <div style={{ fontSize: '0.76rem', color: '#6ee7b7', fontWeight: 'bold', marginBottom: '6px' }}>
                  {language === 'bn'
                    ? 'অটো-ডিস্ট্রিবিউশন প্রিভিউ (পুরনো মেমো অনুযায়ী আগে জমা হবে):'
                    : 'Auto-Distribution Preview (Oldest due memos first):'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {previewAllocations.map(alloc => (
                    <div key={alloc.memoId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#e2e8f0' }}>
                      <span>• {alloc.memoName}</span>
                      <span style={{ color: '#34d399', fontWeight: 'bold' }}>+ ৳ {alloc.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                {language === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmit}
                style={{ background: '#10b981', borderColor: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <CheckCircle2 size={16} />
                {language === 'bn' ? 'জমা সেভ ও মেমোতে ভাগ করুন' : 'Save & Distribute'}
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {sortedHistory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#888', fontSize: '0.9rem' }}>
                {language === 'bn'
                  ? 'এই ফোল্ডারে এখনো কোনো ফোল্ডার-জমা রেকর্ড করা হয়নি।'
                  : 'No folder deposits recorded yet.'}
              </div>
            ) : (
              sortedHistory.map(p => (
                <div
                  key={p.id}
                  style={{
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(52, 211, 153, 0.25)',
                    borderRadius: '10px',
                    padding: '0.8rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: '#34d399' }}>
                          ৳ {p.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span style={{
                          fontSize: '0.68rem',
                          padding: '1px 7px',
                          borderRadius: '10px',
                          fontWeight: 'bold',
                          background: p.isFromMemo ? 'rgba(96, 165, 250, 0.18)' : 'rgba(16, 185, 129, 0.2)',
                          color: p.isFromMemo ? '#93c5fd' : '#6ee7b7',
                          border: p.isFromMemo ? '1px solid rgba(96, 165, 250, 0.35)' : '1px solid rgba(16, 185, 129, 0.35)'
                        }}>
                          {p.isFromMemo
                            ? (language === 'bn' ? 'মেমো জমা' : 'Memo Pay')
                            : (language === 'bn' ? 'ফোল্ডার জমা' : 'Folder Pay')}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                        <Calendar size={12} opacity={0.7} />
                        <span>{p.date}</span>
                        {p.time && <span style={{ color: '#94a3b8' }}>({p.time})</span>}
                        {p.note && (
                          <span style={{ background: 'rgba(52, 211, 153, 0.15)', color: '#6ee7b7', padding: '1px 6px', borderRadius: '6px', fontSize: '0.72rem' }}>
                            {p.note}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-icon delete-btn"
                      title={language === 'bn' ? 'জমা মুছুন ও মেমো থেকে ফেরত নিন' : 'Delete & Revert'}
                      onClick={() => {
                        const msg = language === 'bn'
                          ? `৳${p.amount.toFixed(2)} (${p.date}) জমাটি মুছে ফেলতে চান?\nসংশ্লিষ্ট মেমোগুলো থেকেও এই জমার টাকা কমে যাবে।`
                          : `Delete ৳${p.amount.toFixed(2)} (${p.date})? This will revert the distributed amounts from the memos.`;
                        if (window.confirm(msg)) {
                          onDeletePayment(p);
                        }
                      }}
                      style={{ color: '#ff5252', padding: '4px' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {p.allocations && p.allocations.length > 0 && (
                    <div style={{ marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginBottom: '2px' }}>
                        {language === 'bn' ? 'যে মেমোগুলোতে জমা বণ্টিত হয়েছে:' : 'Distributed to memos:'}
                      </div>
                      {p.allocations.map((alloc, idx) => (
                        <div key={`${alloc.memoId}_${idx}`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#e2e8f0' }}>
                          <span>↳ {alloc.memoName}</span>
                          <span style={{ color: '#a7f3d0', fontWeight: 600 }}>৳ {alloc.amount.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
