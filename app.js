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
    editingTxId: null,
    editingStockId: null,
    editingFxId: null,
    editingInstId: null,
    expenseCategoryChartInstance: null,
    incomeVsExpenseChartInstance: null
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
    txListContainer: document.getElementById('txListContainer'),

    chartsEmptyState: document.getElementById('chartsEmptyState'),
    chartsGrid: document.getElementById('chartsGrid'),
    expenseCategoryChart: document.getElementById('expenseCategoryChart'),
    incomeVsExpenseChart: document.getElementById('incomeVsExpenseChart'),

    formStockLot: document.getElementById('formStockLot'),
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
      const [txSnap, stockSnap, fxSnap, instSnap] = await Promise.all([
        getDocs(collection(state.db, 'transactions')),
        getDocs(collection(state.db, 'stocks')),
        getDocs(collection(state.db, 'fxAssets')),
        getDocs(collection(state.db, 'installments'))
      ]);

      state.transactions = txSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || '')));
      state.stocks = stockSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.buyDate || '').localeCompare(String(a.buyDate || '')));
      state.fxAssets = fxSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      state.installments = instSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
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

  function renderTransactionsSection(txSummary) {
    dom.txTotalIncome.textContent = `${txSummary.totalIncome.toLocaleString('zh-TW')} 元`;
    dom.txTotalExpense.textContent = `${txSummary.totalExpense.toLocaleString('zh-TW')} 元`;
    dom.txNetBalance.textContent = `${txSummary.netBalance.toLocaleString('zh-TW')} 元`;

    clearElement(dom.txListContainer);
    if (state.transactions.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前尚無收支紀錄。';
      dom.txListContainer.appendChild(emptyEl);
      return;
    }

    const writable = canWrite();
    state.transactions.forEach((tx) => {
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
        main.textContent = `${s.symbol} ${s.name}（${s.market === 'US' ? '美股' : '台股'}）`;

        const sub = document.createElement('div');
        sub.className = 'data-row-sub';
        const sign = s.unrealizedPnL >= 0 ? '+' : '';
        const fxNote = s.market === 'US' ? ` ｜ 台幣市值 ≈ ${s.marketValueTwd.toLocaleString('zh-TW')} 元（匯率 ${usdRate}）` : '';
        sub.textContent = `總股數 ${s.totalShares} ｜ 均價 ${s.avgCost.toFixed(2)} ${unit} ｜ 總成本 ${s.totalCost.toLocaleString('zh-TW', { maximumFractionDigits: 2 })} ${unit} ｜ 現價市值 ${s.marketValue.toLocaleString('zh-TW', { maximumFractionDigits: 2 })} ${unit} ｜ 損益 ${sign}${s.unrealizedPnL.toLocaleString('zh-TW', { maximumFractionDigits: 2 })} ${unit} (${sign}${s.returnRate.toFixed(2)}%)${fxNote}`;

        info.appendChild(main);
        info.appendChild(sub);
        row.appendChild(info);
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

    const writable = canWrite();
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
    renderInstallmentsSection();
  }

  function renderAll() {
    renderHeaderAuth();

    if (state.role === 'guest') {
      destroyCharts();
      dom.accessNoticeTitle.textContent = '請先登入 Google 帳號';
      dom.accessNoticeDesc.textContent = '本系統僅限擁有者與授權白名單帳號存取，未登入或未授權帳號一律禁止讀寫。';
      dom.accessNoticeCard.style.display = 'block';
      dom.systemDataSection.style.display = 'none';
      dom.permissionCard.style.display = 'none';
      return;
    }

    if (state.role === 'denied') {
      destroyCharts();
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
    const currentPrice = Number(dom.inputStockCurrentPrice.value.trim());

    if (!symbol || !name || !buyDate) {
      dom.stockFormError.textContent = '請填寫股票代號、名稱與買入日期';
      return;
    }
    if (!Number.isFinite(shares) || shares <= 0 || !Number.isFinite(buyPrice) || buyPrice <= 0 || !Number.isFinite(currentPrice) || currentPrice < 0) {
      dom.stockFormError.textContent = '股數、買入單價須大於 0，現價不可為負';
      return;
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
      cancelEditStock();
      renderDashboardAndOverview();
    } catch (err) {
      console.error('[Firestore] 儲存股票失敗:', err);
      dom.stockFormError.textContent = '儲存失敗，請確認權限或網路連線。';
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

    dom.btnGoogleAuth.addEventListener('click', handleGoogleAuth);
    dom.formQuickTx.querySelectorAll('input[name="txType"]').forEach((radio) => {
      radio.addEventListener('change', () => populateTxCategoryOptions(radio.value));
    });
    dom.formQuickTx.addEventListener('submit', handleSubmitTx);
    dom.btnCancelTxEdit.addEventListener('click', cancelEditTx);

    dom.formStockLot.addEventListener('submit', handleSubmitStock);
    dom.btnCancelStockEdit.addEventListener('click', cancelEditStock);

    dom.selectFxCurrency.addEventListener('change', () => {
      if (!state.editingFxId) {
        dom.inputFxRate.value = String(DEFAULT_FX_RATES[dom.selectFxCurrency.value] || 1);
      }
    });
    dom.formFxAsset.addEventListener('submit', handleSubmitFx);
    dom.btnCancelFxEdit.addEventListener('click', cancelEditFx);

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
