import { type SalesMemoGlobalItem } from './dueSyncUtils';
import { parseMemoMonthYear } from './dateUtils';

export interface FolderPaymentAllocation {
  memoId: string;
  memoName: string;
  amount: number;
}

export interface FolderPayment {
  id: string;
  amount: number;
  date: string; // DD-MM-YYYY
  time: string;
  note: string;
  timestamp: number;
  allocations: FolderPaymentAllocation[];
  isFromMemo?: boolean;
  rawMemoId?: string;
  rawPaymentId?: string;
}

const cleanMemoId = (memoId: string): string =>
  String(memoId).replace(/^sales_memo_/, '').replace(/^due_memo_/, '').trim();

const updateMemoStorageKeys = (
  memoId: string,
  updater: (targetObj: any, rootObj: any) => void
) => {
  const cleanId = cleanMemoId(memoId);
  const keysToUpdate: string[] = [`sales_memo_${cleanId}`, `due_memo_${cleanId}`];

  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('sales_memo_lot_') && k.endsWith(`_memo_${cleanId}`)) {
      keysToUpdate.push(k);
    }
  }

  const uniqueKeys = Array.from(new Set(keysToUpdate));
  uniqueKeys.forEach(key => {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const target = parsed.memoState ? parsed.memoState : parsed;
      updater(target, parsed);
      parsed.lastModified = Date.now();
      if (parsed.memoState) {
        parsed.memoState.lastModified = Date.now();
      }
      localStorage.setItem(key, JSON.stringify(parsed));
    } catch (e) {}
  });
};

const applyPaymentToMemo = (
  memoId: string,
  paymentEntry: {
    id: string;
    amount: number;
    date: string;
    time: string;
    note: string;
    folderPaymentId: string;
  }
) => {
  updateMemoStorageKeys(memoId, (target, root) => {
    const existingPaid = Number(target.paidAmount ?? root.paidAmount ?? target.deposit ?? root.deposit ?? 0) || 0;
    let payments: any[] = Array.isArray(target.payments) ? [...target.payments] : [];

    // Preserve legacy paidAmount as 1st Payment if payments array didn't exist yet
    if (payments.length === 0 && existingPaid > 0) {
      payments.push({
        id: `pay_init_${cleanMemoId(memoId)}`,
        amount: existingPaid,
        date: target.customDate || paymentEntry.date,
        time: target.createdAtTime || paymentEntry.time,
        note: '১ম জমা'
      });
    }

    payments.push(paymentEntry);
    const newTotalPaid = Math.round(payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100) / 100;

    target.payments = payments;
    target.paidAmount = newTotalPaid;
    root.paidAmount = newTotalPaid;
    if (target.deposit !== undefined || root.deposit !== undefined) {
      target.deposit = newTotalPaid;
      root.deposit = newTotalPaid;
    }
  });
};

/**
 * Sorts folder memos oldest-first (FIFO) by date timestamp, then memo name/id.
 */
export const sortFolderMemosFIFO = (folderMemos: SalesMemoGlobalItem[]): SalesMemoGlobalItem[] => {
  return [...folderMemos].sort((a, b) => {
    if (a.timestamp !== b.timestamp) {
      return a.timestamp - b.timestamp;
    }
    const nameCmp = (a.name || '').localeCompare(b.name || '', undefined, { numeric: true });
    if (nameCmp !== 0) return nameCmp;
    const numA = Number(a.id);
    const numB = Number(b.id);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
  });
};

/**
 * Previews how a lump-sum folder payment will be distributed across due memos (FIFO).
 */
export const previewFolderPaymentDistribution = (
  folderMemos: SalesMemoGlobalItem[],
  amount: number
): FolderPaymentAllocation[] => {
  if (!amount || amount <= 0) return [];
  const dueMemos = sortFolderMemosFIFO(folderMemos.filter(m => m.dueAmount > 0.005));
  let remaining = Math.round(amount * 100) / 100;
  const allocations: FolderPaymentAllocation[] = [];

  for (const memo of dueMemos) {
    if (remaining <= 0.005) break;
    const alloc = Math.round(Math.min(remaining, memo.dueAmount) * 100) / 100;
    if (alloc > 0) {
      allocations.push({
        memoId: memo.id,
        memoName: memo.name || `#${memo.id}`,
        amount: alloc
      });
      remaining = Math.round((remaining - alloc) * 100) / 100;
    }
  }

  if (remaining > 0.005 && folderMemos.length > 0) {
    const newest = [...folderMemos].sort((a, b) => b.timestamp - a.timestamp)[0];
    const existing = allocations.find(a => a.memoId === newest.id);
    if (existing) {
      existing.amount = Math.round((existing.amount + remaining) * 100) / 100;
    } else {
      allocations.push({
        memoId: newest.id,
        memoName: newest.name || `#${newest.id}`,
        amount: remaining
      });
    }
  }

  return allocations;
};

/**
 * Distributes a folder-level payment across due memos in FIFO order and updates their localStorage records.
 */
