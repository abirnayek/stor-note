import { isMemoDeleted, isPurchaseLotDeleted } from './syncEngine';
import { getMemoExactTimestamp, parseMemoMonthYear } from './dateUtils';

export interface FishStockItem {
  id: string;
  serialNo: number;
  name: string;
  purchasedKg: number;
  soldKg: number;
  remainingKg: number;
  buyRate: number;
  effectiveCostRate?: number;
  remainingStockValue?: number;
  unit: string;
  status: 'in_stock' | 'low_stock' | 'out_of_stock';
  oversoldKg?: number;
}

export interface LotStockSummary {
  lotNumber: number;
  supplierName: string;
  date: string;
  totalPurchasedKg: number;
  totalSoldKg: number;
  totalRemainingKg: number;
  totalOversoldKg?: number;
  costPercent?: number;
  totalRemainingValue?: number;
  items: FishStockItem[];
}

/**
 * Helper to check if a sales memo is strictly before a purchase lot's creation date.
 * If true, the sales memo must NEVER deduct from this purchase lot.
 */
export const isMemoBeforeLot = (memo: { timestamp?: number; date?: string; time?: string }, lot: { timestamp?: number; date?: string }): boolean => {
  const memoTs = memo.timestamp || 0;
  const lotTs = lot.timestamp || 0;

  // 1. Direct timestamp check with 12-hour grace period for same-day timezone / time differences
  if (memoTs > 0 && lotTs > 0) {
    if (memoTs < (lotTs - 12 * 60 * 60 * 1000)) {
      return true; // Sales memo happened before the lot was created
    }
  }

  // 2. Strict calendar month/year comparison to prevent cross-month leakage (e.g. October sale vs November lot)
  if (memo.date && lot.date) {
    const memoParsed = parseMemoMonthYear(memo.date, memoTs);
    const lotParsed = parseMemoMonthYear(lot.date, lotTs);

    if (memoParsed.year && lotParsed.year) {
      if (memoParsed.year < lotParsed.year) return true;
      if (memoParsed.year === lotParsed.year) {
        if (memoParsed.month < lotParsed.month) return true;
        // Same year and same month: if days are present and memo day is at least 1 full day before lot day
        if (memoParsed.month === lotParsed.month && memoParsed.day && lotParsed.day) {
          if (memoParsed.day < lotParsed.day) return true;
        }
      }
    }
  }

  return false;
};
export const normalizeLotNumber = (lot: any): number | null => {
  if (lot === null || lot === undefined || lot === '') return null;
  const num = parseInt(String(lot), 10);
  return !isNaN(num) && num > 0 ? num : null;
};

export const normalizeFishKey = (name: string): string => {
  return (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]/g, '');
};

/**
 * Intelligent fish matching supporting aliases, Bengali transliterations, and seafood types
 */
