(() => {
  'use strict';

  const FIREBASE_SDK_VERSION = '11.10.0';
  const FIREBASE_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
  const OWNER_EMAIL = 'xiurong913@gmail.com';
  const DEFAULT_WHITELIST = {
    'willy117@gmail.com': 'write'
  };

  const TX_CATEGORIES = {
    expense: ['餐飲', '交通', '服飾', '娛樂', '禮物', '居住', '其他'],
    income: ['薪資', '獎金', '其他']
  };

  const DEFAULT_FX_RATES = {
    USD: 32.5,
    JPY: 0.215,
    EUR: 35.2
  };

  const ALLOCATION_STORAGE_KEY = 'wealthnote_allocation_targets';
  const DEFAULT_ALLOCATION_TARGETS = { cash: 10, tw: 30, us: 50, fx: 10 };
  const HEALTH_OPTIONS_STORAGE_KEY = 'wealthnote_health_options';
  const HEALTH_THRESHOLDS_STORAGE_KEY = 'wealthnote_health_thresholds';
  const DIVIDEND_SETTINGS_STORAGE_KEY = 'wealthnote_dividend_settings';
  const DEFAULT_HEALTH_OPTIONS = { includeFx: false, customMonthlyExpense: '' };
  const DEFAULT_DIVIDEND_SETTINGS = { includeUsTax: false, customMonthlyExpense: '', entries: {} };
  const DEFAULT_HEALTH_THRESHOLDS = {
    savingsGreen: 20,
    savingsOrange: 10,
    debtGreen: 30,
    debtOrange: 50,
    investRedLow: 20,
    investGreenLow: 40,
    investGreenHigh: 80,
    investRedHigh: 90,
    emergencyGreen: 6,
    emergencyOrange: 3
  };
  const ALLOCATION_CLASSES = [
    { key: 'cash', label: '🐷 現金', color: '#FDE047' },
    { key: 'tw', label: '📈 台股', color: '#6EE7B7' },
    { key: 'us', label: '🌎 美股', color: '#7DD3FC' },
    { key: 'fx', label: '💱 外幣', color: '#C4B5FD' }
  ];

  const CATEGORY_COLORS = {
    餐飲: '#FF8FA3',
    交通: '#7DD3FC',
    服飾: '#F9A8D4',
    娛樂: '#C4B5FD',
    禮物: '#FDE047',
    居住: '#6EE7B7',
    其他: '#CBD5E1'
  };

  const CATEGORY_EMOJIS = {
    薪資: '💵',
    獎金: '🎁',
    餐飲: '🍜',
    交通: '🚌',
    服飾: '👗',
    娛樂: '🎤',
    禮物: '🎁',
    居住: '🏠',
    其他: '✨'
  };

  function formatCategoryLabel(category) {
    const emoji = CATEGORY_EMOJIS[category] || '✨';
    return `${emoji} ${category}`;
  }

  const ROLE_LABELS = {
    owner: { text: '擁有者（可讀寫）', className: 'role-badge role-owner' },
    write: { text: '授權編輯（可讀寫）', className: 'role-badge role-write' },
    read: { text: '授權檢視（唯讀）', className: 'role-badge role-read' },
    denied: { text: '未授權帳號（拒絕存取）', className: 'role-badge role-denied' },
    guest: { text: '未登入（禁止讀寫）', className: 'role-badge role-guest' }
  };

  const state = {
    sdk: null,
    app: null,
    auth: null,
    db: null,
    user: null,
    role: 'guest',
    accessConfig: {
      ownerUid: null,
      ownerEmail: OWNER_EMAIL,
      whitelist: { ...DEFAULT_WHITELIST }
    },
    transactions: [],
    stocks: [],
    fxAssets: [],
    installments: [],
    goals: [],
    editingTxId: null,
    editingStockId: null,
    editingFxId: null,
    editingInstId: null,
    editingGoalId: null,
    expenseCategoryChartInstance: null,
    incomeVsExpenseChartInstance: null,
    allocationTargets: { ...DEFAULT_ALLOCATION_TARGETS },
    allocationChartInstance: null,
    healthOptions: { ...DEFAULT_HEALTH_OPTIONS },
    healthThresholds: { ...DEFAULT_HEALTH_THRESHOLDS },
    dividendSettings: { includeUsTax: false, customMonthlyExpense: '', entries: {} },
    dividendChartInstance: null
  };

  const dom = {
    authEmailText: document.getElementById('authEmailText'),
    authRoleBadge: document.getElementById('authRoleBadge'),
    btnGoogleAuth: document.getElementById('btnGoogleAuth'),
    accessNoticeCard: document.getElementById('accessNoticeCard'),
    accessNoticeTitle: document.getElementById('accessNoticeTitle'),
    accessNoticeDesc: document.getElementById('accessNoticeDesc'),
    systemDataSection: document.getElementById('systemDataSection'),
    globalReadonlyBanner: document.getElementById('globalReadonlyBanner'),

    ovCashBalance: document.getElementById('ovCashBalance'),
    ovStockValue: document.getElementById('ovStockValue'),
    ovFxValue: document.getElementById('ovFxValue'),
    ovDebtTotal: document.getElementById('ovDebtTotal'),
    ovTotalAssets: document.getElementById('ovTotalAssets'),
    ovNetWorth: document.getElementById('ovNetWorth'),

    txTotalIncome: document.getElementById('txTotalIncome'),
    txTotalExpense: document.getElementById('txTotalExpense'),
    txNetBalance: document.getElementById('txNetBalance'),
    formQuickTx: document.getElementById('formQuickTx'),
    inputTxDate: document.getElementById('inputTxDate'),
    selectTxCategory: document.getElementById('selectTxCategory'),
    inputTxTitle: document.getElementById('inputTxTitle'),
    inputTxAmount: document.getElementById('inputTxAmount'),
    txFormError: document.getElementById('txFormError'),
    btnCancelTxEdit: document.getElementById('btnCancelTxEdit'),
    btnAddTx: document.getElementById('btnAddTx'),
    txFilterStartDate: document.getElementById('txFilterStartDate'),
    txFilterEndDate: document.getElementById('txFilterEndDate'),
    txFilterType: document.getElementById('txFilterType'),
    txFilterCategory: document.getElementById('txFilterCategory'),
    txFilterKeyword: document.getElementById('txFilterKeyword'),
    txFilterSort: document.getElementById('txFilterSort'),
    btnResetTxFilter: document.getElementById('btnResetTxFilter'),
    txFilterDateError: document.getElementById('txFilterDateError'),
    txFilterSummaryBar: document.getElementById('txFilterSummaryBar'),
    txListContainer: document.getElementById('txListContainer'),

    chartsEmptyState: document.getElementById('chartsEmptyState'),
    chartsGrid: document.getElementById('chartsGrid'),
    expenseCategoryChart: document.getElementById('expenseCategoryChart'),
    incomeVsExpenseChart: document.getElementById('incomeVsExpenseChart'),

    formStockLot: document.getElementById('formStockLot'),
    stockPriceStatus: document.getElementById('stockPriceStatus'),
    btnRefreshStockPrices: document.getElementById('btnRefreshStockPrices'),
    selectStockMarket: document.getElementById('selectStockMarket'),
    inputStockSymbol: document.getElementById('inputStockSymbol'),
    inputStockName: document.getElementById('inputStockName'),
    inputStockBuyDate: document.getElementById('inputStockBuyDate'),
    inputStockShares: document.getElementById('inputStockShares'),
    inputStockBuyPrice: document.getElementById('inputStockBuyPrice'),
    inputStockCurrentPrice: document.getElementById('inputStockCurrentPrice'),
    stockFormError: document.getElementById('stockFormError'),
    btnCancelStockEdit: document.getElementById('btnCancelStockEdit'),
    btnAddStock: document.getElementById('btnAddStock'),
    stockSummaryContainer: document.getElementById('stockSummaryContainer'),
    stockLotsContainer: document.getElementById('stockLotsContainer'),

    formFxAsset: document.getElementById('formFxAsset'),
    selectFxCurrency: document.getElementById('selectFxCurrency'),
    inputFxAmount: document.getElementById('inputFxAmount'),
    inputFxRate: document.getElementById('inputFxRate'),
    fxFormError: document.getElementById('fxFormError'),
    btnCancelFxEdit: document.getElementById('btnCancelFxEdit'),
    btnAddFx: document.getElementById('btnAddFx'),
    fxListContainer: document.getElementById('fxListContainer'),

    formInstallment: document.getElementById('formInstallment'),
    inputInstTitle: document.getElementById('inputInstTitle'),
    inputInstPrincipal: document.getElementById('inputInstPrincipal'),
    inputInstPeriods: document.getElementById('inputInstPeriods'),
    inputInstRate: document.getElementById('inputInstRate'),
    chkInstIncludeDebt: document.getElementById('chkInstIncludeDebt'),
    instFormError: document.getElementById('instFormError'),
    btnCancelInstEdit: document.getElementById('btnCancelInstEdit'),
    btnAddInst: document.getElementById('btnAddInst'),
    instListContainer: document.getElementById('instListContainer'),

    allocEmptyHint: document.getElementById('allocEmptyHint'),
    allocCashNegativeNote: document.getElementById('allocCashNegativeNote'),
    allocChartWrap: document.getElementById('allocChartWrap'),
    allocationDoughnutChart: document.getElementById('allocationDoughnutChart'),
    btnPresetBalanced: document.getElementById('btnPresetBalanced'),
    btnPresetGrowth: document.getElementById('btnPresetGrowth'),
    btnPresetDefault: document.getElementById('btnPresetDefault'),
    inputTargetCash: document.getElementById('inputTargetCash'),
    inputTargetTw: document.getElementById('inputTargetTw'),
    inputTargetUs: document.getElementById('inputTargetUs'),
    inputTargetFx: document.getElementById('inputTargetFx'),
    allocSumStatus: document.getElementById('allocSumStatus'),
    allocTableWrap: document.getElementById('allocTableWrap'),
    allocTableBody: document.getElementById('allocTableBody'),

    formGoal: document.getElementById('formGoal'),
    inputGoalName: document.getElementById('inputGoalName'),
    goalNameError: document.getElementById('goalNameError'),
    inputGoalTarget: document.getElementById('inputGoalTarget'),
    goalTargetError: document.getElementById('goalTargetError'),
    selectGoalBasis: document.getElementById('selectGoalBasis'),
    inputGoalCustomSaved: document.getElementById('inputGoalCustomSaved'),
    goalCustomSavedError: document.getElementById('goalCustomSavedError'),
    inputGoalMonthly: document.getElementById('inputGoalMonthly'),
    goalMonthlyError: document.getElementById('goalMonthlyError'),
    btnCancelGoalEdit: document.getElementById('btnCancelGoalEdit'),
    btnAddGoal: document.getElementById('btnAddGoal'),
    goalsListContainer: document.getElementById('goalsListContainer'),

    btnToggleHealthThresholds: document.getElementById('btnToggleHealthThresholds'),
    healthSummaryCounts: document.getElementById('healthSummaryCounts'),
    healthSummaryComment: document.getElementById('healthSummaryComment'),
    chkHealthIncludeFx: document.getElementById('chkHealthIncludeFx'),
    inputHealthCustomExpense: document.getElementById('inputHealthCustomExpense'),
    healthCustomExpenseError: document.getElementById('healthCustomExpenseError'),
    healthThresholdsPanel: document.getElementById('healthThresholdsPanel'),
    btnResetHealthThresholds: document.getElementById('btnResetHealthThresholds'),
    thSavingsGreen: document.getElementById('thSavingsGreen'),
    thSavingsOrange: document.getElementById('thSavingsOrange'),
    thSavingsError: document.getElementById('thSavingsError'),
    thDebtGreen: document.getElementById('thDebtGreen'),
    thDebtOrange: document.getElementById('thDebtOrange'),
    thDebtError: document.getElementById('thDebtError'),
    thInvestRedLow: document.getElementById('thInvestRedLow'),
    thInvestGreenLow: document.getElementById('thInvestGreenLow'),
    thInvestGreenHigh: document.getElementById('thInvestGreenHigh'),
    thInvestRedHigh: document.getElementById('thInvestRedHigh'),
    thInvestError: document.getElementById('thInvestError'),
    thEmergencyGreen: document.getElementById('thEmergencyGreen'),
    thEmergencyOrange: document.getElementById('thEmergencyOrange'),
    thEmergencyError: document.getElementById('thEmergencyError'),
    healthCardsGrid: document.getElementById('healthCardsGrid'),

    divAnnualTotal: document.getElementById('divAnnualTotal'),
    divMonthlyAvg: document.getElementById('divMonthlyAvg'),
    divCoverageRate: document.getElementById('divCoverageRate'),
    divCoverageNote: document.getElementById('divCoverageNote'),
    chkDivUsTax: document.getElementById('chkDivUsTax'),
    inputDivCustomExpense: document.getElementById('inputDivCustomExpense'),
    divCustomExpenseError: document.getElementById('divCustomExpenseError'),
    btnResetDividend: document.getElementById('btnResetDividend'),
    divEmptyState: document.getElementById('divEmptyState'),
    divUsdWarning: document.getElementById('divUsdWarning'),
    dividendMainGrid: document.getElementById('dividendMainGrid'),
    dividendStockList: document.getElementById('dividendStockList'),
    dividendBarChart: document.getElementById('dividendBarChart'),

    permissionCard: document.getElementById('permissionCard'),
    ownerEmailDisplay: document.getElementById('ownerEmailDisplay'),
    whitelistContainer: document.getElementById('whitelistContainer'),
    formAddWhitelist: document.getElementById('formAddWhitelist'),
    inputWhitelistEmail: document.getElementById('inputWhitelistEmail'),
    selectWhitelistRole: document.getElementById('selectWhitelistRole'),
    btnAddWhitelist: document.getElementById('btnAddWhitelist'),
    whitelistError: document.getElementById('whitelistError')
  };

  function clearElement(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function getTodayString() {
    return new Date().toISOString().split('T')[0];
  }

  function normalizeEmail(raw) {
    return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function normalizeWhitelistMap(rawMap) {
    const normalized = {};
    if (!rawMap || typeof rawMap !== 'object') return normalized;
    Object.entries(rawMap).forEach(([key, val]) => {
      const email = normalizeEmail(key);
      if (email) {
        normalized[email] = val === 'read' ? 'read' : 'write';
      }
    });
    return normalized;
  }

  function canWrite() {
    return state.role === 'owner' || state.role === 'write';
  }

  // ---------------------------------------------------------------------------
  // 獨立純函式計算模組（不操作 DOM）
  // ---------------------------------------------------------------------------
  function calculateTransactionSummary(transactions) {
    let totalIncome = 0;
    let totalExpense = 0;
    const expenseByCategory = {};
    TX_CATEGORIES.expense.forEach((cat) => {
      expenseByCategory[cat] = 0;
    });

    (transactions || []).forEach((tx) => {
      const amount = Number(tx.amount) || 0;
      const type = tx.type === 'income' ? 'income' : 'expense';
      if (type === 'income') {
        totalIncome += amount;
      } else {
        totalExpense += amount;
        const cat = TX_CATEGORIES.expense.includes(tx.category) ? tx.category : '其他';
        expenseByCategory[cat] += amount;
      }
    });

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      expenseByCategory
    };
  }

  /**
   * 獨立收支多條件篩選與排序純函式（不操作 DOM，不修改原陣列）
   */
  function filterAndSortTransactions(transactions, criteria = {}) {
    const list = Array.isArray(transactions) ? transactions : [];
    const startDate = typeof criteria.startDate === 'string' ? criteria.startDate.trim() : '';
    const endDate = typeof criteria.endDate === 'string' ? criteria.endDate.trim() : '';
    const hasInvalidDateRange = Boolean(startDate && endDate && startDate > endDate);

    const type = criteria.type || 'all';
    const category = criteria.category || 'all';
    const keyword = typeof criteria.keyword === 'string' ? criteria.keyword.trim().toLowerCase() : '';
    const sortBy = criteria.sortBy || 'date_desc';

    const filtered = list.filter((tx) => {
      const txType = tx.type === 'income' ? 'income' : 'expense';
      const txDate = String(tx.date || '');

      if (!hasInvalidDateRange) {
        if (startDate && (!txDate || txDate < startDate)) return false;
        if (endDate && (!txDate || txDate > endDate)) return false;
      }

      if (type !== 'all' && txType !== type) return false;
      if (category !== 'all' && (tx.category || '其他') !== category) return false;

      if (keyword) {
        const title = String(tx.title || '').toLowerCase();
        if (!title.includes(keyword)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date_asc') {
        return String(a.date || '').localeCompare(String(b.date || ''));
      }
      if (sortBy === 'amount_desc') {
        return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      }
      if (sortBy === 'amount_asc') {
        return (Number(a.amount) || 0) - (Number(b.amount) || 0);
      }
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
  }

  /**
   * 獨立篩選結果小計純函式（不操作 DOM）
   */
  function calculateFilteredTxSubtotal(filteredTransactions) {
    let incomeTotal = 0;
    let expenseTotal = 0;
    (filteredTransactions || []).forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        incomeTotal += amt;
      } else {
        expenseTotal += amt;
      }
    });
    return {
      count: (filteredTransactions || []).length,
      incomeTotal,
      expenseTotal,
      netTotal: incomeTotal - expenseTotal
    };
  }

  function getUsdToTwdRate(fxAssets) {
    const usdHolding = (fxAssets || []).find(
      (item) => item.currency === 'USD' && Number(item.rate) > 0
    );
    return usdHolding ? Number(usdHolding.rate) : DEFAULT_FX_RATES.USD;
  }

  function aggregateStocksBySymbol(stockLots, usdToTwdRate) {
    const groups = new Map();

    (stockLots || []).forEach((lot) => {
      const market = lot.market === 'US' ? 'US' : 'TW';
      const symbol = String(lot.symbol || '').trim().toUpperCase();
      if (!symbol) return;

      const key = `${market}:${symbol}`;
      const shares = Number(lot.shares) || 0;
      const buyPrice = Number(lot.buyPrice) || 0;
      const currentPrice = Number(lot.currentPrice) || 0;
      const buyDate = String(lot.buyDate || '');

      if (!groups.has(key)) {
        groups.set(key, {
          market,
          symbol,
          name: lot.name || symbol,
          totalShares: 0,
          totalCost: 0,
          currentPrice,
          latestDate: buyDate
        });
      }

      const g = groups.get(key);
      g.totalShares += shares;
      g.totalCost += shares * buyPrice;
      if (!g.latestDate || buyDate >= g.latestDate) {
        g.latestDate = buyDate;
        g.currentPrice = currentPrice;
        if (lot.name) g.name = lot.name;
      }
    });

    let totalMarketValueTwd = 0;
    const summaries = Array.from(groups.values()).map((g) => {
      const avgCost = g.totalShares > 0 ? g.totalCost / g.totalShares : 0;
      const marketValue = g.totalShares * g.currentPrice;
      const unrealizedPnL = marketValue - g.totalCost;
      const returnRate = g.totalCost > 0 ? (unrealizedPnL / g.totalCost) * 100 : 0;
      const rate = g.market === 'US' ? usdToTwdRate : 1;
      const marketValueTwd = Math.round(marketValue * rate);
      totalMarketValueTwd += marketValueTwd;

      return {
        ...g,
        avgCost,
        marketValue,
        unrealizedPnL,
        returnRate,
        marketValueTwd
      };
    });

    return { summaries, totalMarketValueTwd };
  }

  function calculateFxSummary(fxAssets) {
    let totalTwdValue = 0;
    const items = (fxAssets || []).map((fx) => {
      const amount = Number(fx.amount) || 0;
      const rate = Number(fx.rate) || 0;
      const twdValue = Math.round(amount * rate);
      totalTwdValue += twdValue;
      return { ...fx, amount, rate, twdValue };
    });
    return { items, totalTwdValue };
  }

  function calculateInstallmentPlan(principal, periods, annualRate) {
    const p = Number(principal) || 0;
    const n = Math.max(1, Math.floor(Number(periods) || 1));
    const rAnnual = Math.max(0, Number(annualRate) || 0);

    if (rAnnual === 0) {
      const monthlyPayment = Math.round(p / n);
      return {
        monthlyPayment,
        totalInterest: 0,
        totalRepayment: p
      };
    }

    const rMonthly = rAnnual / 100 / 12;
    const factor = Math.pow(1 + rMonthly, n);
    const exactMonthly = (p * (rMonthly * factor)) / (factor - 1);
    const monthlyPayment = Math.round(exactMonthly);
    const totalRepayment = Math.round(exactMonthly * n);
    const totalInterest = Math.max(0, totalRepayment - p);

    return {
      monthlyPayment,
      totalInterest,
      totalRepayment
    };
  }

  function calculateAssetOverview(txSummary, stockSummary, fxSummary, installments) {
    const cashBalance = txSummary.netBalance;
    const stockValueTwd = stockSummary.totalMarketValueTwd;
    const fxValueTwd = fxSummary.totalTwdValue;
    const debtTotal = (installments || []).reduce((sum, item) => {
      if (item.includeInDebt === false) return sum;
      return sum + (Number(item.principal) || 0);
    }, 0);

    const totalAssets = cashBalance + stockValueTwd + fxValueTwd;
    const netWorth = totalAssets - debtTotal;

    return {
      cashBalance,
      stockValueTwd,
      fxValueTwd,
      debtTotal,
      totalAssets,
      netWorth
    };
  }

  /**
   * 獨立四大類資產彙整純函式（現金負數時以 0 計入）
   */
  function buildCurrentAssetAmounts(txSummary, stockSummary, fxSummary) {
    const rawCash = Number(txSummary && txSummary.netBalance) || 0;
    const cash = Math.max(rawCash, 0);
    let tw = 0;
    let us = 0;

    ((stockSummary && stockSummary.summaries) || []).forEach((s) => {
      if (s.market === 'US') {
        us += Number(s.marketValueTwd) || 0;
      } else {
        tw += Number(s.marketValueTwd) || 0;
      }
    });

    const fx = Number(fxSummary && fxSummary.totalTwdValue) || 0;
    const total = cash + tw + us + fx;
    return { rawCash, cash, tw, us, fx, total };
  }

  /**
   * 獨立資產配置與再平衡試算純函式（不操作 DOM）
   */
  function calculateAllocationRebalance(currentAmounts, targetPercents) {
    const total = Number(currentAmounts && currentAmounts.total) || 0;
    const targets = {
      cash: Number(targetPercents && targetPercents.cash) || 0,
      tw: Number(targetPercents && targetPercents.tw) || 0,
      us: Number(targetPercents && targetPercents.us) || 0,
      fx: Number(targetPercents && targetPercents.fx) || 0
    };

    const targetSum = targets.cash + targets.tw + targets.us + targets.fx;
    const isValidTarget = targetSum === 100
      && Object.values(targets).every((v) => Number.isInteger(v) && v >= 0 && v <= 100);

    const rows = ALLOCATION_CLASSES.map((cls) => {
      const currentAmount = Number(currentAmounts[cls.key]) || 0;
      const actualPercent = total > 0 ? (currentAmount / total) * 100 : 0;
      const targetPercent = targets[cls.key];
      const driftPercent = actualPercent - targetPercent;
      const targetAmount = isValidTarget ? Math.round((total * targetPercent) / 100) : null;
      const adjustAmount = isValidTarget ? targetAmount - currentAmount : null;

      let actionType = 'invalid';
      if (adjustAmount !== null) {
        if (adjustAmount > 100) actionType = 'buy';
        else if (adjustAmount < -100) actionType = 'sell';
        else actionType = 'hold';
      }

      return {
        key: cls.key,
        label: cls.label,
        color: cls.color,
        currentAmount,
        actualPercent,
        targetPercent,
        driftPercent,
        targetAmount,
        adjustAmount,
        actionType
      };
    });

    return { total, targetSum, isValidTarget, rows };
  }

  /**
   * 獨立儲蓄目標進度與預計達成月份計算純函式（不操作 DOM）
   */
  function calculateGoalProgress(goal, overview, txSummary, nowDate = new Date()) {
    const basis = goal && (goal.basis === 'cash' || goal.basis === 'custom') ? goal.basis : 'netWorth';
    let currentAmount = 0;
    if (basis === 'netWorth') {
      currentAmount = Math.max(Number(overview && overview.netWorth) || 0, 0);
    } else if (basis === 'cash') {
      currentAmount = Math.max(Number(txSummary && txSummary.netBalance) || 0, 0);
    } else {
      currentAmount = Math.max(Number(goal && goal.customSaved) || 0, 0);
    }

    const targetAmount = Math.max(Number(goal && goal.targetAmount) || 1, 1);
    const progressPercent = Math.min((currentAmount / targetAmount) * 100, 100);
    const shortfall = Math.max(targetAmount - currentAmount, 0);

    const hasCustomMonthly = goal
      && goal.monthlyContribution !== null
      && goal.monthlyContribution !== undefined
      && goal.monthlyContribution !== '';
    const monthlyBasis = hasCustomMonthly
      ? Number(goal.monthlyContribution)
      : (Number(txSummary && txSummary.netBalance) || 0);

    let etaStatus = 'normal';
    let etaText = '';

    if (shortfall === 0) {
      etaStatus = 'done';
      etaText = '🎉 已達成目標！';
    } else if (!Number.isFinite(monthlyBasis) || monthlyBasis <= 0) {
      etaStatus = 'warn';
      etaText = '目前月結餘為 0 或負數，暫無法估算達成月份';
    } else {
      const monthsNeeded = Math.ceil(shortfall / monthlyBasis);
      const baseYear = nowDate.getFullYear();
      const baseMonthIndex = nowDate.getMonth();
      const targetTotalMonths = baseYear * 12 + baseMonthIndex + monthsNeeded;
      const estYear = Math.floor(targetTotalMonths / 12);
      const estMonth = (targetTotalMonths % 12) + 1;

      if (monthsNeeded > 12) {
        const years = Math.floor(monthsNeeded / 12);
        const remMonths = monthsNeeded % 12;
        const durationText = remMonths > 0 ? `${years} 年 ${remMonths} 個月` : `${years} 年`;
        etaText = `約需 ${durationText}（預計 ${estYear} 年 ${estMonth} 月達成）`;
      } else {
        etaText = `約需 ${monthsNeeded} 個月（預計 ${estYear} 年 ${estMonth} 月達成）`;
      }
    }

    return {
      basis,
      currentAmount,
      targetAmount,
      progressPercent,
      shortfall,
      monthlyBasis,
      etaStatus,
      etaText
    };
  }

  /**
   * 獨立財務健康度自訂門檻驗證純函式（不操作 DOM）
   */
  function validateHealthThresholds(raw) {
    const errors = { savings: '', debt: '', invest: '', emergency: '' };
    const parseExactInt = (val) => {
      if (val === '' || val === null || val === undefined) return NaN;
      const num = Number(val);
      return Number.isInteger(num) ? num : NaN;
    };

    const sG = parseExactInt(raw && raw.savingsGreen);
    const sO = parseExactInt(raw && raw.savingsOrange);
    if (Number.isNaN(sG) || Number.isNaN(sO)) {
      errors.savings = '儲蓄率門檻須為整數';
    } else if (sG < sO) {
      errors.savings = '儲蓄率綠燈下限不可小於橘燈下限';
    }

    const dG = parseExactInt(raw && raw.debtGreen);
    const dO = parseExactInt(raw && raw.debtOrange);
    if (Number.isNaN(dG) || Number.isNaN(dO) || dG < 0 || dO < 0 || dG > 100 || dO > 100) {
      errors.debt = '負債比率門檻須為 0～100 的整數';
    } else if (dG > dO) {
      errors.debt = '負債比率綠燈上限不可大於橘燈上限';
    }

    const iRL = parseExactInt(raw && raw.investRedLow);
    const iGL = parseExactInt(raw && raw.investGreenLow);
    const iGH = parseExactInt(raw && raw.investGreenHigh);
    const iRH = parseExactInt(raw && raw.investRedHigh);
    if (
      [iRL, iGL, iGH, iRH].some((v) => Number.isNaN(v) || v < 0 || v > 100)
    ) {
      errors.invest = '投資佔比門檻須為 0～100 的整數';
    } else if (!(iRL <= iGL && iGL <= iGH && iGH <= iRH)) {
      errors.invest = '投資門檻須符合：紅下限 ≤ 綠下限 ≤ 綠上限 ≤ 紅上限';
    }

    const eG = parseExactInt(raw && raw.emergencyGreen);
    const eO = parseExactInt(raw && raw.emergencyOrange);
    if (Number.isNaN(eG) || Number.isNaN(eO) || eG < 0 || eO < 0) {
      errors.emergency = '緊急預備金門檻須為 0 以上的整數';
    } else if (eG < eO) {
      errors.emergency = '緊急預備金綠燈月數不可小於橘燈月數';
    }

    const valid = !errors.savings && !errors.debt && !errors.invest && !errors.emergency;
    return {
      valid,
      errors,
      normalized: valid
        ? {
            savingsGreen: sG,
            savingsOrange: sO,
            debtGreen: dG,
            debtOrange: dO,
            investRedLow: iRL,
            investGreenLow: iGL,
            investGreenHigh: iGH,
            investRedHigh: iRH,
            emergencyGreen: eG,
            emergencyOrange: eO
          }
        : null
    };
  }

  /**
   * 獨立四大財務健康度指標計算純函式（不操作 DOM，不修改原陣列）
   */
  function calculateFinancialHealth(txSummary, overview, fxSummary, options = {}, thresholds = DEFAULT_HEALTH_THRESHOLDS) {
    const totalIncome = Number(txSummary && txSummary.totalIncome) || 0;
    const totalExpense = Number(txSummary && txSummary.totalExpense) || 0;
    const cashBalance = Number(overview && overview.cashBalance) || 0;
    const stockValueTwd = Number(overview && overview.stockValueTwd) || 0;
    const fxValueTwd = Number(fxSummary && fxSummary.totalTwdValue) || 0;
    const debtTotal = Number(overview && overview.debtTotal) || 0;
    const totalAssets = Number(overview && overview.totalAssets) || 0;
    const includeFx = Boolean(options && options.includeFx);

    const customExpRaw = options && options.customMonthlyExpense !== undefined && options.customMonthlyExpense !== null
      ? String(options.customMonthlyExpense).trim()
      : '';
    const customExpNum = customExpRaw !== '' ? Number(customExpRaw) : NaN;
    const hasValidCustomExp = customExpRaw !== '' && Number.isInteger(customExpNum) && customExpNum > 0;
    const monthlyExpenseBase = hasValidCustomExp ? customExpNum : totalExpense;

    const metrics = [];

    // 1. 儲蓄率
    if (totalIncome <= 0) {
      metrics.push({
        key: 'savings',
        title: '儲蓄率',
        valueText: '—',
        status: 'neutral',
        badgeText: '⚪ 資料不足',
        formulaText: `公式：(總收入 ${totalIncome.toLocaleString('zh-TW')} − 總支出 ${totalExpense.toLocaleString('zh-TW')}) ÷ 總收入 ${totalIncome.toLocaleString('zh-TW')}`,
        progressPercent: 0,
        adviceText: '暫無足夠資料可供計算（總收入為 0）。'
      });
    } else {
      const savingsRate = ((totalIncome - totalExpense) / totalIncome) * 100;
      let status = 'red';
      let badgeText = '🔴 警示紅';
      let adviceText = `儲蓄率低於 ${thresholds.savingsOrange}%，建議檢視非必要支出並設定每月儲蓄目標。`;
      if (savingsRate >= thresholds.savingsGreen) {
        status = 'green';
        badgeText = '🟢 健康綠';
        adviceText = '儲蓄率表現優異，能持續累積未來資產，請繼續保持！';
      } else if (savingsRate >= thresholds.savingsOrange) {
        status = 'orange';
        badgeText = '🟠 注意橘';
        adviceText = `儲蓄率尚可，建議逐步將儲蓄率提升至 ${thresholds.savingsGreen}% 以上。`;
      }
      metrics.push({
        key: 'savings',
        title: '儲蓄率',
        valueText: `${savingsRate.toFixed(1)}%`,
        status,
        badgeText,
        formulaText: `公式：(${(totalIncome - totalExpense).toLocaleString('zh-TW')} ÷ ${totalIncome.toLocaleString('zh-TW')}) × 100%（門檻 ≥ ${thresholds.savingsGreen}% 綠 / ≥ ${thresholds.savingsOrange}% 橘）`,
        progressPercent: Math.min(100, Math.max(0, savingsRate)),
        adviceText
      });
    }

    // 2. 負債比率
    if (totalAssets <= 0) {
      metrics.push({
        key: 'debt',
        title: '負債比率',
        valueText: '—',
        status: 'neutral',
        badgeText: '⚪ 資料不足',
        formulaText: `公式：負債總額 ${debtTotal.toLocaleString('zh-TW')} ÷ 總資產 ${totalAssets.toLocaleString('zh-TW')}`,
        progressPercent: 0,
        adviceText: '暫無足夠資料可供計算（總資產為 0）。'
      });
    } else {
      const debtRatio = (debtTotal / totalAssets) * 100;
      let status = 'red';
      let badgeText = '🔴 警示紅';
      let adviceText = `負債比率超過 ${thresholds.debtOrange}%，財務槓桿偏高，建議優先加速清償分期或高利負債。`;
      if (debtRatio <= thresholds.debtGreen) {
        status = 'green';
        badgeText = '🟢 健康綠';
        adviceText = debtTotal === 0
          ? '目前無負債壓力，財務結構相當穩健！'
          : '負債比率控制在安全範圍內，還款壓力低。';
      } else if (debtRatio <= thresholds.debtOrange) {
        status = 'orange';
        badgeText = '🟠 注意橘';
        adviceText = `負債比率略高，建議控管新增分期，將負債比降至 ${thresholds.debtGreen}% 以下。`;
      }
      metrics.push({
        key: 'debt',
        title: '負債比率',
        valueText: `${debtRatio.toFixed(1)}%`,
        status,
        badgeText,
        formulaText: `公式：(${debtTotal.toLocaleString('zh-TW')} ÷ ${totalAssets.toLocaleString('zh-TW')}) × 100%（門檻 ≤ ${thresholds.debtGreen}% 綠 / ≤ ${thresholds.debtOrange}% 橘）`,
        progressPercent: Math.min(100, Math.max(0, debtRatio)),
        adviceText
      });
    }

    // 3. 投資資產佔比
    if (totalAssets <= 0) {
      metrics.push({
        key: 'invest',
        title: '投資資產佔比',
        valueText: '—',
        status: 'neutral',
        badgeText: '⚪ 資料不足',
        formulaText: `公式：投資資產 ÷ 總資產 ${totalAssets.toLocaleString('zh-TW')}`,
        progressPercent: 0,
        adviceText: '暫無足夠資料可供計算（總資產為 0）。'
      });
    } else {
      const investValue = stockValueTwd + (includeFx ? fxValueTwd : 0);
      const investRatio = (investValue / totalAssets) * 100;
      const scopeLabel = includeFx ? '股票＋外幣' : '股票市值';
      let status = 'green';
      let badgeText = '🟢 健康綠';
      let adviceText = '投資資產與流動現金比例均衡，兼顧成長性與安全緩衝。';

      if (investRatio < thresholds.investRedLow) {
        status = 'red';
        badgeText = '🔴 警示紅';
        adviceText = '投資佔比偏低，流動資產過高、長期資產成長動能不足，建議適度規劃分批投資。';
      } else if (investRatio > thresholds.investRedHigh) {
        status = 'red';
        badgeText = '🔴 警示紅';
        adviceText = '投資佔比偏高，資產高度集中高波動市場，建議適度保留現金緩衝以降低風險。';
      } else if (investRatio < thresholds.investGreenLow) {
        status = 'orange';
        badgeText = '🟠 注意橘';
        adviceText = `投資佔比略低於 ${thresholds.investGreenLow}%，可逐步提高投資配置比重。`;
      } else if (investRatio > thresholds.investGreenHigh) {
        status = 'orange';
        badgeText = '🟠 注意橘';
        adviceText = `投資佔比略高於 ${thresholds.investGreenHigh}%，可留意市場波動並適度補充現金水位。`;
      }

      metrics.push({
        key: 'invest',
        title: '投資資產佔比',
        valueText: `${investRatio.toFixed(1)}%`,
        status,
        badgeText,
        formulaText: `公式：${scopeLabel} ${investValue.toLocaleString('zh-TW')} ÷ 總資產 ${totalAssets.toLocaleString('zh-TW')}（健康區間 ${thresholds.investGreenLow}%～${thresholds.investGreenHigh}%）`,
        progressPercent: Math.min(100, Math.max(0, investRatio)),
        adviceText
      });
    }

    // 4. 緊急預備金可支撐月數
    if (monthlyExpenseBase <= 0) {
      metrics.push({
        key: 'emergency',
        title: '緊急預備金可支撐月數',
        valueText: '—',
        status: 'neutral',
        badgeText: '⚪ 資料不足',
        formulaText: `公式：max(現金結餘 ${cashBalance.toLocaleString('zh-TW')}, 0) ÷ 月支出基準 0`,
        progressPercent: 0,
        adviceText: '暫無足夠資料可供計算（月支出基準為 0）。'
      });
    } else {
      const safeCash = Math.max(cashBalance, 0);
      const months = cashBalance < 0 ? 0 : safeCash / monthlyExpenseBase;
      const targetCash = Math.round(monthlyExpenseBase * thresholds.emergencyGreen);
      const shortfall = Math.max(targetCash - safeCash, 0);

      let status = 'red';
      let badgeText = '🔴 警示紅';
      let adviceText = `預備金低於 ${thresholds.emergencyOrange} 個月！建議目標 ${targetCash.toLocaleString('zh-TW')} 元（${thresholds.emergencyGreen} 個月），尚缺現金 ${shortfall.toLocaleString('zh-TW')} 元。`;

      if (months >= thresholds.emergencyGreen) {
        status = 'green';
        badgeText = '🟢 健康綠';
        adviceText = `緊急預備金充足（達 ${thresholds.emergencyGreen} 個月以上），具備良好的突發風險抵禦能力！`;
      } else if (months >= thresholds.emergencyOrange) {
        status = 'orange';
        badgeText = '🟠 注意橘';
        adviceText = `預備金處於基本水位，建議目標 ${targetCash.toLocaleString('zh-TW')} 元（${thresholds.emergencyGreen} 個月），尚缺現金 ${shortfall.toLocaleString('zh-TW')} 元。`;
      }

      const barPct = thresholds.emergencyGreen > 0
        ? Math.min(100, Math.max(0, (months / thresholds.emergencyGreen) * 100))
        : 100;

      metrics.push({
        key: 'emergency',
        title: '緊急預備金可支撐月數',
        valueText: `${months.toFixed(1)} 個月`,
        status,
        badgeText,
        formulaText: `公式：${safeCash.toLocaleString('zh-TW')} ÷ 月支出 ${monthlyExpenseBase.toLocaleString('zh-TW')}（門檻 ≥ ${thresholds.emergencyGreen} 個月綠 / ≥ ${thresholds.emergencyOrange} 個月橘）`,
        progressPercent: barPct,
        adviceText
      });
    }

    const greenCount = metrics.filter((m) => m.status === 'green').length;
    const orangeCount = metrics.filter((m) => m.status === 'orange').length;
    const redCount = metrics.filter((m) => m.status === 'red').length;
    const neutralCount = metrics.filter((m) => m.status === 'neutral').length;

    let summaryCountsText = `🟢 健康 ${greenCount} 項 ｜ 🟠 注意 ${orangeCount} 項 ｜ 🔴 警示 ${redCount} 項`;
    if (neutralCount > 0) {
      summaryCountsText += ` ｜ ⚪ 資料不足 ${neutralCount} 項`;
    }

    let summaryComment = '';
    if (neutralCount === 4) {
      summaryComment = '目前尚無足夠資料，請先新增收支或資產紀錄後再進行體檢。';
    } else if (redCount > 0) {
      summaryComment = `有 ${redCount} 項指標亮警示紅燈，建議優先補強現金緩衝或檢視投資集中度。`;
    } else if (orangeCount > 0) {
      summaryComment = `無紅燈警示，另有 ${orangeCount} 項指標為注意橘燈，可依建議微調改善。`;
    } else {
      summaryComment = '所有有效指標皆為健康綠燈，財務體質非常穩健！';
    }

    return {
      metrics,
      greenCount,
      orangeCount,
      redCount,
      neutralCount,
      summaryCountsText,
      summaryComment
    };
  }

  /**
   * 獨立配息輸入驗證純函式（不操作 DOM）
   */
  function validateDividendInput(mode, rawValue) {
    const str = rawValue === null || rawValue === undefined ? '' : String(rawValue).trim();
    if (str === '') {
      return { valid: true, error: '', value: 0 };
    }
    const num = Number(str);
    if (!Number.isFinite(num) || num < 0) {
      return { valid: false, error: '請輸入大於或等於 0 的數字', value: 0 };
    }
    if (mode === 'yield' && num > 100) {
      return { valid: false, error: '殖利率須介於 0 到 100 之間，請確認是否誤選單位', value: 0 };
    }
    return { valid: true, error: '', value: num };
  }

  /**
   * 獨立持股股息與被動收入計算純函式（不操作 DOM，不修改原陣列）
   */
  function calculateDividendSummary(stockSummaries, dividendEntries, options, usdRate, totalExpense) {
    const list = Array.isArray(stockSummaries) ? stockSummaries : [];
    const entries = dividendEntries && typeof dividendEntries === 'object' ? dividendEntries : {};
    const includeUsTax = Boolean(options && options.includeUsTax);
    const taxFactor = includeUsTax ? 0.7 : 1;

    const hasValidUsdRate = typeof usdRate === 'number' && Number.isFinite(usdRate) && usdRate > 0;
    const hasUsStocks = list.some((s) => s.market === 'US');
    const missingUsdRate = hasUsStocks && !hasValidUsdRate;

    const customExpRaw = options && options.customMonthlyExpense !== undefined && options.customMonthlyExpense !== null
      ? String(options.customMonthlyExpense).trim()
      : '';
    const customExpNum = customExpRaw !== '' ? Number(customExpRaw) : NaN;
    const hasValidCustomExp = customExpRaw !== '' && Number.isInteger(customExpNum) && customExpNum > 0;
    const monthlyExpenseBase = hasValidCustomExp ? customExpNum : (Number(totalExpense) || 0);

    const itemsWithoutShare = list.map((s) => {
      const key = `${s.market}:${s.symbol}`;
      const entry = entries[key] || { mode: 'perShare', value: '' };
      const mode = entry.mode === 'yield' ? 'yield' : 'perShare';
      const check = validateDividendInput(mode, entry.value);
      const val = check.valid ? check.value : 0;

      let annualTwd = 0;
      if (mode === 'perShare') {
        if (s.market === 'US') {
          annualTwd = hasValidUsdRate
            ? Math.round(s.totalShares * val * usdRate * taxFactor)
            : 0;
        } else {
          annualTwd = Math.round(s.totalShares * val);
        }
      } else {
        const factor = s.market === 'US' ? taxFactor : 1;
        annualTwd = Math.round(s.marketValueTwd * (val / 100) * factor);
      }

      return {
        key,
        market: s.market,
        symbol: s.symbol,
        name: s.name,
        totalShares: s.totalShares,
        marketValueTwd: s.marketValueTwd,
        mode,
        rawValue: entry.value !== undefined && entry.value !== null ? String(entry.value) : '',
        annualTwd
      };
    });

    const totalAnnualTwd = itemsWithoutShare.reduce((sum, item) => sum + item.annualTwd, 0);
    const items = itemsWithoutShare.map((item) => ({
      ...item,
      contributionPercent: totalAnnualTwd > 0 ? (item.annualTwd / totalAnnualTwd) * 100 : 0
    }));

    const monthlyAvgTwd = Math.round(totalAnnualTwd / 12);
    const coveragePercent = monthlyExpenseBase > 0
      ? ((totalAnnualTwd / 12) / monthlyExpenseBase) * 100
      : null;

    return {
      items,
      totalAnnualTwd,
      monthlyAvgTwd,
      coveragePercent,
      monthlyExpenseBase,
      usdRate: hasValidUsdRate ? usdRate : null,
      includeUsTax,
      missingUsdRate
    };
  }

  // ---------------------------------------------------------------------------
  // Firebase 初始化與登入／權限流程（保留既有穩定運作）
  // ---------------------------------------------------------------------------
  async function ensureFirebaseInitialized() {
    if (state.app && state.auth && state.db && state.sdk) return;

    if (typeof firebaseConfig === 'undefined' || !firebaseConfig || !firebaseConfig.apiKey) {
      throw new Error('找不到有效的 firebaseConfig 設定。');
    }

    const [appMod, authMod, firestoreMod] = await Promise.all([
      import(`${FIREBASE_CDN}/firebase-app.js`),
      import(`${FIREBASE_CDN}/firebase-auth.js`),
      import(`${FIREBASE_CDN}/firebase-firestore.js`)
    ]);

    state.sdk = { app: appMod, auth: authMod, firestore: firestoreMod };
    const existing = appMod.getApps();
    state.app = existing.length > 0 ? existing[0] : appMod.initializeApp(firebaseConfig);
    state.auth = authMod.getAuth(state.app);
    state.db = firestoreMod.getFirestore(state.app);
  }

  async function loadAccessControlAndResolveRole(user) {
    if (!user) {
      state.role = 'guest';
      return;
    }

    const email = normalizeEmail(user.email);
    const { doc, getDoc, setDoc } = state.sdk.firestore;
    const configRef = doc(state.db, 'accessControl', 'config');

    try {
      const snap = await getDoc(configRef);
      if (snap.exists()) {
        const data = snap.data();
        state.accessConfig = {
          ownerUid: data.ownerUid || null,
          ownerEmail: data.ownerEmail ? normalizeEmail(data.ownerEmail) : OWNER_EMAIL,
          whitelist: normalizeWhitelistMap(data.whitelist)
        };
      } else if (email === OWNER_EMAIL) {
        const initialConfig = {
          ownerUid: user.uid,
          ownerEmail: OWNER_EMAIL,
          whitelist: { ...DEFAULT_WHITELIST },
          updatedAt: new Date().toISOString()
        };
        await setDoc(configRef, initialConfig);
        state.accessConfig = initialConfig;
      } else {
        state.accessConfig = {
          ownerUid: null,
          ownerEmail: OWNER_EMAIL,
          whitelist: { ...DEFAULT_WHITELIST }
        };
      }
    } catch (err) {
      console.warn('[Auth] 無法讀取 accessControl/config:', err);
      if (email === OWNER_EMAIL) {
        state.role = 'owner';
      } else if (DEFAULT_WHITELIST[email]) {
        state.role = DEFAULT_WHITELIST[email];
      } else {
        state.role = 'denied';
      }
      return;
    }

    if (email === OWNER_EMAIL || (state.accessConfig.ownerUid && state.accessConfig.ownerUid === user.uid)) {
      state.role = 'owner';
      return;
    }

    const listedRole = email ? state.accessConfig.whitelist[email] : null;
    if (listedRole === 'write' || listedRole === 'read') {
      state.role = listedRole;
    } else {
      state.role = 'denied';
    }
  }

  async function loadAllCollections() {
    if (state.role !== 'owner' && state.role !== 'write' && state.role !== 'read') {
      state.transactions = [];
      state.stocks = [];
      state.fxAssets = [];
      state.installments = [];
      return;
    }

    const { collection, getDocs } = state.sdk.firestore;
    try {
      const [txSnap, stockSnap, fxSnap, instSnap, goalSnap] = await Promise.all([
        getDocs(collection(state.db, 'transactions')),
        getDocs(collection(state.db, 'stocks')),
        getDocs(collection(state.db, 'fxAssets')),
        getDocs(collection(state.db, 'installments')),
        getDocs(collection(state.db, 'goals'))
      ]);

      state.transactions = txSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || '')));
      state.stocks = stockSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.buyDate || '').localeCompare(String(a.buyDate || '')));
      state.fxAssets = fxSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      state.installments = instSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      state.goals = goalSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    } catch (err) {
      console.warn('[Firestore] 讀取系統資料失敗:', err);
    }
  }

  // ---------------------------------------------------------------------------
  // UI 渲染（嚴格使用 textContent，不使用 innerHTML）
  // ---------------------------------------------------------------------------
  function renderHeaderAuth() {
    const badgeInfo = ROLE_LABELS[state.role] || ROLE_LABELS.guest;
    dom.authRoleBadge.className = badgeInfo.className;
    dom.authRoleBadge.textContent = badgeInfo.text;

    if (state.user) {
      dom.authEmailText.textContent = state.user.email || state.user.displayName || '已登入';
      dom.btnGoogleAuth.textContent = '登出';
    } else {
      dom.authEmailText.textContent = '尚未登入 Google 帳號';
      dom.btnGoogleAuth.textContent = 'Google 登入';
    }
  }

  function populateTxCategoryOptions(type, selectedCat = null) {
    const list = TX_CATEGORIES[type === 'income' ? 'income' : 'expense'];
    clearElement(dom.selectTxCategory);
    list.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = formatCategoryLabel(cat);
      dom.selectTxCategory.appendChild(opt);
    });
    if (selectedCat && list.includes(selectedCat)) {
      dom.selectTxCategory.value = selectedCat;
    }
  }

  function destroyCharts() {
    if (state.expenseCategoryChartInstance) {
      state.expenseCategoryChartInstance.destroy();
      state.expenseCategoryChartInstance = null;
    }
    if (state.incomeVsExpenseChartInstance) {
      state.incomeVsExpenseChartInstance.destroy();
      state.incomeVsExpenseChartInstance = null;
    }
  }

  function destroyAllocationChart() {
    if (state.allocationChartInstance) {
      state.allocationChartInstance.destroy();
      state.allocationChartInstance = null;
    }
  }

  function loadAllocationTargets() {
    try {
      const raw = localStorage.getItem(ALLOCATION_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_ALLOCATION_TARGETS };
      const parsed = JSON.parse(raw);
      return {
        cash: Number.isInteger(parsed.cash) ? parsed.cash : DEFAULT_ALLOCATION_TARGETS.cash,
        tw: Number.isInteger(parsed.tw) ? parsed.tw : DEFAULT_ALLOCATION_TARGETS.tw,
        us: Number.isInteger(parsed.us) ? parsed.us : DEFAULT_ALLOCATION_TARGETS.us,
        fx: Number.isInteger(parsed.fx) ? parsed.fx : DEFAULT_ALLOCATION_TARGETS.fx
      };
    } catch {
      return { ...DEFAULT_ALLOCATION_TARGETS };
    }
  }

  function saveAllocationTargets(targets) {
    try {
      localStorage.setItem(ALLOCATION_STORAGE_KEY, JSON.stringify(targets));
    } catch (err) {
      console.warn('[Allocation] 儲存目標比例失敗:', err);
    }
  }

  function syncAllocationInputsFromState() {
    dom.inputTargetCash.value = String(state.allocationTargets.cash);
    dom.inputTargetTw.value = String(state.allocationTargets.tw);
    dom.inputTargetUs.value = String(state.allocationTargets.us);
    dom.inputTargetFx.value = String(state.allocationTargets.fx);
  }

  function readAllocationTargetsFromInputs() {
    const parseIntVal = (inputEl) => {
      const raw = inputEl.value.trim();
      if (raw === '') return 0;
      const n = Number(raw);
      return Number.isFinite(n) ? Math.trunc(n) : 0;
    };
    return {
      cash: parseIntVal(dom.inputTargetCash),
      tw: parseIntVal(dom.inputTargetTw),
      us: parseIntVal(dom.inputTargetUs),
      fx: parseIntVal(dom.inputTargetFx)
    };
  }

  function renderAllocationSection(txSummary, stockSummary, fxSummary) {
    destroyAllocationChart();

    const currentAmounts = buildCurrentAssetAmounts(txSummary, stockSummary, fxSummary);
    const result = calculateAllocationRebalance(currentAmounts, state.allocationTargets);

    if (currentAmounts.rawCash < 0) {
      dom.allocCashNegativeNote.textContent = `提醒：目前收支結餘為負數（${currentAmounts.rawCash.toLocaleString('zh-TW')} 元），資產配置試算中現金暫以 0 元計入。`;
      dom.allocCashNegativeNote.style.display = 'block';
    } else {
      dom.allocCashNegativeNote.style.display = 'none';
    }

    if (result.isValidTarget) {
      dom.allocSumStatus.className = 'alloc-sum-status alloc-sum-valid';
      dom.allocSumStatus.textContent = `目前目標加總：${result.targetSum}%（總和正確）`;
    } else {
      const diff = Math.abs(100 - result.targetSum);
      dom.allocSumStatus.className = 'alloc-sum-status alloc-sum-invalid';
      dom.allocSumStatus.textContent = `目前目標加總：${result.targetSum}%｜目標比例總和必須剛好等於 100%，目前相差 ${diff}%（再平衡試算暫停套用）`;
    }

    if (currentAmounts.total === 0) {
      dom.allocEmptyHint.style.display = 'block';
      dom.allocChartWrap.style.display = 'none';
    } else {
      dom.allocEmptyHint.style.display = 'none';
      dom.allocChartWrap.style.display = 'block';

      if (typeof window.Chart === 'function') {
        const nonZeroRows = result.rows.filter((r) => r.currentAmount > 0);
        state.allocationChartInstance = new window.Chart(dom.allocationDoughnutChart, {
          type: 'doughnut',
          data: {
            labels: nonZeroRows.map((r) => r.label),
            datasets: [{
              data: nonZeroRows.map((r) => r.currentAmount),
              backgroundColor: nonZeroRows.map((r) => r.color),
              borderWidth: 3,
              borderColor: '#FFFFFF'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: '#3D3430', font: { weight: 'bold' } }
              },
              tooltip: {
                callbacks: {
                  label(ctx) {
                    const row = nonZeroRows[ctx.dataIndex];
                    if (!row) return '';
                    return `${row.label}：${row.currentAmount.toLocaleString('zh-TW')} 元（佔 ${row.actualPercent.toFixed(1)}%）`;
                  }
                }
              }
            }
          }
        });
      }
    }

    dom.allocTableWrap.style.display = 'block';

    clearElement(dom.allocTableBody);
    result.rows.forEach((row) => {
      const tr = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.textContent = row.label;

      const tdCurrent = document.createElement('td');
      tdCurrent.textContent = `${row.currentAmount.toLocaleString('zh-TW')} 元`;

      const tdActual = document.createElement('td');
      tdActual.textContent = `${row.actualPercent.toFixed(1)}%`;

      const tdTargetPct = document.createElement('td');
      tdTargetPct.textContent = `${row.targetPercent}%`;

      const tdDrift = document.createElement('td');
      const driftSign = row.driftPercent > 0 ? '+' : '';
      tdDrift.textContent = `${driftSign}${row.driftPercent.toFixed(1)}%`;

      const tdTargetAmt = document.createElement('td');
      tdTargetAmt.textContent = row.targetAmount !== null
        ? `${row.targetAmount.toLocaleString('zh-TW')} 元`
        : '—';

      const tdAction = document.createElement('td');
      const badge = document.createElement('span');
      if (row.actionType === 'buy') {
        badge.className = 'alloc-badge alloc-badge-buy';
        badge.textContent = `📈 建議買進 +${row.adjustAmount.toLocaleString('zh-TW')} 元`;
      } else if (row.actionType === 'sell') {
        badge.className = 'alloc-badge alloc-badge-sell';
        badge.textContent = `📉 建議賣出 ${row.adjustAmount.toLocaleString('zh-TW')} 元`;
      } else if (row.actionType === 'hold') {
        badge.className = 'alloc-badge alloc-badge-hold';
        badge.textContent = '✅ 維持現狀';
      } else {
        badge.className = 'alloc-badge alloc-badge-hold';
        badge.textContent = '請先調整總和至 100%';
      }
      tdAction.appendChild(badge);

      tr.appendChild(tdName);
      tr.appendChild(tdCurrent);
      tr.appendChild(tdActual);
      tr.appendChild(tdTargetPct);
      tr.appendChild(tdDrift);
      tr.appendChild(tdTargetAmt);
      tr.appendChild(tdAction);
      dom.allocTableBody.appendChild(tr);
    });
  }

  function renderCharts(txSummary) {
    destroyCharts();

    const expenseEntries = Object.entries(txSummary.expenseByCategory).filter(([, amt]) => amt > 0);
    const hasData = txSummary.totalIncome > 0 || txSummary.totalExpense > 0;

    if (!hasData) {
      dom.chartsEmptyState.textContent = '尚無收支紀錄，新增收支後將自動產生圖表。';
      dom.chartsEmptyState.style.display = 'block';
      dom.chartsGrid.style.display = 'none';
      return;
    }

    if (typeof window.Chart !== 'function') {
      dom.chartsEmptyState.textContent = 'Chart.js 載入失敗，請檢查網路連線。';
      dom.chartsEmptyState.style.display = 'block';
      dom.chartsGrid.style.display = 'none';
      return;
    }

    dom.chartsEmptyState.style.display = 'none';
    dom.chartsGrid.style.display = 'grid';

    state.expenseCategoryChartInstance = new window.Chart(dom.expenseCategoryChart, {
      type: 'doughnut',
      data: {
        labels: expenseEntries.length > 0 ? expenseEntries.map(([cat]) => formatCategoryLabel(cat)) : ['尚無支出'],
        datasets: [{
          data: expenseEntries.length > 0 ? expenseEntries.map(([, amt]) => amt) : [1],
          backgroundColor: expenseEntries.length > 0
            ? expenseEntries.map(([cat]) => CATEGORY_COLORS[cat] || '#CBD5E1')
            : ['#F3E8DF'],
          borderWidth: 3,
          borderColor: '#FFFFFF'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#3D3430', font: { weight: 'bold' } }
          },
          tooltip: {
            callbacks: {
              label(ctx) {
                if (expenseEntries.length === 0) return '尚無支出';
                const [cat, amt] = expenseEntries[ctx.dataIndex];
                const pct = txSummary.totalExpense > 0
                  ? ((amt / txSummary.totalExpense) * 100).toFixed(1)
                  : '0.0';
                return `${formatCategoryLabel(cat)}：${amt.toLocaleString('zh-TW')} 元（佔 ${pct}%）`;
              }
            }
          }
        }
      }
    });

    const totalFlow = txSummary.totalIncome + txSummary.totalExpense;
    state.incomeVsExpenseChartInstance = new window.Chart(dom.incomeVsExpenseChart, {
      type: 'bar',
      data: {
        labels: ['💵 總收入', '💸 總支出'],
        datasets: [{
          label: '金額 (TWD)',
          data: [txSummary.totalIncome, txSummary.totalExpense],
          backgroundColor: ['#6EE7B7', '#FF8FA3'],
          borderRadius: 10
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label(ctx) {
                const val = Number(ctx.raw) || 0;
                const pct = totalFlow > 0 ? ((val / totalFlow) * 100).toFixed(1) : '0.0';
                return `${ctx.label}：${val.toLocaleString('zh-TW')} 元（佔總收支 ${pct}%）`;
              }
            }
          }
        },
        scales: {
          x: {
            ticks: { color: '#3D3430', font: { weight: 'bold' } },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            ticks: { color: '#786B65' },
            grid: { color: 'rgba(61, 52, 48, 0.08)' }
          }
        }
      }
    });
  }

  function getTxFilterCriteria() {
    return {
      startDate: dom.txFilterStartDate.value,
      endDate: dom.txFilterEndDate.value,
      type: dom.txFilterType.value,
      category: dom.txFilterCategory.value,
      keyword: dom.txFilterKeyword.value,
      sortBy: dom.txFilterSort.value
    };
  }

  function resetTxFilters() {
    dom.txFilterStartDate.value = '';
    dom.txFilterEndDate.value = '';
    dom.txFilterType.value = 'all';
    dom.txFilterCategory.value = 'all';
    dom.txFilterKeyword.value = '';
    dom.txFilterSort.value = 'date_desc';
    dom.txFilterDateError.textContent = '';
  }

  function renderTransactionsSection(txSummary) {
    dom.txTotalIncome.textContent = `${txSummary.totalIncome.toLocaleString('zh-TW')} 元`;
    dom.txTotalExpense.textContent = `${txSummary.totalExpense.toLocaleString('zh-TW')} 元`;
    dom.txNetBalance.textContent = `${txSummary.netBalance.toLocaleString('zh-TW')} 元`;

    const criteria = getTxFilterCriteria();
    if (criteria.startDate && criteria.endDate && criteria.startDate > criteria.endDate) {
      dom.txFilterDateError.textContent = '開始日期不可晚於結束日期';
    } else {
      dom.txFilterDateError.textContent = '';
    }

    const filtered = filterAndSortTransactions(state.transactions, criteria);
    const subtotal = calculateFilteredTxSubtotal(filtered);

    dom.txFilterSummaryBar.textContent = `符合筆數（共 ${subtotal.count} 筆）｜篩選收入合計：${subtotal.incomeTotal.toLocaleString('zh-TW')} 元｜篩選支出合計：${subtotal.expenseTotal.toLocaleString('zh-TW')} 元｜篩選淨額：${subtotal.netTotal.toLocaleString('zh-TW')} 元`;

    clearElement(dom.txListContainer);
    if (state.transactions.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前尚無收支紀錄。';
      dom.txListContainer.appendChild(emptyEl);
      return;
    }

    if (filtered.length === 0) {
      const noMatchEl = document.createElement('div');
      noMatchEl.className = 'empty-hint';
      noMatchEl.textContent = '找不到符合條件的收支紀錄，請調整篩選條件或點選重設';
      dom.txListContainer.appendChild(noMatchEl);
      return;
    }

    const writable = canWrite();
    filtered.forEach((tx) => {
      const row = document.createElement('div');
      row.className = 'data-row';

      const info = document.createElement('div');
      const main = document.createElement('div');
      main.className = 'data-row-main';
      const typeLabel = tx.type === 'income' ? '收入' : '支出';
      main.textContent = `[${typeLabel}] ${tx.title} — ${Number(tx.amount).toLocaleString('zh-TW')} 元`;

      const sub = document.createElement('div');
      sub.className = 'data-row-sub';
      sub.textContent = `日期：${tx.date || '未填'} ｜ 分類：${formatCategoryLabel(tx.category || '其他')}`;

      info.appendChild(main);
      info.appendChild(sub);
      row.appendChild(info);

      if (writable) {
        const actions = document.createElement('div');
        actions.className = 'row-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = '編輯';
        editBtn.addEventListener('click', () => startEditTx(tx));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger';
        delBtn.textContent = '刪除';
        delBtn.addEventListener('click', () => handleDeleteDoc('transactions', tx.id, () => {
          state.transactions = state.transactions.filter((t) => t.id !== tx.id);
        }));

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        row.appendChild(actions);
      }

      dom.txListContainer.appendChild(row);
    });
  }

  function renderStocksSection(stockSummary, usdRate) {
    clearElement(dom.stockSummaryContainer);
    const writable = canWrite();
    dom.btnRefreshStockPrices.style.display = writable ? 'inline-block' : 'none';

    if (stockSummary.summaries.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前尚無股票持倉。';
      dom.stockSummaryContainer.appendChild(emptyEl);
    } else {
      stockSummary.summaries.forEach((s) => {
        const row = document.createElement('div');
        row.className = 'data-row';

        const info = document.createElement('div');
        const main = document.createElement('div');
        main.className = 'data-row-main';
        const unit = s.market === 'US' ? 'USD' : 'TWD';
        main.textContent = `${s.symbol} ${s.name}（${s.market === 'US' ? '美股' : '台股'}）｜ 目前現價：${s.currentPrice.toLocaleString('zh-TW', { maximumFractionDigits: 4 })} ${unit}`;

        const sub = document.createElement('div');
        sub.className = 'data-row-sub';
        const sign = s.unrealizedPnL >= 0 ? '+' : '';
        const fxNote = s.market === 'US' ? ` ｜ 台幣市值 ≈ ${s.marketValueTwd.toLocaleString('zh-TW')} 元（匯率 ${usdRate}）` : '';

        const baseText = document.createElement('span');
        baseText.textContent = `總股數 ${s.totalShares} ｜ 均價 ${s.avgCost.toFixed(2)} ${unit} ｜ 總成本 ${s.totalCost.toLocaleString('zh-TW', { maximumFractionDigits: 2 })} ${unit} ｜ 現價市值 ${s.marketValue.toLocaleString('zh-TW', { maximumFractionDigits: 2 })} ${unit} ｜ 損益 `;

        const pnlSpan = document.createElement('span');
        pnlSpan.className = s.unrealizedPnL >= 0 ? 'stock-pnl-positive' : 'stock-pnl-negative';
        pnlSpan.textContent = `${sign}${s.unrealizedPnL.toLocaleString('zh-TW', { maximumFractionDigits: 2 })} ${unit} (${sign}${s.returnRate.toFixed(2)}%)`;

        sub.appendChild(baseText);
        sub.appendChild(pnlSpan);
        if (fxNote) {
          const fxSpan = document.createElement('span');
          fxSpan.textContent = fxNote;
          sub.appendChild(fxSpan);
        }

        info.appendChild(main);
        info.appendChild(sub);
        row.appendChild(info);

        if (writable) {
          const actions = document.createElement('div');
          actions.className = 'row-actions';

          const manualBtn = document.createElement('button');
          manualBtn.type = 'button';
          manualBtn.className = 'btn btn-secondary btn-sm';
          manualBtn.textContent = '手動改價';

          const editor = document.createElement('div');
          editor.className = 'manual-price-editor';
          editor.style.display = 'none';

          const priceInput = document.createElement('input');
          priceInput.type = 'number';
          priceInput.className = 'manual-price-input';
          priceInput.min = '0.0001';
          priceInput.step = 'any';
          priceInput.value = String(s.currentPrice || '');

          const saveBtn = document.createElement('button');
          saveBtn.type = 'button';
          saveBtn.className = 'btn btn-primary btn-sm';
          saveBtn.textContent = '儲存';

          const cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'btn btn-secondary btn-sm';
          cancelBtn.textContent = '取消';

          manualBtn.addEventListener('click', () => {
            manualBtn.style.display = 'none';
            editor.style.display = 'inline-flex';
            priceInput.focus();
          });

          cancelBtn.addEventListener('click', () => {
            editor.style.display = 'none';
            manualBtn.style.display = 'inline-block';
          });

          saveBtn.addEventListener('click', async () => {
            const nextPrice = Number(priceInput.value.trim());
            if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
              dom.stockPriceStatus.textContent = '手動改價失敗：請輸入大於 0 的有效股價。';
              priceInput.focus();
              return;
            }
            saveBtn.disabled = true;
            try {
              const nowText = new Date().toLocaleTimeString('zh-TW', { hour12: false });
              await updateSymbolCurrentPrice(s.market, s.symbol, nextPrice, new Date().toISOString());
              dom.stockPriceStatus.textContent = `已手動更新 ${s.symbol} 現價為 ${nextPrice}（${nowText}）`;
              renderDashboardAndOverview();
            } catch (err) {
              console.error('[Stock] 手動改價失敗:', err);
              dom.stockPriceStatus.textContent = '手動改價寫入失敗，請確認網路或權限。';
            } finally {
              saveBtn.disabled = false;
            }
          });

          editor.appendChild(priceInput);
          editor.appendChild(saveBtn);
          editor.appendChild(cancelBtn);
          actions.appendChild(manualBtn);
          actions.appendChild(editor);
          row.appendChild(actions);
        }

        dom.stockSummaryContainer.appendChild(row);
      });
    }

    clearElement(dom.stockLotsContainer);
    if (state.stocks.length === 0) {
      const emptyLot = document.createElement('div');
      emptyLot.className = 'data-row-sub';
      emptyLot.textContent = '尚無分批買入明細。';
      dom.stockLotsContainer.appendChild(emptyLot);
      return;
    }

    state.stocks.forEach((lot) => {
      const row = document.createElement('div');
      row.className = 'data-row';

      const info = document.createElement('div');
      const main = document.createElement('div');
      main.className = 'data-row-main';
      main.textContent = `${lot.symbol} ${lot.name} — 買入 ${lot.shares} 股 @ ${lot.buyPrice}`;

      const sub = document.createElement('div');
      sub.className = 'data-row-sub';
      sub.textContent = `市場：${lot.market === 'US' ? '美股 (USD)' : '台股 (TWD)'} ｜ 買入日：${lot.buyDate} ｜ 現價：${lot.currentPrice}`;

      info.appendChild(main);
      info.appendChild(sub);
      row.appendChild(info);

      if (writable) {
        const actions = document.createElement('div');
        actions.className = 'row-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = '編輯';
        editBtn.addEventListener('click', () => startEditStock(lot));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger';
        delBtn.textContent = '刪除';
        delBtn.addEventListener('click', () => handleDeleteDoc('stocks', lot.id, () => {
          state.stocks = state.stocks.filter((x) => x.id !== lot.id);
        }));

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        row.appendChild(actions);
      }

      dom.stockLotsContainer.appendChild(row);
    });
  }

  function renderFxSection(fxSummary) {
    clearElement(dom.fxListContainer);
    if (fxSummary.items.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前尚無外幣持倉。';
      dom.fxListContainer.appendChild(emptyEl);
      return;
    }

    const writable = canWrite();
    fxSummary.items.forEach((fx) => {
      const row = document.createElement('div');
      row.className = 'data-row';

      const info = document.createElement('div');
      const main = document.createElement('div');
      main.className = 'data-row-main';
      main.textContent = `${fx.currency} ${fx.amount.toLocaleString('zh-TW')} ≈ ${fx.twdValue.toLocaleString('zh-TW')} TWD`;

      const sub = document.createElement('div');
      sub.className = 'data-row-sub';
      sub.textContent = `參考匯率：${fx.rate}`;

      info.appendChild(main);
      info.appendChild(sub);
      row.appendChild(info);

      if (writable) {
        const actions = document.createElement('div');
        actions.className = 'row-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = '編輯';
        editBtn.addEventListener('click', () => startEditFx(fx));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger';
        delBtn.textContent = '刪除';
        delBtn.addEventListener('click', () => handleDeleteDoc('fxAssets', fx.id, () => {
          state.fxAssets = state.fxAssets.filter((x) => x.id !== fx.id);
        }));

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        row.appendChild(actions);
      }

      dom.fxListContainer.appendChild(row);
    });
  }

  function loadHealthOptions() {
    try {
      const raw = localStorage.getItem(HEALTH_OPTIONS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_HEALTH_OPTIONS };
      const parsed = JSON.parse(raw);
      return {
        includeFx: Boolean(parsed.includeFx),
        customMonthlyExpense: parsed.customMonthlyExpense ? String(parsed.customMonthlyExpense) : ''
      };
    } catch {
      return { ...DEFAULT_HEALTH_OPTIONS };
    }
  }

  function saveHealthOptions(options) {
    try {
      localStorage.setItem(HEALTH_OPTIONS_STORAGE_KEY, JSON.stringify(options));
    } catch (err) {
      console.warn('[Health] 儲存體檢選項失敗:', err);
    }
  }

  function loadHealthThresholds() {
    try {
      const raw = localStorage.getItem(HEALTH_THRESHOLDS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_HEALTH_THRESHOLDS };
      const parsed = JSON.parse(raw);
      const check = validateHealthThresholds(parsed);
      return check.valid ? check.normalized : { ...DEFAULT_HEALTH_THRESHOLDS };
    } catch {
      return { ...DEFAULT_HEALTH_THRESHOLDS };
    }
  }

  function saveHealthThresholds(thresholds) {
    try {
      localStorage.setItem(HEALTH_THRESHOLDS_STORAGE_KEY, JSON.stringify(thresholds));
    } catch (err) {
      console.warn('[Health] 儲存自訂門檻失敗:', err);
    }
  }

  function syncHealthInputsFromState() {
    dom.chkHealthIncludeFx.checked = Boolean(state.healthOptions.includeFx);
    dom.inputHealthCustomExpense.value = state.healthOptions.customMonthlyExpense || '';
    dom.healthCustomExpenseError.textContent = '';

    dom.thSavingsGreen.value = String(state.healthThresholds.savingsGreen);
    dom.thSavingsOrange.value = String(state.healthThresholds.savingsOrange);
    dom.thDebtGreen.value = String(state.healthThresholds.debtGreen);
    dom.thDebtOrange.value = String(state.healthThresholds.debtOrange);
    dom.thInvestRedLow.value = String(state.healthThresholds.investRedLow);
    dom.thInvestGreenLow.value = String(state.healthThresholds.investGreenLow);
    dom.thInvestGreenHigh.value = String(state.healthThresholds.investGreenHigh);
    dom.thInvestRedHigh.value = String(state.healthThresholds.investRedHigh);
    dom.thEmergencyGreen.value = String(state.healthThresholds.emergencyGreen);
    dom.thEmergencyOrange.value = String(state.healthThresholds.emergencyOrange);

    dom.thSavingsError.textContent = '';
    dom.thDebtError.textContent = '';
    dom.thInvestError.textContent = '';
    dom.thEmergencyError.textContent = '';
  }

  function renderHealthCheckSection(txSummary, overview, fxSummary) {
    const result = calculateFinancialHealth(
      txSummary,
      overview,
      fxSummary,
      state.healthOptions,
      state.healthThresholds
    );

    dom.healthSummaryCounts.textContent = result.summaryCountsText;
    dom.healthSummaryComment.textContent = result.summaryComment;

    clearElement(dom.healthCardsGrid);
    result.metrics.forEach((m) => {
      const card = document.createElement('div');
      card.className = 'health-card';

      const header = document.createElement('div');
      header.className = 'health-card-header';

      const title = document.createElement('div');
      title.className = 'health-card-title';
      title.textContent = m.title;

      const badge = document.createElement('span');
      badge.className = `health-badge health-badge-${m.status}`;
      badge.textContent = m.badgeText;

      header.appendChild(title);
      header.appendChild(badge);

      const val = document.createElement('div');
      val.className = 'health-card-value';
      val.textContent = m.valueText;

      const formula = document.createElement('div');
      formula.className = 'data-row-sub';
      formula.textContent = m.formulaText;

      const track = document.createElement('div');
      track.className = 'health-progress-track';

      const fill = document.createElement('div');
      fill.className = `health-progress-fill health-fill-${m.status}`;
      fill.style.width = `${m.progressPercent}%`;
      track.appendChild(fill);

      const advice = document.createElement('div');
      advice.className = 'health-card-advice';
      advice.textContent = m.adviceText;

      card.appendChild(header);
      card.appendChild(val);
      card.appendChild(formula);
      card.appendChild(track);
      card.appendChild(advice);

      dom.healthCardsGrid.appendChild(card);
    });
  }

  function destroyDividendChart() {
    if (state.dividendChartInstance) {
      state.dividendChartInstance.destroy();
      state.dividendChartInstance = null;
    }
  }

  function loadDividendSettings() {
    try {
      const raw = localStorage.getItem(DIVIDEND_SETTINGS_STORAGE_KEY);
      if (!raw) return { includeUsTax: false, customMonthlyExpense: '', entries: {} };
      const parsed = JSON.parse(raw);
      return {
        includeUsTax: Boolean(parsed.includeUsTax),
        customMonthlyExpense: parsed.customMonthlyExpense ? String(parsed.customMonthlyExpense) : '',
        entries: parsed.entries && typeof parsed.entries === 'object' ? { ...parsed.entries } : {}
      };
    } catch {
      return { includeUsTax: false, customMonthlyExpense: '', entries: {} };
    }
  }

  function saveDividendSettings(settings) {
    try {
      localStorage.setItem(DIVIDEND_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch (err) {
      console.warn('[Dividend] 儲存配息設定失敗:', err);
    }
  }

  function syncDividendOptionInputsFromState() {
    dom.chkDivUsTax.checked = Boolean(state.dividendSettings.includeUsTax);
    dom.inputDivCustomExpense.value = state.dividendSettings.customMonthlyExpense || '';
    dom.divCustomExpenseError.textContent = '';
  }

  function renderDividendBarChart(divResult) {
    destroyDividendChart();
    if (typeof window.Chart !== 'function' || divResult.items.length === 0) return;

    const palette = ['#FF8FA3', '#7DD3FC', '#6EE7B7', '#C4B5FD', '#FDE047', '#F9A8D4'];
    state.dividendChartInstance = new window.Chart(dom.dividendBarChart, {
      type: 'bar',
      data: {
        labels: divResult.items.map((item) => item.symbol),
        datasets: [{
          label: '預估年領股息 (TWD)',
          data: divResult.items.map((item) => item.annualTwd),
          backgroundColor: divResult.items.map((_, idx) => palette[idx % palette.length]),
          borderRadius: 10
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label(ctx) {
                const item = divResult.items[ctx.dataIndex];
                if (!item) return '';
                return `${item.symbol} ${item.name}：${item.annualTwd.toLocaleString('zh-TW')} 元（佔 ${item.contributionPercent.toFixed(1)}%）`;
              }
            }
          }
        },
        scales: {
          x: {
            ticks: { color: '#3D3430', font: { weight: 'bold' } },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            ticks: { color: '#786B65' },
            grid: { color: 'rgba(61, 52, 48, 0.08)' }
          }
        }
      }
    });
  }

  function updateDividendKpisAndOutputs(txSummary, stockSummary, usdRate) {
    const divResult = calculateDividendSummary(
      stockSummary.summaries,
      state.dividendSettings.entries,
      state.dividendSettings,
      usdRate,
      txSummary.totalExpense
    );

    dom.divAnnualTotal.textContent = `${divResult.totalAnnualTwd.toLocaleString('zh-TW')} 元`;
    dom.divMonthlyAvg.textContent = `${divResult.monthlyAvgTwd.toLocaleString('zh-TW')} 元`;

    const taxLabel = divResult.includeUsTax ? '已扣美股 30% 預扣稅' : '稅前估算';
    const usdLabel = divResult.usdRate !== null ? `USD/TWD ${divResult.usdRate}` : 'USD 匯率暫缺';

    if (divResult.coveragePercent === null) {
      dom.divCoverageRate.textContent = '—';
      dom.divCoverageNote.textContent = `目前月支出為 0，暫無法計算覆蓋率 ｜ ${usdLabel} ｜ ${taxLabel}`;
    } else {
      dom.divCoverageRate.textContent = `${divResult.coveragePercent.toFixed(1)}%`;
      dom.divCoverageNote.textContent = `月支出基準 ${divResult.monthlyExpenseBase.toLocaleString('zh-TW')} 元 ｜ ${usdLabel} ｜ ${taxLabel}`;
    }

    if (divResult.missingUsdRate) {
      dom.divUsdWarning.textContent = '缺乏 USD 匯率，暫無法換算美股股息，請先於「外幣持倉」確認 USD 參考匯率。';
      dom.divUsdWarning.style.display = 'block';
    } else {
      dom.divUsdWarning.style.display = 'none';
    }

    divResult.items.forEach((item) => {
      const outEl = dom.dividendStockList.querySelector(`[data-div-output="${item.key}"]`);
      if (outEl) {
        outEl.textContent = `預估年領：${item.annualTwd.toLocaleString('zh-TW')} 元（佔總股息 ${item.contributionPercent.toFixed(1)}%）`;
      }
    });

    renderDividendBarChart(divResult);
  }

  function renderDividendSection(txSummary, stockSummary, usdRate) {
    const summaries = stockSummary.summaries || [];
    if (summaries.length === 0) {
      destroyDividendChart();
      dom.divEmptyState.style.display = 'block';
      dom.dividendMainGrid.style.display = 'none';
      clearElement(dom.dividendStockList);
      updateDividendKpisAndOutputs(txSummary, stockSummary, usdRate);
      return;
    }

    dom.divEmptyState.style.display = 'none';
    dom.dividendMainGrid.style.display = 'grid';

    clearElement(dom.dividendStockList);
    summaries.forEach((s) => {
      const key = `${s.market}:${s.symbol}`;
      const savedEntry = state.dividendSettings.entries[key] || { mode: 'perShare', value: '' };
      const mode = savedEntry.mode === 'yield' ? 'yield' : 'perShare';

      const card = document.createElement('div');
      card.className = 'dividend-stock-item';

      const header = document.createElement('div');
      header.className = 'dividend-stock-header';

      const title = document.createElement('div');
      title.className = 'data-row-main';
      title.textContent = `${s.symbol} ${s.name}`;

      const badge = document.createElement('span');
      badge.className = 'dividend-market-badge';
      badge.textContent = s.market === 'US' ? '美股' : '台股';

      header.appendChild(title);
      header.appendChild(badge);

      const meta = document.createElement('div');
      meta.className = 'data-row-sub';
      meta.textContent = `總股數：${s.totalShares} ｜ 目前台幣市值：${s.marketValueTwd.toLocaleString('zh-TW')} 元`;

      const inputRow = document.createElement('div');
      inputRow.className = 'dividend-input-row';

      const modeSelect = document.createElement('select');
      const optPerShare = document.createElement('option');
      optPerShare.value = 'perShare';
      optPerShare.textContent = '每股年配息';
      const optYield = document.createElement('option');
      optYield.value = 'yield';
      optYield.textContent = '現金殖利率 (%)';
      modeSelect.appendChild(optPerShare);
      modeSelect.appendChild(optYield);
      modeSelect.value = mode;

      const valInput = document.createElement('input');
      valInput.type = 'number';
      valInput.min = '0';
      valInput.step = 'any';
      valInput.placeholder = '0';
      valInput.value = savedEntry.value !== undefined && savedEntry.value !== null ? String(savedEntry.value) : '';
      valInput.style.width = '120px';

      const unitLabel = document.createElement('span');
      unitLabel.className = 'dividend-unit-label';
      const getUnitText = (m) => (m === 'yield' ? '%' : (s.market === 'US' ? '美元／股（USD）' : '元／股（TWD）'));
      unitLabel.textContent = getUnitText(mode);

      const errorDiv = document.createElement('div');
      errorDiv.className = 'field-error';

      const outputDiv = document.createElement('div');
      outputDiv.className = 'data-row-sub';
      outputDiv.setAttribute('data-div-output', key);

      const handleEntryChange = () => {
        const curMode = modeSelect.value === 'yield' ? 'yield' : 'perShare';
        unitLabel.textContent = getUnitText(curMode);
        const check = validateDividendInput(curMode, valInput.value);
        if (!check.valid) {
          errorDiv.textContent = check.error;
          return;
        }
        errorDiv.textContent = '';
        state.dividendSettings.entries[key] = {
          mode: curMode,
          value: valInput.value.trim()
        };
        saveDividendSettings(state.dividendSettings);

        const latestTxSummary = calculateTransactionSummary(state.transactions);
        const latestUsd = getUsdToTwdRate(state.fxAssets);
        const latestStocks = aggregateStocksBySymbol(state.stocks, latestUsd);
        updateDividendKpisAndOutputs(latestTxSummary, latestStocks, latestUsd);
      };

      modeSelect.addEventListener('change', handleEntryChange);
      valInput.addEventListener('input', handleEntryChange);

      inputRow.appendChild(modeSelect);
      inputRow.appendChild(valInput);
      inputRow.appendChild(unitLabel);

      card.appendChild(header);
      card.appendChild(meta);
      card.appendChild(inputRow);
      card.appendChild(errorDiv);
      card.appendChild(outputDiv);
      dom.dividendStockList.appendChild(card);
    });

    updateDividendKpisAndOutputs(txSummary, stockSummary, usdRate);
  }

  function renderGoalsSection(overview, txSummary) {
    clearElement(dom.goalsListContainer);
    if (state.goals.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前尚未設定儲蓄目標，請透過上方表單新增第一個目標！';
      dom.goalsListContainer.appendChild(emptyEl);
      return;
    }

    const basisLabels = {
      netWorth: '目前淨資產',
      cash: '現金結餘',
      custom: '自訂已存金額'
    };
    const writable = canWrite();

    state.goals.forEach((goal) => {
      const prog = calculateGoalProgress(goal, overview, txSummary);

      const card = document.createElement('div');
      card.className = 'goal-item-card';

      const header = document.createElement('div');
      header.className = 'goal-item-header';

      const title = document.createElement('div');
      title.className = 'goal-item-title';
      title.textContent = goal.name;

      const basisBadge = document.createElement('span');
      basisBadge.className = 'goal-basis-badge';
      basisBadge.textContent = basisLabels[prog.basis] || '目前淨資產';

      header.appendChild(title);
      header.appendChild(basisBadge);

      const amountsRow = document.createElement('div');
      amountsRow.className = 'goal-amounts-row';

      const amtText = document.createElement('span');
      amtText.textContent = `${prog.currentAmount.toLocaleString('zh-TW')} ／ ${prog.targetAmount.toLocaleString('zh-TW')} 元`;

      const pctText = document.createElement('span');
      pctText.textContent = `${prog.progressPercent.toFixed(1)}%`;

      amountsRow.appendChild(amtText);
      amountsRow.appendChild(pctText);

      const track = document.createElement('div');
      track.className = 'goal-progress-track';

      const fill = document.createElement('div');
      fill.className = prog.shortfall === 0 ? 'goal-progress-fill goal-fill-done' : 'goal-progress-fill goal-fill-active';
      fill.style.width = `${prog.progressPercent}%`;
      track.appendChild(fill);

      const detailLine = document.createElement('div');
      detailLine.className = 'data-row-sub';
      detailLine.textContent = `尚缺：${prog.shortfall.toLocaleString('zh-TW')} 元 ｜ 估算月投入：${prog.monthlyBasis.toLocaleString('zh-TW')} 元`;

      const etaBadge = document.createElement('span');
      etaBadge.className = `goal-eta-badge goal-eta-${prog.etaStatus}`;
      etaBadge.textContent = prog.etaText;

      card.appendChild(header);
      card.appendChild(amountsRow);
      card.appendChild(track);
      card.appendChild(detailLine);
      card.appendChild(etaBadge);

      if (writable) {
        const actions = document.createElement('div');
        actions.className = 'row-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = '編輯';
        editBtn.addEventListener('click', () => startEditGoal(goal));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger';
        delBtn.textContent = '刪除';
        delBtn.addEventListener('click', () => handleDeleteDoc('goals', goal.id, () => {
          state.goals = state.goals.filter((g) => g.id !== goal.id);
        }));

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        card.appendChild(actions);
      }

      dom.goalsListContainer.appendChild(card);
    });
  }

  function renderInstallmentsSection() {
    clearElement(dom.instListContainer);
    if (state.installments.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前尚無分期試算項目。';
      dom.instListContainer.appendChild(emptyEl);
      return;
    }

    const writable = canWrite();
    state.installments.forEach((inst) => {
      const calc = calculateInstallmentPlan(inst.principal, inst.periods, inst.annualRate);
      const row = document.createElement('div');
      row.className = 'data-row';

      const info = document.createElement('div');
      const main = document.createElement('div');
      main.className = 'data-row-main';
      main.textContent = `${inst.title} — 本金 ${Number(inst.principal).toLocaleString('zh-TW')} 元（${inst.periods} 期，年利率 ${inst.annualRate}%）`;

      const sub = document.createElement('div');
      sub.className = 'data-row-sub';
      const debtText = inst.includeInDebt !== false ? '計入負債' : '不計入負債';
      sub.textContent = `每期應繳 ${calc.monthlyPayment.toLocaleString('zh-TW')} 元 ｜ 總利息 ${calc.totalInterest.toLocaleString('zh-TW')} 元 ｜ 總還款 ${calc.totalRepayment.toLocaleString('zh-TW')} 元 ｜ ${debtText}`;

      info.appendChild(main);
      info.appendChild(sub);
      row.appendChild(info);

      if (writable) {
        const actions = document.createElement('div');
        actions.className = 'row-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = '編輯';
        editBtn.addEventListener('click', () => startEditInst(inst));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger';
        delBtn.textContent = '刪除';
        delBtn.addEventListener('click', () => handleDeleteDoc('installments', inst.id, () => {
          state.installments = state.installments.filter((x) => x.id !== inst.id);
        }));

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        row.appendChild(actions);
      }

      dom.instListContainer.appendChild(row);
    });
  }

  function renderPermissionCard() {
    const isOwner = state.role === 'owner';
    dom.ownerEmailDisplay.textContent = state.accessConfig.ownerEmail || OWNER_EMAIL;

    dom.inputWhitelistEmail.disabled = !isOwner;
    dom.selectWhitelistRole.disabled = !isOwner;
    dom.btnAddWhitelist.disabled = !isOwner;

    clearElement(dom.whitelistContainer);
    const entries = Object.entries(state.accessConfig.whitelist || {});

    if (entries.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前無其他授權帳號。';
      dom.whitelistContainer.appendChild(emptyEl);
      return;
    }

    entries.forEach(([email, perm]) => {
      const row = document.createElement('div');
      row.className = 'whitelist-row';

      const emailSpan = document.createElement('span');
      emailSpan.className = 'whitelist-email';
      emailSpan.textContent = email;

      const actions = document.createElement('div');
      actions.className = 'whitelist-actions';

      const roleSelect = document.createElement('select');
      roleSelect.disabled = !isOwner;

      const optWrite = document.createElement('option');
      optWrite.value = 'write';
      optWrite.textContent = '授權編輯（可讀寫）';
      const optRead = document.createElement('option');
      optRead.value = 'read';
      optRead.textContent = '授權檢視（唯讀）';

      roleSelect.appendChild(optWrite);
      roleSelect.appendChild(optRead);
      roleSelect.value = perm === 'read' ? 'read' : 'write';

      roleSelect.addEventListener('change', () => handleChangeWhitelistRole(email, roleSelect.value));
      actions.appendChild(roleSelect);

      if (isOwner) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn btn-danger';
        removeBtn.textContent = '移除';
        removeBtn.addEventListener('click', () => handleRemoveWhitelist(email));
        actions.appendChild(removeBtn);
      }

      row.appendChild(emailSpan);
      row.appendChild(actions);
      dom.whitelistContainer.appendChild(row);
    });
  }

  function renderDashboardAndOverview() {
    const txSummary = calculateTransactionSummary(state.transactions);
    const usdRate = getUsdToTwdRate(state.fxAssets);
    const stockSummary = aggregateStocksBySymbol(state.stocks, usdRate);
    const fxSummary = calculateFxSummary(state.fxAssets);
    const overview = calculateAssetOverview(txSummary, stockSummary, fxSummary, state.installments);

    dom.ovCashBalance.textContent = `${overview.cashBalance.toLocaleString('zh-TW')} 元`;
    dom.ovStockValue.textContent = `${overview.stockValueTwd.toLocaleString('zh-TW')} 元`;
    dom.ovFxValue.textContent = `${overview.fxValueTwd.toLocaleString('zh-TW')} 元`;
    dom.ovDebtTotal.textContent = `${overview.debtTotal.toLocaleString('zh-TW')} 元`;
    dom.ovTotalAssets.textContent = `${overview.totalAssets.toLocaleString('zh-TW')} 元`;
    dom.ovNetWorth.textContent = `${overview.netWorth.toLocaleString('zh-TW')} 元`;

    const writable = canWrite();
    dom.globalReadonlyBanner.style.display = state.role === 'read' ? 'inline' : 'none';
    document.querySelectorAll('.write-only-block').forEach((el) => {
      el.style.display = writable ? 'block' : 'none';
    });

    renderTransactionsSection(txSummary);
    renderCharts(txSummary);
    renderStocksSection(stockSummary, usdRate);
    renderFxSection(fxSummary);
    renderAllocationSection(txSummary, stockSummary, fxSummary);
    renderGoalsSection(overview, txSummary);
    renderHealthCheckSection(txSummary, overview, fxSummary);
    renderDividendSection(txSummary, stockSummary, usdRate);
    renderInstallmentsSection();
  }

  function renderAll() {
    renderHeaderAuth();

    if (state.role === 'guest') {
      destroyCharts();
      destroyAllocationChart();
      destroyDividendChart();
      dom.accessNoticeTitle.textContent = '請先登入 Google 帳號';
      dom.accessNoticeDesc.textContent = '本系統僅限擁有者與授權白名單帳號存取，未登入或未授權帳號一律禁止讀寫。';
      dom.accessNoticeCard.style.display = 'block';
      dom.systemDataSection.style.display = 'none';
      dom.permissionCard.style.display = 'none';
      return;
    }

    if (state.role === 'denied') {
      destroyCharts();
      destroyAllocationChart();
      destroyDividendChart();
      dom.accessNoticeTitle.textContent = '存取被拒（未在授權白名單內）';
      dom.accessNoticeDesc.textContent = `帳號 ${state.user ? state.user.email : ''} 未獲得系統擁有者授權，無法讀取或寫入任何資料。`;
      dom.accessNoticeCard.style.display = 'block';
      dom.systemDataSection.style.display = 'none';
      dom.permissionCard.style.display = 'none';
      return;
    }

    dom.accessNoticeCard.style.display = 'none';
    dom.systemDataSection.style.display = 'flex';
    dom.permissionCard.style.display = 'block';
    renderDashboardAndOverview();
    renderPermissionCard();
  }

  // ---------------------------------------------------------------------------
  // Firestore CRUD 操作
  // ---------------------------------------------------------------------------
  async function handleDeleteDoc(collectionName, docId, onLocalRemove) {
    if (!canWrite()) return;
    const { doc, deleteDoc } = state.sdk.firestore;
    try {
      await deleteDoc(doc(state.db, collectionName, docId));
      onLocalRemove();
      renderDashboardAndOverview();
    } catch (err) {
      console.error(`[Firestore] 刪除 ${collectionName} 失敗:`, err);
      alert('刪除失敗，目前帳號可能無寫入權限。');
    }
  }

  function startEditTx(tx) {
    state.editingTxId = tx.id;
    dom.inputTxDate.value = tx.date || getTodayString();
    const typeVal = tx.type === 'income' ? 'income' : 'expense';
    const radio = dom.formQuickTx.querySelector(`input[name="txType"][value="${typeVal}"]`);
    if (radio) radio.checked = true;
    populateTxCategoryOptions(typeVal, tx.category);
    dom.inputTxTitle.value = tx.title || '';
    dom.inputTxAmount.value = String(tx.amount || '');
    dom.btnAddTx.textContent = '更新收支';
    dom.btnCancelTxEdit.style.display = 'inline-block';
    dom.inputTxTitle.focus();
  }

  function cancelEditTx() {
    state.editingTxId = null;
    dom.formQuickTx.reset();
    dom.inputTxDate.value = getTodayString();
    populateTxCategoryOptions('expense');
    dom.btnAddTx.textContent = '新增收支';
    dom.btnCancelTxEdit.style.display = 'none';
    dom.txFormError.textContent = '';
  }

  async function handleSubmitTx(event) {
    event.preventDefault();
    dom.txFormError.textContent = '';
    if (!canWrite()) return;

    const date = dom.inputTxDate.value;
    const checkedType = dom.formQuickTx.querySelector('input[name="txType"]:checked');
    const type = checkedType ? checkedType.value : 'expense';
    const category = dom.selectTxCategory.value;
    const title = dom.inputTxTitle.value.trim();
    const amount = Number(dom.inputTxAmount.value.trim());

    if (!date) {
      dom.txFormError.textContent = '請選擇日期';
      return;
    }
    if (!title) {
      dom.txFormError.textContent = '請填寫項目名稱';
      dom.inputTxTitle.focus();
      return;
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      dom.txFormError.textContent = '金額須為大於 0 的正整數';
      dom.inputTxAmount.focus();
      return;
    }

    const { doc, setDoc } = state.sdk.firestore;
    const id = state.editingTxId || `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      date,
      type,
      category,
      title,
      amount,
      updatedBy: normalizeEmail(state.user.email),
      createdAt: state.editingTxId
        ? (state.transactions.find((t) => t.id === id)?.createdAt || new Date().toISOString())
        : new Date().toISOString()
    };

    try {
      await setDoc(doc(state.db, 'transactions', id), record);
      if (state.editingTxId) {
        state.transactions = state.transactions.map((t) => (t.id === id ? { id, ...record } : t));
      } else {
        state.transactions.unshift({ id, ...record });
      }
      state.transactions.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      cancelEditTx();
      renderDashboardAndOverview();
    } catch (err) {
      console.error('[Firestore] 儲存收支失敗:', err);
      dom.txFormError.textContent = '儲存失敗，請確認權限或網路連線。';
    }
  }

  function startEditStock(lot) {
    state.editingStockId = lot.id;
    dom.selectStockMarket.value = lot.market === 'US' ? 'US' : 'TW';
    dom.inputStockSymbol.value = lot.symbol || '';
    dom.inputStockName.value = lot.name || '';
    dom.inputStockBuyDate.value = lot.buyDate || getTodayString();
    dom.inputStockShares.value = String(lot.shares || '');
    dom.inputStockBuyPrice.value = String(lot.buyPrice || '');
    dom.inputStockCurrentPrice.value = String(lot.currentPrice || '');
    dom.btnAddStock.textContent = '更新買入紀錄';
    dom.btnCancelStockEdit.style.display = 'inline-block';
    dom.inputStockSymbol.focus();
  }

  function cancelEditStock() {
    state.editingStockId = null;
    dom.formStockLot.reset();
    dom.inputStockBuyDate.value = getTodayString();
    dom.btnAddStock.textContent = '新增買入紀錄';
    dom.btnCancelStockEdit.style.display = 'none';
    dom.stockFormError.textContent = '';
  }

  async function handleSubmitStock(event) {
    event.preventDefault();
    dom.stockFormError.textContent = '';
    if (!canWrite()) return;

    const market = dom.selectStockMarket.value === 'US' ? 'US' : 'TW';
    const symbol = dom.inputStockSymbol.value.trim().toUpperCase();
    const name = dom.inputStockName.value.trim();
    const buyDate = dom.inputStockBuyDate.value;
    const shares = Number(dom.inputStockShares.value.trim());
    const buyPrice = Number(dom.inputStockBuyPrice.value.trim());
    const currentPriceRaw = dom.inputStockCurrentPrice.value.trim();

    if (!symbol || !name || !buyDate) {
      dom.stockFormError.textContent = '請填寫股票代號、名稱與買入日期';
      return;
    }
    if (!Number.isFinite(shares) || shares <= 0 || !Number.isFinite(buyPrice) || buyPrice <= 0) {
      dom.stockFormError.textContent = '股數與買入單價須大於 0';
      return;
    }

    let currentPrice = buyPrice;
    if (currentPriceRaw !== '') {
      const parsedCurrent = Number(currentPriceRaw);
      if (!Number.isFinite(parsedCurrent) || parsedCurrent <= 0) {
        dom.stockFormError.textContent = '目前現價須大於 0（或留空沿用同檔現價）';
        return;
      }
      currentPrice = parsedCurrent;
    } else {
      const existingLot = state.stocks.find(
        (x) => x.market === market && String(x.symbol || '').toUpperCase() === symbol && Number(x.currentPrice) > 0
      );
      if (existingLot) {
        currentPrice = Number(existingLot.currentPrice);
      }
    }

    const { doc, setDoc } = state.sdk.firestore;
    const id = state.editingStockId || `stk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      market,
      symbol,
      name,
      buyDate,
      shares,
      buyPrice,
      currentPrice,
      updatedBy: normalizeEmail(state.user.email)
    };

    try {
      await setDoc(doc(state.db, 'stocks', id), record);
      if (state.editingStockId) {
        state.stocks = state.stocks.map((x) => (x.id === id ? { id, ...record } : x));
      } else {
        state.stocks.unshift({ id, ...record });
      }
      if (currentPriceRaw !== '') {
        await updateSymbolCurrentPrice(market, symbol, currentPrice, new Date().toISOString());
      }
      cancelEditStock();
      renderDashboardAndOverview();
    } catch (err) {
      console.error('[Firestore] 儲存股票失敗:', err);
      dom.stockFormError.textContent = '儲存失敗，請確認權限或網路連線。';
    }
  }

  // ---------------------------------------------------------------------------
  // 股票現價自動抓取（Yahoo Finance + CORS 雙備援，失敗保留原現價不歸零）
  // ---------------------------------------------------------------------------
  function buildYahooSymbols(market, symbol) {
    const clean = String(symbol || '').trim().toUpperCase();
    if (!clean) return [];
    if (market === 'US') return [clean];
    if (clean.endsWith('.TW') || clean.endsWith('.TWO')) return [clean];
    return [`${clean}.TW`, `${clean}.TWO`];
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchSingleStockQuote(market, symbol) {
    const candidates = buildYahooSymbols(market, symbol);
    for (const yahooSym of candidates) {
      const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=1d&range=1d`;
      const proxyUrls = [
        `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`
      ];

      for (const proxyUrl of proxyUrls) {
        try {
          const data = await fetchJsonWithTimeout(proxyUrl, 6000);
          const price = data && data.chart && Array.isArray(data.chart.result) && data.chart.result[0] && data.chart.result[0].meta
            ? data.chart.result[0].meta.regularMarketPrice
            : null;
          if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
            return price;
          }
        } catch {
          // 單一轉接失敗時自動嘗試下一個備援來源
        }
      }
    }
    return null;
  }

  async function updateSymbolCurrentPrice(market, symbol, newPrice, updatedAt) {
    const upperSym = String(symbol || '').trim().toUpperCase();
    const { doc, setDoc } = state.sdk.firestore;
    const targets = state.stocks.filter(
      (lot) => (lot.market === 'US' ? 'US' : 'TW') === market && String(lot.symbol || '').trim().toUpperCase() === upperSym
    );

    await Promise.all(targets.map(async (lot) => {
      lot.currentPrice = newPrice;
      lot.priceUpdatedAt = updatedAt;
      const { id, ...payload } = lot;
      await setDoc(doc(state.db, 'stocks', id), payload, { merge: true });
    }));
  }

  async function refreshAllStockPrices({ silent = false } = {}) {
    if (!canWrite() || state.stocks.length === 0) return;

    const uniqueMap = new Map();
    state.stocks.forEach((lot) => {
      const market = lot.market === 'US' ? 'US' : 'TW';
      const symbol = String(lot.symbol || '').trim().toUpperCase();
      if (symbol) uniqueMap.set(`${market}:${symbol}`, { market, symbol });
    });

    const items = Array.from(uniqueMap.values());
    if (items.length === 0) return;

    dom.btnRefreshStockPrices.disabled = true;
    dom.btnRefreshStockPrices.textContent = '更新中...';
    if (!silent) {
      dom.stockPriceStatus.textContent = '正在抓取最新股價...';
    }

    let successCount = 0;
    let failCount = 0;
    const nowIso = new Date().toISOString();

    try {
      await Promise.all(items.map(async ({ market, symbol }) => {
        const quote = await fetchSingleStockQuote(market, symbol);
        if (typeof quote === 'number' && Number.isFinite(quote) && quote > 0) {
          await updateSymbolCurrentPrice(market, symbol, quote, nowIso);
          successCount += 1;
        } else {
          failCount += 1;
        }
      }));

      const timeStr = new Date().toLocaleTimeString('zh-TW', { hour12: false });
      if (failCount === 0) {
        dom.stockPriceStatus.textContent = `最後更新：${timeStr}（已更新 ${successCount} 檔）`;
      } else if (successCount > 0) {
        dom.stockPriceStatus.textContent = `最後更新：${timeStr}（成功 ${successCount} 檔，${failCount} 檔連線失敗已保留原現價）`;
      } else {
        dom.stockPriceStatus.textContent = `報價暫時無法連線，已保留上次儲存的現價（${timeStr}）`;
      }

      renderDashboardAndOverview();
    } finally {
      dom.btnRefreshStockPrices.disabled = false;
      dom.btnRefreshStockPrices.textContent = '🔄 更新最新股價';
    }
  }

  function startEditFx(fx) {
    state.editingFxId = fx.id;
    dom.selectFxCurrency.value = fx.currency || 'USD';
    dom.inputFxAmount.value = String(fx.amount || '');
    dom.inputFxRate.value = String(fx.rate || '');
    dom.btnAddFx.textContent = '更新外幣';
    dom.btnCancelFxEdit.style.display = 'inline-block';
    dom.inputFxAmount.focus();
  }

  function cancelEditFx() {
    state.editingFxId = null;
    dom.formFxAsset.reset();
    dom.inputFxRate.value = String(DEFAULT_FX_RATES[dom.selectFxCurrency.value] || 32.5);
    dom.btnAddFx.textContent = '新增外幣';
    dom.btnCancelFxEdit.style.display = 'none';
    dom.fxFormError.textContent = '';
  }

  async function handleSubmitFx(event) {
    event.preventDefault();
    dom.fxFormError.textContent = '';
    if (!canWrite()) return;

    const currency = dom.selectFxCurrency.value;
    const amount = Number(dom.inputFxAmount.value.trim());
    const rate = Number(dom.inputFxRate.value.trim());

    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(rate) || rate <= 0) {
      dom.fxFormError.textContent = '持有金額與參考匯率皆須大於 0';
      return;
    }

    const { doc, setDoc } = state.sdk.firestore;
    const id = state.editingFxId || `fx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      currency,
      amount,
      rate,
      updatedBy: normalizeEmail(state.user.email)
    };

    try {
      await setDoc(doc(state.db, 'fxAssets', id), record);
      if (state.editingFxId) {
        state.fxAssets = state.fxAssets.map((x) => (x.id === id ? { id, ...record } : x));
      } else {
        state.fxAssets.unshift({ id, ...record });
      }
      cancelEditFx();
      renderDashboardAndOverview();
    } catch (err) {
      console.error('[Firestore] 儲存外幣失敗:', err);
      dom.fxFormError.textContent = '儲存失敗，請確認權限或網路連線。';
    }
  }

  function toggleGoalCustomSavedInput() {
    const isCustom = dom.selectGoalBasis.value === 'custom';
    dom.inputGoalCustomSaved.disabled = !isCustom;
    if (!isCustom) {
      dom.goalCustomSavedError.textContent = '';
    }
  }

  function clearGoalFieldErrors() {
    dom.goalNameError.textContent = '';
    dom.goalTargetError.textContent = '';
    dom.goalCustomSavedError.textContent = '';
    dom.goalMonthlyError.textContent = '';
  }

  function startEditGoal(goal) {
    state.editingGoalId = goal.id;
    clearGoalFieldErrors();
    dom.inputGoalName.value = goal.name || '';
    dom.inputGoalTarget.value = String(goal.targetAmount || '');
    dom.selectGoalBasis.value = goal.basis || 'netWorth';
    dom.inputGoalCustomSaved.value = String(goal.customSaved ?? 0);
    dom.inputGoalMonthly.value = goal.monthlyContribution ? String(goal.monthlyContribution) : '';
    toggleGoalCustomSavedInput();
    dom.btnAddGoal.textContent = '更新目標';
    dom.btnCancelGoalEdit.style.display = 'inline-block';
    dom.inputGoalName.focus();
  }

  function cancelEditGoal() {
    state.editingGoalId = null;
    clearGoalFieldErrors();
    dom.formGoal.reset();
    dom.selectGoalBasis.value = 'netWorth';
    dom.inputGoalCustomSaved.value = '0';
    toggleGoalCustomSavedInput();
    dom.btnAddGoal.textContent = '新增目標';
    dom.btnCancelGoalEdit.style.display = 'none';
  }

  async function handleSubmitGoal(event) {
    event.preventDefault();
    clearGoalFieldErrors();
    if (!canWrite()) return;

    const name = dom.inputGoalName.value.trim();
    const targetRaw = dom.inputGoalTarget.value.trim();
    const basis = dom.selectGoalBasis.value;
    const customSavedRaw = dom.inputGoalCustomSaved.value.trim();
    const monthlyRaw = dom.inputGoalMonthly.value.trim();

    let hasError = false;
    if (!name) {
      dom.goalNameError.textContent = '請填寫目標名稱';
      hasError = true;
    }

    const targetAmount = Number(targetRaw);
    if (!targetRaw || !Number.isInteger(targetAmount) || targetAmount <= 0) {
      dom.goalTargetError.textContent = '目標金額須為大於 0 的正整數';
      hasError = true;
    }

    let customSaved = 0;
    if (basis === 'custom') {
      const parsedSaved = Number(customSavedRaw === '' ? '0' : customSavedRaw);
      if (!Number.isInteger(parsedSaved) || parsedSaved < 0) {
        dom.goalCustomSavedError.textContent = '自訂已存金額須為 0 以上的整數';
        hasError = true;
      } else {
        customSaved = parsedSaved;
      }
    }

    let monthlyContribution = null;
    if (monthlyRaw !== '') {
      const parsedMonthly = Number(monthlyRaw);
      if (!Number.isInteger(parsedMonthly) || parsedMonthly <= 0) {
        dom.goalMonthlyError.textContent = '每月預計投入須為大於 0 的正整數';
        hasError = true;
      } else {
        monthlyContribution = parsedMonthly;
      }
    }

    if (hasError) return;

    const { doc, setDoc } = state.sdk.firestore;
    const id = state.editingGoalId || `goal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    const existing = state.editingGoalId ? state.goals.find((g) => g.id === id) : null;
    const record = {
      name,
      targetAmount,
      basis,
      customSaved,
      monthlyContribution,
      createdAt: existing ? (existing.createdAt || nowIso) : nowIso,
      updatedAt: nowIso
    };

    try {
      await setDoc(doc(state.db, 'goals', id), record);
      if (state.editingGoalId) {
        state.goals = state.goals.map((g) => (g.id === id ? { id, ...record } : g));
      } else {
        state.goals.unshift({ id, ...record });
      }
      cancelEditGoal();
      renderDashboardAndOverview();
    } catch (err) {
      console.error('[Firestore] 儲存目標失敗:', err);
      dom.goalNameError.textContent = '儲存失敗，請確認權限或網路連線。';
    }
  }

  function startEditInst(inst) {
    state.editingInstId = inst.id;
    dom.inputInstTitle.value = inst.title || '';
    dom.inputInstPrincipal.value = String(inst.principal || '');
    dom.inputInstPeriods.value = String(inst.periods || '');
    dom.inputInstRate.value = String(inst.annualRate ?? 0);
    dom.chkInstIncludeDebt.checked = inst.includeInDebt !== false;
    dom.btnAddInst.textContent = '更新分期試算';
    dom.btnCancelInstEdit.style.display = 'inline-block';
    dom.inputInstTitle.focus();
  }

  function cancelEditInst() {
    state.editingInstId = null;
    dom.formInstallment.reset();
    dom.inputInstRate.value = '0';
    dom.chkInstIncludeDebt.checked = true;
    dom.btnAddInst.textContent = '新增分期試算';
    dom.btnCancelInstEdit.style.display = 'none';
    dom.instFormError.textContent = '';
  }

  async function handleSubmitInst(event) {
    event.preventDefault();
    dom.instFormError.textContent = '';
    if (!canWrite()) return;

    const title = dom.inputInstTitle.value.trim();
    const principal = Number(dom.inputInstPrincipal.value.trim());
    const periods = Number(dom.inputInstPeriods.value.trim());
    const annualRate = Number(dom.inputInstRate.value.trim());
    const includeInDebt = dom.chkInstIncludeDebt.checked;

    if (!title) {
      dom.instFormError.textContent = '請填寫項目名稱';
      return;
    }
    if (!Number.isFinite(principal) || principal <= 0 || !Number.isInteger(periods) || periods <= 0 || !Number.isFinite(annualRate) || annualRate < 0) {
      dom.instFormError.textContent = '本金須大於 0、期數須為正整數、年利率不可為負';
      return;
    }

    const { doc, setDoc } = state.sdk.firestore;
    const id = state.editingInstId || `inst_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      title,
      principal: Math.round(principal),
      periods,
      annualRate,
      includeInDebt,
      updatedBy: normalizeEmail(state.user.email)
    };

    try {
      await setDoc(doc(state.db, 'installments', id), record);
      if (state.editingInstId) {
        state.installments = state.installments.map((x) => (x.id === id ? { id, ...record } : x));
      } else {
        state.installments.unshift({ id, ...record });
      }
      cancelEditInst();
      renderDashboardAndOverview();
    } catch (err) {
      console.error('[Firestore] 儲存分期失敗:', err);
      dom.instFormError.textContent = '儲存失敗，請確認權限或網路連線。';
    }
  }

  // ---------------------------------------------------------------------------
  // 權限管理事件
  // ---------------------------------------------------------------------------
  async function persistWhitelistUpdate(nextWhitelist) {
    if (state.role !== 'owner') return;
    const { doc, updateDoc } = state.sdk.firestore;
    const configRef = doc(state.db, 'accessControl', 'config');
    await updateDoc(configRef, {
      whitelist: nextWhitelist,
      updatedAt: new Date().toISOString()
    });
    state.accessConfig.whitelist = nextWhitelist;
    renderPermissionCard();
  }

  async function handleChangeWhitelistRole(email, nextRole) {
    dom.whitelistError.textContent = '';
    if (state.role !== 'owner') return;
    const nextWhitelist = { ...state.accessConfig.whitelist, [email]: nextRole === 'read' ? 'read' : 'write' };
    try {
      await persistWhitelistUpdate(nextWhitelist);
    } catch (err) {
      console.error('[Permission] 切換權限失敗:', err);
      dom.whitelistError.textContent = '更新權限失敗，請確認 Firestore 規則與網路連線。';
      renderPermissionCard();
    }
  }

  async function handleRemoveWhitelist(email) {
    dom.whitelistError.textContent = '';
    if (state.role !== 'owner') return;
    const nextWhitelist = { ...state.accessConfig.whitelist };
    delete nextWhitelist[email];
    try {
      await persistWhitelistUpdate(nextWhitelist);
    } catch (err) {
      console.error('[Permission] 移除授權失敗:', err);
      dom.whitelistError.textContent = '移除授權帳號失敗，請稍後再試。';
    }
  }

  async function handleAddWhitelist(event) {
    event.preventDefault();
    dom.whitelistError.textContent = '';
    if (state.role !== 'owner') return;

    const email = normalizeEmail(dom.inputWhitelistEmail.value);
    dom.inputWhitelistEmail.value = email;
    const role = dom.selectWhitelistRole.value === 'read' ? 'read' : 'write';

    if (!email || !isValidEmail(email)) {
      dom.whitelistError.textContent = '請輸入有效的 Email 格式';
      dom.inputWhitelistEmail.focus();
      return;
    }

    if (email === OWNER_EMAIL || email === normalizeEmail(state.accessConfig.ownerEmail)) {
      dom.whitelistError.textContent = '擁有者本人已具備完整權限，無需重複加入白名單';
      return;
    }

    if (state.accessConfig.whitelist[email]) {
      dom.whitelistError.textContent = '此 Email 已在授權白名單內';
      return;
    }

    const nextWhitelist = { ...state.accessConfig.whitelist, [email]: role };
    try {
      await persistWhitelistUpdate(nextWhitelist);
      dom.inputWhitelistEmail.value = '';
    } catch (err) {
      console.error('[Permission] 新增授權失敗:', err);
      dom.whitelistError.textContent = '新增授權失敗，請確認網路連線。';
    }
  }

  async function handleGoogleAuth() {
    try {
      await ensureFirebaseInitialized();
      if (state.user) {
        await state.sdk.auth.signOut(state.auth);
      } else {
        const provider = new state.sdk.auth.GoogleAuthProvider();
        await state.sdk.auth.signInWithPopup(state.auth, provider);
      }
    } catch (err) {
      console.error('[Auth] Google 登入/登出失敗:', err);
      alert('Google 登入或登出失敗，請確認 Firebase 設定與授權網域。');
    }
  }

  async function init() {
    dom.inputTxDate.value = getTodayString();
    dom.inputStockBuyDate.value = getTodayString();
    dom.inputFxRate.value = String(DEFAULT_FX_RATES.USD);
    populateTxCategoryOptions('expense');

    state.allocationTargets = loadAllocationTargets();
    syncAllocationInputsFromState();

    const handleAllocationInputChange = () => {
      state.allocationTargets = readAllocationTargetsFromInputs();
      saveAllocationTargets(state.allocationTargets);
      const txSummary = calculateTransactionSummary(state.transactions);
      const usdRate = getUsdToTwdRate(state.fxAssets);
      const stockSummary = aggregateStocksBySymbol(state.stocks, usdRate);
      const fxSummary = calculateFxSummary(state.fxAssets);
      renderAllocationSection(txSummary, stockSummary, fxSummary);
    };

    [dom.inputTargetCash, dom.inputTargetTw, dom.inputTargetUs, dom.inputTargetFx].forEach((input) => {
      input.addEventListener('input', handleAllocationInputChange);
    });

    const applyPreset = (preset) => {
      state.allocationTargets = { ...preset };
      syncAllocationInputsFromState();
      saveAllocationTargets(state.allocationTargets);
      handleAllocationInputChange();
    };

    dom.btnPresetBalanced.addEventListener('click', () => applyPreset({ cash: 20, tw: 30, us: 30, fx: 20 }));
    dom.btnPresetGrowth.addEventListener('click', () => applyPreset({ cash: 10, tw: 30, us: 50, fx: 10 }));
    dom.btnPresetDefault.addEventListener('click', () => applyPreset({ ...DEFAULT_ALLOCATION_TARGETS }));

    state.healthOptions = loadHealthOptions();
    state.healthThresholds = loadHealthThresholds();
    syncHealthInputsFromState();

    const rerenderHealthOnly = () => {
      const txSummary = calculateTransactionSummary(state.transactions);
      const usdRate = getUsdToTwdRate(state.fxAssets);
      const stockSummary = aggregateStocksBySymbol(state.stocks, usdRate);
      const fxSummary = calculateFxSummary(state.fxAssets);
      const overview = calculateAssetOverview(txSummary, stockSummary, fxSummary, state.installments);
      renderHealthCheckSection(txSummary, overview, fxSummary);
    };

    dom.btnToggleHealthThresholds.addEventListener('click', () => {
      const isHidden = dom.healthThresholdsPanel.style.display === 'none';
      dom.healthThresholdsPanel.style.display = isHidden ? 'block' : 'none';
    });

    dom.chkHealthIncludeFx.addEventListener('change', () => {
      state.healthOptions.includeFx = dom.chkHealthIncludeFx.checked;
      saveHealthOptions(state.healthOptions);
      rerenderHealthOnly();
    });

    dom.inputHealthCustomExpense.addEventListener('input', () => {
      const raw = dom.inputHealthCustomExpense.value.trim();
      if (raw === '') {
        dom.healthCustomExpenseError.textContent = '';
        state.healthOptions.customMonthlyExpense = '';
        saveHealthOptions(state.healthOptions);
        rerenderHealthOnly();
        return;
      }
      const num = Number(raw);
      if (!Number.isInteger(num) || num <= 0) {
        dom.healthCustomExpenseError.textContent = '請輸入大於 0 的正整數（留空則沿用目前總支出）';
        return;
      }
      dom.healthCustomExpenseError.textContent = '';
      state.healthOptions.customMonthlyExpense = raw;
      saveHealthOptions(state.healthOptions);
      rerenderHealthOnly();
    });

    const handleHealthThresholdsInput = () => {
      const raw = {
        savingsGreen: dom.thSavingsGreen.value.trim(),
        savingsOrange: dom.thSavingsOrange.value.trim(),
        debtGreen: dom.thDebtGreen.value.trim(),
        debtOrange: dom.thDebtOrange.value.trim(),
        investRedLow: dom.thInvestRedLow.value.trim(),
        investGreenLow: dom.thInvestGreenLow.value.trim(),
        investGreenHigh: dom.thInvestGreenHigh.value.trim(),
        investRedHigh: dom.thInvestRedHigh.value.trim(),
        emergencyGreen: dom.thEmergencyGreen.value.trim(),
        emergencyOrange: dom.thEmergencyOrange.value.trim()
      };
      const check = validateHealthThresholds(raw);
      dom.thSavingsError.textContent = check.errors.savings;
      dom.thDebtError.textContent = check.errors.debt;
      dom.thInvestError.textContent = check.errors.invest;
      dom.thEmergencyError.textContent = check.errors.emergency;

      if (check.valid) {
        state.healthThresholds = check.normalized;
        saveHealthThresholds(state.healthThresholds);
        rerenderHealthOnly();
      }
    };

    [
      dom.thSavingsGreen, dom.thSavingsOrange,
      dom.thDebtGreen, dom.thDebtOrange,
      dom.thInvestRedLow, dom.thInvestGreenLow, dom.thInvestGreenHigh, dom.thInvestRedHigh,
      dom.thEmergencyGreen, dom.thEmergencyOrange
    ].forEach((inputEl) => {
      inputEl.addEventListener('input', handleHealthThresholdsInput);
    });

    dom.btnResetHealthThresholds.addEventListener('click', () => {
      state.healthThresholds = { ...DEFAULT_HEALTH_THRESHOLDS };
      saveHealthThresholds(state.healthThresholds);
      syncHealthInputsFromState();
      rerenderHealthOnly();
    });

    state.dividendSettings = loadDividendSettings();
    syncDividendOptionInputsFromState();

    const rerenderDividendOnly = () => {
      const txSummary = calculateTransactionSummary(state.transactions);
      const usdRate = getUsdToTwdRate(state.fxAssets);
      const stockSummary = aggregateStocksBySymbol(state.stocks, usdRate);
      updateDividendKpisAndOutputs(txSummary, stockSummary, usdRate);
    };

    dom.chkDivUsTax.addEventListener('change', () => {
      state.dividendSettings.includeUsTax = dom.chkDivUsTax.checked;
      saveDividendSettings(state.dividendSettings);
      rerenderDividendOnly();
    });

    dom.inputDivCustomExpense.addEventListener('input', () => {
      const raw = dom.inputDivCustomExpense.value.trim();
      if (raw === '') {
        dom.divCustomExpenseError.textContent = '';
        state.dividendSettings.customMonthlyExpense = '';
        saveDividendSettings(state.dividendSettings);
        rerenderDividendOnly();
        return;
      }
      const num = Number(raw);
      if (!Number.isInteger(num) || num <= 0) {
        dom.divCustomExpenseError.textContent = '請輸入大於 0 的正整數（留空則沿用目前總支出）';
        return;
      }
      dom.divCustomExpenseError.textContent = '';
      state.dividendSettings.customMonthlyExpense = raw;
      saveDividendSettings(state.dividendSettings);
      rerenderDividendOnly();
    });

    dom.btnResetDividend.addEventListener('click', () => {
      if (!window.confirm('確定要重設所有配息試算條件嗎？')) return;
      state.dividendSettings = { includeUsTax: false, customMonthlyExpense: '', entries: {} };
      saveDividendSettings(state.dividendSettings);
      syncDividendOptionInputsFromState();
      const txSummary = calculateTransactionSummary(state.transactions);
      const usdRate = getUsdToTwdRate(state.fxAssets);
      const stockSummary = aggregateStocksBySymbol(state.stocks, usdRate);
      renderDividendSection(txSummary, stockSummary, usdRate);
    });

    dom.btnGoogleAuth.addEventListener('click', handleGoogleAuth);
    dom.formQuickTx.querySelectorAll('input[name="txType"]').forEach((radio) => {
      radio.addEventListener('change', () => populateTxCategoryOptions(radio.value));
    });
    dom.formQuickTx.addEventListener('submit', handleSubmitTx);
    dom.btnCancelTxEdit.addEventListener('click', cancelEditTx);

    const handleTxFilterChange = () => {
      renderTransactionsSection(calculateTransactionSummary(state.transactions));
    };
    dom.txFilterStartDate.addEventListener('change', handleTxFilterChange);
    dom.txFilterEndDate.addEventListener('change', handleTxFilterChange);
    dom.txFilterType.addEventListener('change', handleTxFilterChange);
    dom.txFilterCategory.addEventListener('change', handleTxFilterChange);
    dom.txFilterKeyword.addEventListener('input', handleTxFilterChange);
    dom.txFilterSort.addEventListener('change', handleTxFilterChange);
    dom.btnResetTxFilter.addEventListener('click', () => {
      resetTxFilters();
      handleTxFilterChange();
    });

    dom.formStockLot.addEventListener('submit', handleSubmitStock);
    dom.btnCancelStockEdit.addEventListener('click', cancelEditStock);
    dom.btnRefreshStockPrices.addEventListener('click', () => refreshAllStockPrices({ silent: false }));

    dom.selectFxCurrency.addEventListener('change', () => {
      if (!state.editingFxId) {
        dom.inputFxRate.value = String(DEFAULT_FX_RATES[dom.selectFxCurrency.value] || 1);
      }
    });
    dom.formFxAsset.addEventListener('submit', handleSubmitFx);
    dom.btnCancelFxEdit.addEventListener('click', cancelEditFx);

    dom.selectGoalBasis.addEventListener('change', toggleGoalCustomSavedInput);
    dom.formGoal.addEventListener('submit', handleSubmitGoal);
    dom.btnCancelGoalEdit.addEventListener('click', cancelEditGoal);

    dom.formInstallment.addEventListener('submit', handleSubmitInst);
    dom.btnCancelInstEdit.addEventListener('click', cancelEditInst);

    dom.formAddWhitelist.addEventListener('submit', handleAddWhitelist);

    try {
      await ensureFirebaseInitialized();
      state.sdk.auth.onAuthStateChanged(state.auth, async (user) => {
        state.user = user || null;
        await loadAccessControlAndResolveRole(state.user);
        await loadAllCollections();
        renderAll();
        if (canWrite() && state.stocks.length > 0) {
          refreshAllStockPrices({ silent: true });
        }
      });
    } catch (err) {
      console.error('[Init] 初始化 Firebase 失敗:', err);
      renderAll();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