export const distributeFolderPayment = (
  folderMemos: SalesMemoGlobalItem[],
  amount: number,
  formattedDate: string,
  time: string,
  note: string
): FolderPayment => {
  const folderPaymentId = `fp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const allocations = previewFolderPaymentDistribution(folderMemos, amount);
  const memoNote = note.trim() ? `${note.trim()} (ফোল্ডার জমা)` : 'ফোল্ডার জমা';

  allocations.forEach(alloc => {
    applyPaymentToMemo(alloc.memoId, {
      id: `fpay_${folderPaymentId}_${cleanMemoId(alloc.memoId)}`,
      amount: alloc.amount,
      date: formattedDate,
      time,
      note: memoNote,
      folderPaymentId
    });
  });

  window.dispatchEvent(new Event('storage'));

  return {
    id: folderPaymentId,
    amount: Math.round(amount * 100) / 100,
    date: formattedDate,
    time,
    note: note.trim(),
    timestamp: Date.now(),
    allocations
  };
};

/**
 * Reverts a previously distributed folder payment (or direct memo payment) from all affected memos.
 */
export const revertFolderPayment = (folderPayment: FolderPayment) => {
  if (folderPayment.isFromMemo && folderPayment.rawMemoId) {
    updateMemoStorageKeys(folderPayment.rawMemoId, (target, root) => {
      if (folderPayment.rawPaymentId && Array.isArray(target.payments)) {
        const filtered = target.payments.filter((p: any) => p.id !== folderPayment.rawPaymentId);
        const newTotalPaid = Math.round(
          filtered.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0) * 100
        ) / 100;
        target.payments = filtered;
        target.paidAmount = newTotalPaid;
        root.paidAmount = newTotalPaid;
        if (target.deposit !== undefined || root.deposit !== undefined) {
          target.deposit = newTotalPaid;
          root.deposit = newTotalPaid;
        }
      } else {
        target.payments = [];
        target.paidAmount = 0;
        root.paidAmount = 0;
        if (target.deposit !== undefined || root.deposit !== undefined) {
          target.deposit = 0;
          root.deposit = 0;
        }
      }
    });
    window.dispatchEvent(new Event('storage'));
    return;
  }

  folderPayment.allocations.forEach(alloc => {
    const cleanId = cleanMemoId(alloc.memoId);
    const targetPayId = `fpay_${folderPayment.id}_${cleanId}`;

    updateMemoStorageKeys(alloc.memoId, (target, root) => {
      if (!Array.isArray(target.payments)) return;
      const filtered = target.payments.filter(
        (p: any) => p.id !== targetPayId && p.folderPaymentId !== folderPayment.id
      );
      if (filtered.length !== target.payments.length) {
        const newTotalPaid = Math.round(
          filtered.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0) * 100
        ) / 100;
        target.payments = filtered;
        target.paidAmount = newTotalPaid;
        root.paidAmount = newTotalPaid;
        if (target.deposit !== undefined || root.deposit !== undefined) {
          target.deposit = newTotalPaid;
          root.deposit = newTotalPaid;
        }
      }
    });
  });

  window.dispatchEvent(new Event('storage'));
};

const parsePaymentTimestamp = (dateStr: string | undefined, fallbackTs: number): number => {
  if (!dateStr) return fallbackTs;
  const parsed = parseMemoMonthYear(dateStr, fallbackTs);
  if (parsed.year && parsed.month) {
    return new Date(parsed.year, parsed.month - 1, parsed.day || 1).getTime();
  }
  return fallbackTs;
};

/**
 * Combines folder-level payments with existing direct payments inside the folder's memos
 * (without double-counting payments that were distributed from the folder level).
 */
export const getCombinedFolderPayments = (
  folderMemos: SalesMemoGlobalItem[],
  folderPayments: FolderPayment[] = []
): FolderPayment[] => {
  const knownIds = new Set(folderPayments.map(p => p.id));
  const memoDirectPayments: FolderPayment[] = [];

  folderMemos.forEach(memo => {
    const cleanId = cleanMemoId(memo.id);
    let raw: any = null;
    try {
      const key =
        (memo.sourceKey && localStorage.getItem(memo.sourceKey) ? memo.sourceKey : null) ||
        (localStorage.getItem(`sales_memo_${cleanId}`) ? `sales_memo_${cleanId}` : null) ||
        (localStorage.getItem(`due_memo_${cleanId}`) ? `due_memo_${cleanId}` : null);
      if (key) {
        raw = JSON.parse(localStorage.getItem(key) || '{}');
      }
    } catch (e) {}

    const target = raw?.memoState || raw || {};
    const paymentsArr: any[] = Array.isArray(target.payments) ? target.payments : [];

    if (paymentsArr.length > 0) {
      paymentsArr.forEach((p: any, idx: number) => {
        const amt = Number(p.amount) || 0;
        if (amt <= 0) return;

        // Skip if this payment already belongs to a recorded folderPayment
        const pId = String(p.id || '');
        const belongsToFolder =
          (p.folderPaymentId && knownIds.has(p.folderPaymentId)) ||
          Array.from(knownIds).some(fid => pId.startsWith(`fpay_${fid}_`));
        if (belongsToFolder) return;

        const pDate = p.date || memo.dateStr || '';
        const ts = parsePaymentTimestamp(pDate, memo.timestamp);
        memoDirectPayments.push({
          id: `mpay_${cleanId}_${pId || idx}`,
          amount: Math.round(amt * 100) / 100,
          date: pDate,
          time: p.time || memo.timeStr || '',
          note: p.note || '',
          timestamp: ts,
          allocations: [
            {
              memoId: memo.id,
              memoName: memo.name || `#${memo.id}`,
              amount: Math.round(amt * 100) / 100
            }
          ],
          isFromMemo: true,
          rawMemoId: memo.id,
          rawPaymentId: p.id
        });
      });
    } else if ((memo.paidAmount || 0) > 0) {
      const amt = Math.round(memo.paidAmount * 100) / 100;
      memoDirectPayments.push({
        id: `mpay_legacy_${cleanId}`,
        amount: amt,
        date: memo.dateStr || '',
        time: memo.timeStr || '',
        note: 'পূর্বের জমা',
        timestamp: memo.timestamp || 0,
        allocations: [
          {
            memoId: memo.id,
            memoName: memo.name || `#${memo.id}`,
            amount: amt
          }
        ],
        isFromMemo: true,
        rawMemoId: memo.id
      });
    }
  });

  return [...folderPayments, ...memoDirectPayments].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
};