export const matchesFish = (soldName: string, purchaseName: string): boolean => {
  const s = (soldName || '').trim().toLowerCase();
  const p = (purchaseName || '').trim().toLowerCase();
  if (!s || !p) return false;

  // 1. Exact string match
  if (s === p) return true;

  const sNorm = normalizeFishKey(s);
  const pNorm = normalizeFishKey(p);
  if (sNorm === pNorm) return true;

  // Check Jhatka (জাটকা) distinction
  const isJhatkaS = sNorm.includes('jhatka') || sNorm.includes('zatka') || sNorm.includes('jatka') || s.includes('জাটকা');
  const isJhatkaP = pNorm.includes('jhatka') || pNorm.includes('zatka') || pNorm.includes('jatka') || p.includes('জাটকা');
  if (isJhatkaS !== isJhatkaP) return false;

  // Size/number digits distinction (e.g. 4-5 vs 2 vs 1)
  const sDigits = (s.match(/\d+[\-\/]?\d*/g) || []).join('');
  const pDigits = (p.match(/\d+[\-\/]?\d*/g) || []).join('');
  if (sDigits && pDigits && sDigits !== pDigits) return false;
  if ((sDigits && !pDigits) || (!sDigits && pDigits)) {
    // If one specifies size/grade and the other does not, they are distinct grades
    if (sNorm.includes('elish') || pNorm.includes('elish') || sNorm.includes('tuna') || pNorm.includes('tuna') || sNorm.includes('koral') || pNorm.includes('koral')) {
      return false;
    }
  }

  // 2. Specific seafood aliases & root synonyms
  // Elish (ইলিশ)
  const isElishS = sNorm.includes('elish') || sNorm.includes('ilish') || sNorm.includes('hilsha') || sNorm.includes('hilsa') || s.includes('ইলিশ');
  const isElishP = pNorm.includes('elish') || pNorm.includes('ilish') || pNorm.includes('hilsha') || pNorm.includes('hilsa') || p.includes('ইলিশ');
  if (isElishS && isElishP) {
    if (isJhatkaS && isJhatkaP) return true;
    if (!isJhatkaS && !isJhatkaP && sDigits === pDigits) return true;
    return false;
  }

  // Blue swimmer crab (blue swem / blur kakra / kakra blue / blue swimmer)
  const isBlueCrabS = (sNorm.includes('blue') || sNorm.includes('blur')) && (sNorm.includes('kakra') || sNorm.includes('swem') || sNorm.includes('crab'));
  const isBlueCrabP = (pNorm.includes('blue') || pNorm.includes('blur')) || (pNorm.includes('swem'));
  if (isBlueCrabS && isBlueCrabP) return true;

  // Bele / Bayla (বেলে / বায়লা)
  const isBaylaS = sNorm.includes('bele') || sNorm.includes('bayla') || sNorm.includes('baela');
  const isBaylaP = pNorm.includes('bele') || pNorm.includes('bayla') || pNorm.includes('baela');
  if (isBaylaS && isBaylaP) return true;

  // Rupchanda / Rupchada (রূপচাঁদা / rupchda)
  const isRupS = sNorm.includes('rup') && (sNorm.includes('chad') || sNorm.includes('chd'));
  const isRupP = pNorm.includes('rup') && (pNorm.includes('chad') || pNorm.includes('chd'));
  if (isRupS && isRupP) return true;

  // Kalo Chada (কালো চাঁদা)
  const isKaloS = sNorm.includes('kalo') && (sNorm.includes('chad') || sNorm.includes('chd'));
  const isKaloP = pNorm.includes('kalo') && (pNorm.includes('chad') || pNorm.includes('chd'));
  if (isKaloS && isKaloP) return true;

  // General Crab / Kakra
  const isKakraS = sNorm.includes('kakra') || sNorm.includes('crab');
  const isKakraP = pNorm.includes('kakra') || pNorm.includes('crab');
  if (isKakraS && isKakraP && !isBlueCrabS && !isBlueCrabP) {
    // Specific crab varieties/grades must match each other (e.g. kalo, boro, choto, mad, cook, bali, redy, lal)
    const crabQualifiers = ['kalo', 'boro', 'choto', 'mad', 'cook', 'bali', 'redy', 'lal'];
    const sQuals = crabQualifiers.filter(q => sNorm.includes(q));
    const pQuals = crabQualifiers.filter(q => pNorm.includes(q));

    // If either has specific variety tags, require all present tags to match
    if (sQuals.length > 0 || pQuals.length > 0) {
      const match = sQuals.every(q => pQuals.includes(q)) && pQuals.every(q => sQuals.includes(q));
      if (!match) return false;
    }
    return true;
  }

  // Koral: Koy Koral vs Datina Koral
  if (sNorm.includes('koy') && sNorm.includes('koral') && pNorm.includes('koy') && pNorm.includes('koral')) return true;
  if (sNorm.includes('datina') && sNorm.includes('koral') && pNorm.includes('datina') && pNorm.includes('koral')) return true;
  if (sNorm.includes('koral') && !sNorm.includes('datina') && pNorm.includes('koy') && pNorm.includes('koral')) return true;

  // Poya: Lal Poya Choto vs Lalpoya vs Poya / Sada Poya
  const isLalPoyaS = (sNorm.includes('lal') && sNorm.includes('poya')) || sNorm.includes('lalpoya');
  const isLalPoyaP = (pNorm.includes('lal') && pNorm.includes('poya')) || pNorm.includes('lalpoya');
  if (isLalPoyaS && isLalPoyaP) return true;
  const isGeneralPoyaS = sNorm.includes('poya') && !isLalPoyaS;
  const isGeneralPoyaP = pNorm.includes('poya') && !isLalPoyaP;
  if (isGeneralPoyaS && isGeneralPoyaP) return true;
  if (sNorm.includes('poya') && pNorm.includes('poya')) return true;

  // Chingri: Chingri Desi vs Chingri general (bagda, golda)
  const isDesiS = sNorm.includes('desi') && sNorm.includes('chingri');
  const isDesiP = pNorm.includes('desi') && pNorm.includes('chingri');
  if (isDesiS && isDesiP) return true;
  const isChingriS = sNorm.includes('chingri') || sNorm.includes('bagda') || sNorm.includes('golda');
  const isChingriP = pNorm.includes('chingri') || pNorm.includes('bagda') || pNorm.includes('golda');
  if (isChingriS && isChingriP) return true;

  // Tuna
  if (sNorm.includes('tuna') && pNorm.includes('tuna')) {
    if (sDigits === pDigits) return true;
    return false;
  }

  // Surma
  if (sNorm.includes('surma') && pNorm.includes('surma')) return true;

  // Loytta
  if (sNorm.includes('loytta') && pNorm.includes('loytta')) return true;

  // Octopus / Oqtopas
  if ((sNorm.includes('octo') || sNorm.includes('oqto')) && (pNorm.includes('octo') || pNorm.includes('oqto'))) return true;

  // Kapila / Kapila bayam
  if (sNorm.includes('kapila') && pNorm.includes('kapila')) return true;

  // Sada bata
  if (sNorm.includes('bata') && pNorm.includes('bata')) return true;

  // Chela
  if (sNorm.includes('chela') && pNorm.includes('chela')) return true;

  // Kata
  if (sNorm.includes('kata') && pNorm.includes('kata')) return true;

  // Mix
  if (sNorm.includes('mix') && pNorm.includes('mix')) return true;

  // Squid / Qatl
  if ((sNorm.includes('squi') || sNorm.includes('qatl')) && (pNorm.includes('squi') || pNorm.includes('qatl'))) return true;

  // Word token matching: only if all meaningful words match
  const sWords = s.split(/[\s\-_,\.\/]+/).filter(w => w.length >= 3);
  const pWords = p.split(/[\s\-_,\.\/]+/).filter(w => w.length >= 3);
  if (sWords.length > 0 && pWords.length > 0 && sWords.length === pWords.length) {
    if (sWords.every((w, i) => pWords[i] === w || pWords[i].includes(w) || w.includes(pWords[i]))) {
      return true;
    }
  }

  return false;
};

/**
 * Robust fish matcher for item lists: prioritizes exact string -> exact normalized key -> intelligent alias
 */
export const findMatchingStockItem = <T extends { name: string }>(
  items: T[],
  targetName: string
): T | undefined => {
  if (!targetName || !items || items.length === 0) return undefined;
  const cleanTarget = targetName.trim().toLowerCase();
  const targetNorm = normalizeFishKey(cleanTarget);

  // 1. Exact string match
  const exact = items.find(it => it.name.trim().toLowerCase() === cleanTarget);
  if (exact) return exact;

  // 2. Exact normalized key match
  const normExact = items.find(it => normalizeFishKey(it.name) === targetNorm);
  if (normExact) return normExact;

  // 3. Intelligent alias match
  return items.find(it => matchesFish(cleanTarget, it.name));
};

export interface ActiveSalesMemoEntry {
  id?: string;
  serialNo?: string;
  name: string;
  totalKg: number | string;
  weightUnit?: string;
  buyRate?: number;
  profitPercent?: number | '';
  manualSaleRate?: number | '';
  lotNumber?: number;
}

export interface ActiveSalesMemo {
  id: string;
  lotNumber: number | null;
  customerName: string;
  customerType?: string;
  mobile?: string;
  timestamp: number;
  date: string;
  time?: string;
  folderId?: string;
  folderName?: string;
  entries: ActiveSalesMemoEntry[];
}

/**
 * Retrieves all active non-purchase sales memos across all storage keys
 */
export const getAllActiveSalesMemos = (): ActiveSalesMemo[] => {
  const memosMap = new Map<string, ActiveSalesMemo>();

  const processMemo = (memoId: string, explicitLot: number | null, rawObj: any) => {
    if (!memoId || isMemoDeleted(memoId) || !rawObj) return;

    const inner = rawObj.memoState || rawObj;

    // Strict exclusion of purchase memos
    const isPurchase =
      rawObj.type === 'purchase' ||
      inner.type === 'purchase' ||
      rawObj.customerType === 'purchase' ||
      inner.customerType === 'purchase' ||
      memoId.startsWith('purchase_') ||
      (inner.supplierName && !inner.customerName && rawObj.type !== 'regular' && rawObj.type !== 'permanent' && rawObj.type !== 'reseller');

    if (isPurchase) return;

    const rawLot = (inner.lotNumberInput !== undefined && inner.lotNumberInput !== '')
      ? inner.lotNumberInput
      : (inner.lotNumber !== undefined && inner.lotNumber !== '' ? inner.lotNumber : explicitLot);
    const lotNumber = normalizeLotNumber(rawLot);

    const entries = Array.isArray(inner.entries) ? inner.entries : [];

    const timestamp = getMemoExactTimestamp(rawObj);
    const date = inner.createdAt || inner.date || rawObj.date || '';
    const time = inner.createdAtTime || rawObj.createdAtTime || '';
    const customerName = inner.customerName || inner.name || rawObj.name || '';
    const customerType = inner.customerType || rawObj.customerType || 'regular';
    const mobile = inner.mobile || rawObj.mobile || '';
    const folderId = inner.folderId || rawObj.folderId || '';
    const folderName = inner.folderName || rawObj.folderName || '';

    if (memosMap.has(memoId)) {
      const existing = memosMap.get(memoId)!;
      const isNewer = (timestamp || 0) >= (existing.timestamp || 0);
      if (isNewer || (!existing.lotNumber && lotNumber !== null)) {
        if (lotNumber !== null) existing.lotNumber = lotNumber;
        if (timestamp) existing.timestamp = timestamp;
        if (entries.length >= existing.entries.length) existing.entries = entries;
        if (customerName) existing.customerName = customerName;
        if (date) existing.date = date;
        if (time) existing.time = time;
        if (folderId) { existing.folderId = folderId; existing.folderName = folderName; }
      }
      return;
    }

    memosMap.set(memoId, {
      id: memoId,
      lotNumber,
      customerName,
      customerType,
      mobile,
      timestamp,
      date,
      time,
      folderId,
      folderName,
      entries
    });
  };

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;

    // 1. Canonical sales memos: sales_memo_*
    if (key.startsWith('sales_memo_') && !key.startsWith('sales_memo_lot_') && !key.startsWith('sales_memo_list_')) {
      const id = key.replace('sales_memo_', '');
      try {
        const obj = JSON.parse(localStorage.getItem(key) || '{}');
        processMemo(id, null, obj);
      } catch (e) {}
    }
    // 2. Direct lot-specific sales memos: sales_memo_lot_*_memo_*
    else if (key.startsWith('sales_memo_lot_') && key.includes('_memo_')) {
      const parts = key.split('_memo_');
      if (parts.length === 2) {
        const id = parts[1];
        const lotPart = parts[0].replace('sales_memo_lot_', '');
        const lotNum = normalizeLotNumber(lotPart);
        try {
          const obj = JSON.parse(localStorage.getItem(key) || '{}');
          processMemo(id, lotNum, obj);
        } catch (e) {}
      }
    }
    // 3. Due memos: due_memo_*
    else if (key.startsWith('due_memo_')) {
      const id = key.replace('due_memo_', '');
      try {
        const obj = JSON.parse(localStorage.getItem(key) || '{}');
        const lotNum = normalizeLotNumber(obj.lotNumber);
        processMemo(id, lotNum, obj);
      } catch (e) {}
    }
  }

  return Array.from(memosMap.values());
};

export const getAvailableLotNumbers = (): number[] => {
  const lotNumbersSet = new Set<number>();
  const saved = localStorage.getItem('purchase_lots_list');
  if (saved) {
    try {
      const list: any[] = JSON.parse(saved);
      list.forEach(item => {
        const num = normalizeLotNumber(item);
        if (num && !isPurchaseLotDeleted(num)) lotNumbersSet.add(num);
      });
    } catch (e) {}
  }
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('memo_lot_')) {
      const lotStr = key.replace('memo_lot_', '');
      const num = normalizeLotNumber(lotStr);
      if (num && !isPurchaseLotDeleted(num)) {
        const val = localStorage.getItem(key);
        if (val && val.trim() !== '' && val !== '{}' && val !== 'null') {
          lotNumbersSet.add(num);
        }
      }
    }
  }
  if (lotNumbersSet.size === 0 && !isPurchaseLotDeleted(1) && !localStorage.getItem('purchase_lots_list')) {
    lotNumbersSet.add(1);
  }
  return Array.from(lotNumbersSet).sort((a, b) => a - b);
};

export const getRawPurchaseData = (lotNumber: number): any => {
  let purchaseData: any = null;
  const directKey = `memo_lot_${lotNumber}`;
  const rawPurchase = localStorage.getItem(directKey) || localStorage.getItem(`memo_lot_${String(lotNumber).padStart(2, '0')}`);
  if (rawPurchase) {
    try { purchaseData = JSON.parse(rawPurchase); } catch (e) {}
  }
  if (!purchaseData) {
    const duePurchase = localStorage.getItem(`due_memo_purchase_lot_${lotNumber}`) 
      || localStorage.getItem(`due_memo_purchase_lot_${String(lotNumber).padStart(2, '0')}`);
    if (duePurchase) {
      try {
        const parsed = JSON.parse(duePurchase);
        purchaseData = parsed.memoState || parsed;
      } catch (e) {}
    }
  }
  // Check permanent historical archive for deleted lots so past sales memos retain their buy rate
  if (!purchaseData) {
    const histPurchase = localStorage.getItem(`historical_purchase_lot_${lotNumber}`)
      || localStorage.getItem(`historical_purchase_lot_${String(lotNumber).padStart(2, '0')}`);
    if (histPurchase) {
      try {
        const parsed = JSON.parse(histPurchase);
        purchaseData = parsed.memoState || parsed;
      } catch (e) {}
    }
  }
  // Fallback to trash_items
  if (!purchaseData) {
    try {
      const rawTrash = localStorage.getItem('trash_items');
      if (rawTrash) {
        const trashArr: any[] = JSON.parse(rawTrash);
        const match = trashArr.find(t => 
          t.id === `lot_${lotNumber}` || 
          t.id === `purchase_lot_${lotNumber}` ||
          (t.type === 'purchase_lot' && String(t.data?.lotNumber) === String(lotNumber))
        );
        if (match && match.data) {
          purchaseData = match.data.memoState || match.data;
        }
      }
    } catch (e) {}
  }
  return purchaseData;
};

/**
 * Calculates stock across all purchase lots using intelligent multi-lot FIFO allocation
 */
export const getAllLotsStock = (): LotStockSummary[] => {
  const lotNumbers = getAvailableLotNumbers();

  interface LotInternalItem {
    id: string;
    serialNo: number;
    name: string;
    purchasedKg: number;
    soldKg: number;
    buyRate: number;
    effectiveCostRate: number;
    unit: string;
  }

  interface LotInternalData {
    lotNumber: number;
    supplierName: string;
    date: string;
    timestamp: number;
    costPercent: number;
    items: LotInternalItem[];
  }

  const lotsMap = new Map<number, LotInternalData>();

  lotNumbers.forEach(normLot => {
    const purchaseData = getRawPurchaseData(normLot);
    const supplierName = purchaseData?.supplierName || purchaseData?.name || '';
    const date = purchaseData?.createdAt || purchaseData?.date || '';
    const timestamp = getMemoExactTimestamp(purchaseData);
    const purchaseEntries: any[] = Array.isArray(purchaseData?.entries) ? purchaseData.entries : [];

    const totalPriceMain = Number(purchaseData?.totalPriceMain) || 0;
    const totalCostMain = Number(purchaseData?.totalCostMain) || 0;
    const entriesTotalBuyPrice = purchaseEntries.reduce((sum, e) => sum + (Number(e.totalPrice) || 0), 0);
    const effectiveBaseTotal = totalPriceMain > 0 ? totalPriceMain : entriesTotalBuyPrice;
    const costPercent = (effectiveBaseTotal > 0 && totalCostMain > 0) ? (totalCostMain / effectiveBaseTotal) * 100 : 0;

    const items: LotInternalItem[] = purchaseEntries.map((entry, index) => {
      const serialNo = index + 1;
      const name = (entry.name || '').trim();
      let purchasedKg = Number(entry.totalKg) || 0;
      if (entry.weightUnit === 'g') {
        purchasedKg = purchasedKg / 1000;
      }
      purchasedKg = Math.round(purchasedKg * 100) / 100;
      const buyPrice = Number(entry.totalPrice) || 0;
      const baseBuyRate = purchasedKg > 0 ? buyPrice / purchasedKg : 0;
      const buyRate = Math.round(baseBuyRate * 100) / 100;
      const effectiveCostRate = Math.round((baseBuyRate + (baseBuyRate * costPercent / 100)) * 100) / 100;

      return {
        id: entry.id || String(serialNo),
        serialNo,
        name: name || `মাছ ${serialNo}`,
        purchasedKg,
        soldKg: 0,
        buyRate,
        effectiveCostRate,
        unit: entry.weightUnit || 'kg'
      };
    });

    lotsMap.set(normLot, {
      lotNumber: normLot,
      supplierName,
      date,
      timestamp,
      costPercent: Math.round(costPercent * 100) / 100,
      items
    });
  });

  // Fetch all active sales memos
  const salesMemos = getAllActiveSalesMemos();

  const sortedLotNums = Array.from(lotsMap.keys()).sort((a, b) => a - b);

  salesMemos.forEach(memo => {
    memo.entries.forEach(entry => {
      const name = (entry.name || '').trim();
      let weight = Number(entry.totalKg) || 0;
      if (entry.weightUnit === 'g') weight /= 1000;
      if (weight <= 0 || !name) return;

      // 1. If entry has explicit lotNumber, deduct directly from that lot
      const explicitEntryLot = normalizeLotNumber(entry.lotNumber);
      if (explicitEntryLot !== null && lotsMap.has(explicitEntryLot)) {
        const lObj = lotsMap.get(explicitEntryLot)!;
        if (!isMemoBeforeLot(memo, lObj)) {
          const matched = findMatchingStockItem(lObj.items, name);
          if (matched) {
            matched.soldKg += weight;
            return;
          }
        }
      }

      // 2. If memo has explicit lotNumber, deduct from that lot
      const memoLot = normalizeLotNumber(memo.lotNumber);
      if (memoLot !== null && lotsMap.has(memoLot)) {
        const lObj = lotsMap.get(memoLot)!;
        if (!isMemoBeforeLot(memo, lObj)) {
          const matched = findMatchingStockItem(lObj.items, name);
          if (matched) {
            matched.soldKg += weight;
            return;
          }
        }
      }

      // 3. Unassigned sale: find matching lots containing this fish
      // TEMPORAL GUARD: Sales memos can ONLY deduct stock from lots created on or before the sale memo time!
      // A past memo (e.g. October) must NEVER draw or steal stock from a newly created purchase lot (e.g. November).
      const exactCandidateLots: LotInternalData[] = [];
      const looseCandidateLots: LotInternalData[] = [];

      sortedLotNums.forEach(lNum => {
        const lObj = lotsMap.get(lNum)!;

        // Sale cannot take from a lot that was created after the sale date/time
        if (isMemoBeforeLot(memo, lObj)) {
          return;
        }

        const cleanName = name.toLowerCase();
        const normName = normalizeFishKey(name);
        const hasExact = lObj.items.some(it => it.name.trim().toLowerCase() === cleanName || normalizeFishKey(it.name) === normName);
        if (hasExact) {
          exactCandidateLots.push(lObj);
        } else if (lObj.items.some(it => matchesFish(name, it.name))) {
          looseCandidateLots.push(lObj);
        }
      });

      const candidateLots = exactCandidateLots.length > 0 ? exactCandidateLots : looseCandidateLots;
      if (candidateLots.length === 0) return;

      let weightToDeduct = weight;
      for (const lObj of candidateLots) {
        const matched = findMatchingStockItem(lObj.items, name);
        if (matched) {
          const availableStock = Math.max(0, matched.purchasedKg - matched.soldKg);
          if (availableStock > 0) {
            const take = Math.min(weightToDeduct, availableStock);
            matched.soldKg += take;
            weightToDeduct -= take;
            if (weightToDeduct <= 0.0001) break;
          }
        }
      }

      // If weight still remains (oversold), record it on the last candidate lot
      if (weightToDeduct > 0.0001 && candidateLots.length > 0) {
        const lastLot = candidateLots[candidateLots.length - 1];
        const matched = findMatchingStockItem(lastLot.items, name);
        if (matched) {
          matched.soldKg += weightToDeduct;
        }
      }
    });
  });

  // Build final LotStockSummary
  const result: LotStockSummary[] = [];

  sortedLotNums.forEach(lNum => {
    const lotObj = lotsMap.get(lNum)!;
    let totalPurchasedKg = 0;
    let totalSoldKg = 0;
    let totalRemainingKg = 0;

    let totalLotOversoldKg = 0;
    let totalRemainingValue = 0;

    const items: FishStockItem[] = lotObj.items.map(item => {
      const purchasedKg = Math.round(item.purchasedKg * 100) / 100;
      const soldKg = Math.round(item.soldKg * 100) / 100;
      const remainingKg = Math.max(0, Math.round((purchasedKg - soldKg) * 100) / 100);
      const oversoldKg = soldKg > purchasedKg ? Math.round((soldKg - purchasedKg) * 100) / 100 : 0;
      const remainingStockValue = Math.round(remainingKg * item.effectiveCostRate * 100) / 100;

      totalPurchasedKg += purchasedKg;
      totalSoldKg += soldKg;
      totalRemainingKg += remainingKg;
      totalLotOversoldKg += oversoldKg;
      totalRemainingValue += remainingStockValue;

      let status: 'in_stock' | 'low_stock' | 'out_of_stock' = 'in_stock';
      if (remainingKg <= 0.001) {
        status = 'out_of_stock';
      } else if (remainingKg <= purchasedKg * 0.25 || (purchasedKg >= 10 && remainingKg <= 5) || (remainingKg <= 3 && purchasedKg > 3)) {
        status = 'low_stock';
      }

      return {
        id: item.id,
        serialNo: item.serialNo,
        name: item.name,
        purchasedKg,
        soldKg,
        remainingKg,
        buyRate: item.buyRate,
        effectiveCostRate: item.effectiveCostRate,
        remainingStockValue,
        unit: item.unit,
        status,
        oversoldKg
      };
    });

    result.push({
      lotNumber: lNum,
      supplierName: lotObj.supplierName,
      date: lotObj.date,
      totalPurchasedKg: Math.round(totalPurchasedKg * 100) / 100,
      totalSoldKg: Math.round(totalSoldKg * 100) / 100,
      totalRemainingKg: Math.round((totalPurchasedKg - totalSoldKg) * 100) / 100,
      totalOversoldKg: Math.round(totalLotOversoldKg * 100) / 100,
      costPercent: lotObj.costPercent,
      totalRemainingValue: Math.round(totalRemainingValue * 100) / 100,
      items
    });
  });

  return result;
};

/**
 * Calculates stock for a specific purchase lot
 */
export const getLotStock = (lotNumber: number): LotStockSummary => {
  const normLot = normalizeLotNumber(lotNumber);
  if (!normLot) {
    return {
      lotNumber: 0,
      supplierName: '',
      date: '',
      totalPurchasedKg: 0,
      totalSoldKg: 0,
      totalRemainingKg: 0,
      costPercent: 0,
      totalRemainingValue: 0,
      items: []
    };
  }

  const allLots = getAllLotsStock();
  const matched = allLots.find(l => l.lotNumber === normLot);
  if (matched) return matched;

  return {
    lotNumber: normLot,
    supplierName: '',
    date: '',
    totalPurchasedKg: 0,
    totalSoldKg: 0,
    totalRemainingKg: 0,
    costPercent: 0,
    totalRemainingValue: 0,
    items: []
  };
};

export interface LotPurchaseFishItem {
  id: string;
  serialNo: number;
  lotNumber: number;
  name: string;
  purchasedKg: number;
  remainingKg: number;
  baseBuyRate: number;
  costPercent: number;
  effectiveCostRate: number; // ক্রয় এবং খরচ হওয়া মোট দাম
  suggestedSaleRate: number;
  profitPercent: number;
}

/**
 * Fetches purchased fish items for a lot with effective cost and suggested sale rate
 */
export const getLotPurchaseItems = (lotNumber: number | null): LotPurchaseFishItem[] => {
  const normLot = normalizeLotNumber(lotNumber);
  if (!normLot) return [];

  const stockSummary = getLotStock(normLot);
  const purchaseData = getRawPurchaseData(normLot);

  const purchaseEntries: any[] = Array.isArray(purchaseData?.entries) ? purchaseData.entries : [];
  const totalPriceMain = Number(purchaseData?.totalPriceMain) || 0;
  const totalCostMain = Number(purchaseData?.totalCostMain) || 0;
  const costPercent = (totalPriceMain > 0 && totalCostMain > 0) ? (totalCostMain / totalPriceMain) * 100 : 0;
  const globalProfitPercent = Number(purchaseData?.globalProfitPercent) || 0;

  return purchaseEntries.map((entry, index) => {
    const serialNo = index + 1;
    const name = (entry.name || '').trim();
    let purchasedKg = Number(entry.totalKg) || 0;
    if (entry.weightUnit === 'g') {
      purchasedKg = purchasedKg / 1000;
    }
    const buyPrice = Number(entry.totalPrice) || 0;
    const baseBuyRate = purchasedKg > 0 ? (buyPrice / purchasedKg) : 0;
    const effectiveCostRate = Math.round((baseBuyRate + (baseBuyRate * costPercent / 100)) * 100) / 100;
    const profitPercent = Number(entry.profitPercent !== undefined && entry.profitPercent !== '' ? entry.profitPercent : globalProfitPercent) || 0;
    const suggestedSaleRate = Math.round((effectiveCostRate + (effectiveCostRate * profitPercent / 100)) * 100) / 100;

    const stockItem = findMatchingStockItem(stockSummary.items, name);
    const remainingKg = stockItem ? stockItem.remainingKg : Math.max(0, purchasedKg);

    return {
      id: entry.id || String(serialNo),
      serialNo,
      lotNumber: normLot,
      name,
      purchasedKg,
      remainingKg,
      baseBuyRate: Math.round(baseBuyRate * 100) / 100,
      costPercent: Math.round(costPercent * 100) / 100,
      effectiveCostRate,
      suggestedSaleRate,
      profitPercent
    };
  }).filter(item => Boolean(item.name));
};

/**
 * Retrieves purchase items exclusively from currently active/existing lots.
 * Used for live sales memo creation and suggestions, so deleted/historical lots never appear.
 */
export const getActivePurchaseItems = (): LotPurchaseFishItem[] => {
  const activeLotNumbers = getAvailableLotNumbers();
  const items: LotPurchaseFishItem[] = [];

  activeLotNumbers.forEach(lotNum => {
    if (!isPurchaseLotDeleted(lotNum)) {
      const lotItems = getLotPurchaseItems(lotNum);
      items.push(...lotItems);
    }
  });

  return items;
};

/**
 * Combines purchase items across all lots, including historical archives
 * for calculating past sales memo profit/loss and cost rates.
 */
export const getAllPurchaseItems = (): LotPurchaseFishItem[] => {
  const allSummaries = getAllLotsStock();
  const items: LotPurchaseFishItem[] = [];
  const processedLots = new Set<number>();

  allSummaries.forEach(summary => {
    processedLots.add(summary.lotNumber);
    const lotItems = getLotPurchaseItems(summary.lotNumber);
    items.push(...lotItems);
  });

  // Also include historical lots (or deleted lots) so past sales memos have cost rates
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    let lotNum: number | null = null;
    if (key.startsWith('historical_purchase_lot_')) {
      lotNum = normalizeLotNumber(key.replace('historical_purchase_lot_', ''));
    } else if (key.startsWith('memo_lot_')) {
      lotNum = normalizeLotNumber(key.replace('memo_lot_', ''));
    }
    if (lotNum && !processedLots.has(lotNum)) {
      processedLots.add(lotNum);
      const histItems = getLotPurchaseItems(lotNum);
      items.push(...histItems);
    }
  }

  // Also check trash items for any purchase lots
  try {
    const rawTrash = localStorage.getItem('trash_items');
    if (rawTrash) {
      const trashArr: any[] = JSON.parse(rawTrash);
      trashArr.forEach(t => {
        if (t.type === 'purchase_lot') {
          const lNum = normalizeLotNumber(t.id.replace('lot_', '')) || normalizeLotNumber(t.data?.lotNumber);
          if (lNum && !processedLots.has(lNum)) {
            processedLots.add(lNum);
            const tItems = getLotPurchaseItems(lNum);
            items.push(...tItems);
          }
        }
      });
    }
  } catch (e) {}

  return items;
};

export interface MemoFinancialBreakdown {
  grossProfit: number;
  grossLoss: number;
  totalDeductions: number;
  commissionAmount: number;
  commOp: string;
  netProfit: number; // positive if net profitable, else 0
  netLoss: number;   // positive if net loss, else 0
  netProfitOrLoss: number; // raw difference (+ or -)
}

/**
 * Single source of truth for calculating memo financials (Gross Profit, Gross Loss, Net Profit, Net Loss).
 * Used consistently by SalesMemoScreen and MonthlySalesScreen to ensure identical figures everywhere.
 */
export const calculateMemoFinancials = (
  memoData: any,
  lotPurchaseItems?: LotPurchaseFishItem[]
): MemoFinancialBreakdown => {
  const memo = memoData ? (memoData.memoState || memoData) : {};
  const entries: any[] = Array.isArray(memo.entries) ? memo.entries : [];
  const pItems = lotPurchaseItems || getAllPurchaseItems();

  let fishTotal = 0;
  let grossProfit = 0;
  let grossLoss = 0;

  const rawLot = memo.lotNumberInput !== undefined && memo.lotNumberInput !== '' 
    ? parseInt(String(memo.lotNumberInput), 10) 
    : (memo.lotNumber !== undefined && memo.lotNumber !== '' ? parseInt(String(memo.lotNumber), 10) : null);

  entries.forEach((entry: any) => {
    if (!entry.name || !entry.name.trim()) return;
    const cleanName = entry.name.trim().toLowerCase();

    // Match lot purchase item
    let matchedItem: LotPurchaseFishItem | null = null;

    if (entry.lotNumber) {
      const sub = pItems.filter(it => it.lotNumber === Number(entry.lotNumber));
      matchedItem = findMatchingStockItem(sub, cleanName) || null;
    }
    if (!matchedItem && rawLot && !isNaN(rawLot) && rawLot > 0) {
      const sub = pItems.filter(it => it.lotNumber === rawLot);
      matchedItem = findMatchingStockItem(sub, cleanName) || null;
    }
    if (!matchedItem && entry.buyRate && Number(entry.buyRate) > 0) {
      const rateNum = Number(entry.buyRate);
      matchedItem = pItems.find(it => 
        (it.name.trim().toLowerCase() === cleanName || matchesFish(cleanName, it.name)) && 
        Math.abs(it.effectiveCostRate - rateNum) < 0.05
      ) || null;
    }
    if (!matchedItem) {
      const inStock = pItems.filter(it => (it.remainingKg || 0) > 0.001);
      matchedItem = findMatchingStockItem(inStock, cleanName) || null;
    }
    if (!matchedItem) {
      matchedItem = findMatchingStockItem(pItems, cleanName) || null;
    }

    const isExtra = !matchedItem && (entry.name || '').trim() !== '';

    let currentProfitPercent = entry.profitPercent !== undefined && entry.profitPercent !== '' ? Number(entry.profitPercent) : 0;

    let saleRate = 0;
    if (entry.manualSaleRate !== undefined && entry.manualSaleRate !== '') {
      let manualRateNum = Number(entry.manualSaleRate) || 0;
      saleRate = manualRateNum + (manualRateNum * currentProfitPercent / 100);
    } else if (matchedItem) {
      let base = matchedItem.suggestedSaleRate > 0 ? matchedItem.suggestedSaleRate : matchedItem.effectiveCostRate;
      saleRate = base + (base * currentProfitPercent / 100);
    } else if (entry.buyRate && Number(entry.buyRate) > 0) {
      let base = Number(entry.buyRate);
      saleRate = base + (base * currentProfitPercent / 100);
    } else if (entry.saleRate && Number(entry.saleRate) > 0) {
      saleRate = Number(entry.saleRate);
    } else if (entry.rate && Number(entry.rate) > 0) {
      saleRate = Number(entry.rate);
    }

    let weightInKg = 0;
    let totalKgNum = Number(entry.totalKg) || 0;
    if (totalKgNum > 0) {
      weightInKg = entry.weightUnit === 'g' ? totalKgNum / 1000 : totalKgNum;
    }

    if (weightInKg > 0 && saleRate > 0) {
      const itemSale = weightInKg * saleRate;
      fishTotal += itemSale;

      // Extra products are completely EXCLUDED from profit and loss
      let costRate = 0;
      if (!isExtra && matchedItem && matchedItem.effectiveCostRate > 0) {
        costRate = matchedItem.effectiveCostRate;
      } else if (!isExtra && Number(entry.buyRate) > 0) {
        costRate = Number(entry.buyRate);
      } else if (!isExtra && Number(entry.costRate) > 0) {
        costRate = Number(entry.costRate);
      }

      if (costRate > 0) {
        const itemCost = weightInKg * costRate;
        const diff = itemSale - itemCost;
        if (diff > 0) {
          grossProfit += diff;
        } else if (diff < 0) {
          grossLoss += Math.abs(diff);
        }
      }
    }
  });

  // Deductions / Expenses (গাড়ি ভাড়া, বরফ ইত্যাদি)
  const deductionsList = memo.deductions || memoData?.deductions || [];
  const totalDeductions = Array.isArray(deductionsList) 
    ? deductionsList.reduce((sum: number, d: any) => sum + (Number(d.amount) || 0), 0)
    : 0;

  // Commission handling
  let rawCommVal = memo.commissionValue !== undefined ? memo.commissionValue : memoData?.commissionValue;
  if (typeof rawCommVal === 'object' && rawCommVal !== null) {
    rawCommVal = (rawCommVal as any).target?.value ?? (rawCommVal as any).value ?? (rawCommVal as any).amount ?? '';
  }
  const commVal = typeof rawCommVal === 'string'
    ? (Number(rawCommVal.replace(/[০-৯]/g, (d: string) => (d.charCodeAt(0) - 0x09e6).toString())) || 0)
    : (Number(rawCommVal) || 0);
  const commType = memo.commissionType || memoData?.commissionType || 'percent';
  const commOp = memo.commissionOperation || memoData?.commissionOperation || 'subtract';
  let commissionAmount = 0;
  if (commVal > 0) {
    if (commType === 'flat') {
      commissionAmount = commVal;
    } else {
      commissionAmount = Math.round((fishTotal * commVal / 100) * 100) / 100;
    }
  }

  // Net Profit & Loss after Deductions and Commission
  const commDelta = commOp === 'subtract' ? -commissionAmount : commissionAmount;
  const netProfitOrLoss = Math.round((grossProfit - grossLoss - totalDeductions + commDelta) * 100) / 100;

  const netProfit = netProfitOrLoss > 0 ? netProfitOrLoss : 0;
  const netLoss = netProfitOrLoss < 0 ? Math.abs(netProfitOrLoss) : 0;

  return {
    grossProfit: Math.round(grossProfit * 100) / 100,
    grossLoss: Math.round(grossLoss * 100) / 100,
    totalDeductions: Math.round(totalDeductions * 100) / 100,
    commissionAmount,
    commOp,
    netProfit,
    netLoss,
    netProfitOrLoss
  };
};

export interface FishMemoSaleDetail {
  memoId: string;
  lotNumber: number | null;
  customerName: string;
  customerType: string;
  mobile: string;
  date: string;
  time: string;
  timestamp: number;
  weightKg: number;
  buyRate: number;
  saleRate: number;
  totalSalePrice: number;
  totalCostPrice: number;
  profit: number;
  isLoss: boolean;
  folderId?: string;
  folderName?: string;
}

export interface FishSalesSummary {
  fishName: string;
  lotNumber: number;
  supplierName: string;
  lotDate: string;
  purchasedKg: number;
  remainingKg: number;
  lotBuyRate: number;
  totalSoldKg: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  totalLoss: number;
  netProfit: number;
  avgSaleRate: number;
  memos: FishMemoSaleDetail[];
}

/**
 * Retrieves the complete sales breakdown and memo history for a specific fish in a lot
 */
export const getFishSalesBreakdown = (targetFishName: string, targetLotNumber: number): FishSalesSummary => {
  const normTargetLot = normalizeLotNumber(targetLotNumber) || 1;
  const cleanTargetName = (targetFishName || '').trim();

  // 1. Purchase lot info
  const purchaseData = getRawPurchaseData(normTargetLot);
  const supplierName = purchaseData?.supplierName || purchaseData?.name || '';
  const lotDate = purchaseData?.createdAt || purchaseData?.date || '';
  const lotItems = getLotPurchaseItems(normTargetLot);
  const matchedLotItem = lotItems.find(it => matchesFish(cleanTargetName, it.name) || it.name === cleanTargetName);

  const purchasedKg = matchedLotItem ? matchedLotItem.purchasedKg : 0;
  const lotBuyRate = matchedLotItem ? (matchedLotItem.effectiveCostRate > 0 ? matchedLotItem.effectiveCostRate : matchedLotItem.baseBuyRate) : 0;

  // 2. Set up multi-lot tracking for accurate FIFO allocation across lots
  const lotNumbers = getAvailableLotNumbers();
  interface LotTrackItem {
    name: string;
    purchasedKg: number;
    soldKg: number;
    buyRate: number;
    suggestedSaleRate: number;
  }
  interface LotTrack {
    lotNumber: number;
    timestamp: number;
    date: string;
    items: LotTrackItem[];
  }

  const lotsMap = new Map<number, LotTrack>();
  lotNumbers.forEach(lNum => {
    const pData = getRawPurchaseData(lNum);
    const pItems = getLotPurchaseItems(lNum);
    const items: LotTrackItem[] = pItems.map(pi => ({
      name: pi.name,
      purchasedKg: pi.purchasedKg,
      soldKg: 0,
      buyRate: pi.effectiveCostRate > 0 ? pi.effectiveCostRate : pi.baseBuyRate,
      suggestedSaleRate: pi.suggestedSaleRate
    }));
    lotsMap.set(lNum, {
      lotNumber: lNum,
      timestamp: getMemoExactTimestamp(pData),
      date: pData?.createdAt || pData?.date || '',
      items
    });
  });

  const salesMemos = getAllActiveSalesMemos();
  const matchedMemoSales: FishMemoSaleDetail[] = [];

  const addMemoRecord = (
    memo: ActiveSalesMemo,
    entry: ActiveSalesMemoEntry,
    weightKg: number,
    costRate: number,
    suggestedSaleRate: number
  ) => {
    if (weightKg <= 0) return;
    const currentProfitPercent = entry.profitPercent !== undefined && entry.profitPercent !== '' ? Number(entry.profitPercent) : 0;
    
    let saleRate = 0;
    if (entry.manualSaleRate !== undefined && entry.manualSaleRate !== '') {
      const manualRateNum = Number(entry.manualSaleRate) || 0;
      saleRate = manualRateNum + (manualRateNum * currentProfitPercent / 100);
    } else if (suggestedSaleRate > 0) {
      saleRate = suggestedSaleRate + (suggestedSaleRate * currentProfitPercent / 100);
    } else if (costRate > 0) {
      saleRate = costRate + (costRate * currentProfitPercent / 100);
    }
    saleRate = Math.round(saleRate * 100) / 100;
    const effectiveCost = Math.round(costRate * 100) / 100;

    const totalSalePrice = Math.round((weightKg * saleRate) * 100) / 100;
    const totalCostPrice = Math.round((weightKg * effectiveCost) * 100) / 100;
    const profit = Math.round((totalSalePrice - totalCostPrice) * 100) / 100;

    matchedMemoSales.push({
      memoId: memo.id,
      lotNumber: normTargetLot,
      customerName: memo.customerName || '',
      customerType: memo.customerType || 'regular',
      mobile: memo.mobile || '',
      date: memo.date || '',
      time: memo.time || '',
      timestamp: memo.timestamp || 0,
      weightKg: Math.round(weightKg * 100) / 100,
      buyRate: effectiveCost,
      saleRate,
      totalSalePrice,
      totalCostPrice,
      profit,
      isLoss: profit < 0,
      folderId: memo.folderId,
      folderName: memo.folderName
    });
  };

  const sortedLotNums = Array.from(lotsMap.keys()).sort((a, b) => a - b);

  salesMemos.forEach(memo => {
    memo.entries.forEach(entry => {
      const name = (entry.name || '').trim();
      let weight = Number(entry.totalKg) || 0;
      if (entry.weightUnit === 'g') weight /= 1000;
      if (weight <= 0 || !name) return;

      // 1. Direct lot deduction from explicit entry.lotNumber
      const explicitEntryLot = normalizeLotNumber(entry.lotNumber);
      if (explicitEntryLot !== null && lotsMap.has(explicitEntryLot)) {
        const lObj = lotsMap.get(explicitEntryLot)!;
        if (!isMemoBeforeLot(memo, lObj)) {
          const found = findMatchingStockItem(lObj.items, name);
          if (found) {
            found.soldKg += weight;
            if (explicitEntryLot === normTargetLot && (findMatchingStockItem([found], cleanTargetName) || findMatchingStockItem([{ name }], cleanTargetName))) {
              const cost = Number(entry.buyRate) > 0 ? Number(entry.buyRate) : found.buyRate;
              addMemoRecord(memo, entry, weight, cost, found.suggestedSaleRate);
            }
            return;
          }
        }
      }

      // 2. Direct lot deduction from explicit memo.lotNumber
      const memoLot = normalizeLotNumber(memo.lotNumber);
      if (memoLot !== null && lotsMap.has(memoLot)) {
        const lObj = lotsMap.get(memoLot)!;
        if (!isMemoBeforeLot(memo, lObj)) {
          const found = findMatchingStockItem(lObj.items, name);
          if (found) {
            found.soldKg += weight;
            if (memoLot === normTargetLot && (findMatchingStockItem([found], cleanTargetName) || findMatchingStockItem([{ name }], cleanTargetName))) {
              const cost = Number(entry.buyRate) > 0 ? Number(entry.buyRate) : found.buyRate;
              addMemoRecord(memo, entry, weight, cost, found.suggestedSaleRate);
            }
            return;
          }
        }
      }

      // 3. Unassigned sales deduction: find candidate lots
      // TEMPORAL GUARD: Sales memos can ONLY deduct stock from lots created on or before the sale memo time!
      const exactCandidateLots: { lotNum: number; lObj: LotTrack }[] = [];
      const looseCandidateLots: { lotNum: number; lObj: LotTrack }[] = [];

      sortedLotNums.forEach(lNum => {
        const lObj = lotsMap.get(lNum)!;

        // Sale cannot take from a lot that was created after the sale date/time
        if (isMemoBeforeLot(memo, lObj)) {
          return;
        }

        const cleanName = name.toLowerCase();
        const normName = normalizeFishKey(name);
        const hasExact = lObj.items.some(it => it.name.trim().toLowerCase() === cleanName || normalizeFishKey(it.name) === normName);
        if (hasExact) {
          exactCandidateLots.push({ lotNum: lNum, lObj });
        } else if (lObj.items.some(it => matchesFish(name, it.name))) {
          looseCandidateLots.push({ lotNum: lNum, lObj });
        }
      });

      const candidateLots = exactCandidateLots.length > 0 ? exactCandidateLots : looseCandidateLots;
      if (candidateLots.length === 0) return;

      let weightToDeduct = weight;
      for (const { lotNum, lObj } of candidateLots) {
        const found = findMatchingStockItem(lObj.items, name);
        if (found) {
          const availableStock = Math.max(0, found.purchasedKg - found.soldKg);
          if (availableStock > 0) {
            const take = Math.min(weightToDeduct, availableStock);
            found.soldKg += take;
            weightToDeduct -= take;

            if (lotNum === normTargetLot && (findMatchingStockItem([found], cleanTargetName) || findMatchingStockItem([{ name }], cleanTargetName))) {
              const cost = Number(entry.buyRate) > 0 ? Number(entry.buyRate) : found.buyRate;
              addMemoRecord(memo, entry, take, cost, found.suggestedSaleRate);
            }

            if (weightToDeduct <= 0.0001) break;
          }
        }
      }

      // If weight still remains (oversold), add remaining to the last candidate lot
      if (weightToDeduct > 0.0001 && candidateLots.length > 0) {
        const { lotNum, lObj } = candidateLots[candidateLots.length - 1];
        const found = findMatchingStockItem(lObj.items, name);
        if (found) {
          found.soldKg += weightToDeduct;
          if (lotNum === normTargetLot && (findMatchingStockItem([found], cleanTargetName) || findMatchingStockItem([{ name }], cleanTargetName))) {
            const cost = Number(entry.buyRate) > 0 ? Number(entry.buyRate) : found.buyRate;
            addMemoRecord(memo, entry, weightToDeduct, cost, found.suggestedSaleRate);
          }
        }
      }
    });
  });

  // Sort memos newest first
  matchedMemoSales.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  const totalSoldKg = Math.round(matchedMemoSales.reduce((sum, m) => sum + m.weightKg, 0) * 100) / 100;
  const totalRevenue = Math.round(matchedMemoSales.reduce((sum, m) => sum + m.totalSalePrice, 0) * 100) / 100;
  const totalCost = Math.round(matchedMemoSales.reduce((sum, m) => sum + m.totalCostPrice, 0) * 100) / 100;
  const totalProfit = Math.round(matchedMemoSales.filter(m => m.profit > 0).reduce((sum, m) => sum + m.profit, 0) * 100) / 100;
  const totalLoss = Math.round(matchedMemoSales.filter(m => m.profit < 0).reduce((sum, m) => sum + Math.abs(m.profit), 0) * 100) / 100;
  const netProfit = Math.round((totalRevenue - totalCost) * 100) / 100;
  const avgSaleRate = totalSoldKg > 0 ? Math.round((totalRevenue / totalSoldKg) * 100) / 100 : 0;
  const remainingKg = Math.max(0, Math.round((purchasedKg - totalSoldKg) * 100) / 100);

  return {
    fishName: cleanTargetName,
    lotNumber: normTargetLot,
    supplierName,
    lotDate,
    purchasedKg,
    remainingKg,
    lotBuyRate,
    totalSoldKg,
    totalRevenue,
    totalCost,
    totalProfit,
    totalLoss,
    netProfit,
    avgSaleRate,
    memos: matchedMemoSales
  };
};
