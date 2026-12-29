(() => {
  'use strict';

  const FIREBASE_SDK_VERSION = '11.10.0';
  const FIREBASE_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
  const OWNER_EMAIL = 'xiurong913@gmail.com';
  const DEFAULT_WHITELIST = {
    'willy117@gmail.com': 'write'
  };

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
      ownerEmail: null,
      whitelist: { ...DEFAULT_WHITELIST }
    },
    transactions: []
  };

  const dom = {
    authEmailText: document.getElementById('authEmailText'),
    authRoleBadge: document.getElementById('authRoleBadge'),
    btnGoogleAuth: document.getElementById('btnGoogleAuth'),

    accessNoticeCard: document.getElementById('accessNoticeCard'),
    accessNoticeTitle: document.getElementById('accessNoticeTitle'),
    accessNoticeDesc: document.getElementById('accessNoticeDesc'),

    systemDataSection: document.getElementById('systemDataSection'),
    formQuickTx: document.getElementById('formQuickTx'),
    inputTxTitle: document.getElementById('inputTxTitle'),
    inputTxAmount: document.getElementById('inputTxAmount'),
    selectTxCategory: document.getElementById('selectTxCategory'),
    txFormError: document.getElementById('txFormError'),
    txReadonlyHint: document.getElementById('txReadonlyHint'),
    btnAddTx: document.getElementById('btnAddTx'),
    txListContainer: document.getElementById('txListContainer'),

    summaryTxTotal: document.getElementById('summaryTxTotal'),
    summaryStocks: document.getElementById('summaryStocks'),
    summaryFx: document.getElementById('summaryFx'),
    summaryInstallments: document.getElementById('summaryInstallments'),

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

  function normalizeEmail(raw) {
    return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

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

  async function loadTransactions() {
    if (state.role !== 'owner' && state.role !== 'write' && state.role !== 'read') {
      state.transactions = [];
      return;
    }

    const { collection, getDocs, query, orderBy } = state.sdk.firestore;
    try {
      const q = query(collection(state.db, 'transactions'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      state.transactions = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      console.warn('[Firestore] 讀取 transactions 失敗:', err);
      state.transactions = [];
    }
  }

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

  function renderTransactions() {
    clearElement(dom.txListContainer);

    let totalAmount = 0;
    let stocksCount = 0;
    let fxCount = 0;
    let installmentCount = 0;

    state.transactions.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      totalAmount += amt;
      if (tx.category === '股票/ETF') stocksCount += 1;
      if (tx.category === '外幣') fxCount += 1;
      if (tx.category === '分期試算') installmentCount += 1;
    });

    dom.summaryTxTotal.textContent = `${totalAmount.toLocaleString('zh-TW')} TWD`;
    dom.summaryStocks.textContent = `${stocksCount} 筆`;
    dom.summaryFx.textContent = `${fxCount} 筆`;
    dom.summaryInstallments.textContent = `${installmentCount} 筆`;

    const canWrite = state.role === 'owner' || state.role === 'write';
    dom.inputTxTitle.disabled = !canWrite;
    dom.inputTxAmount.disabled = !canWrite;
    dom.selectTxCategory.disabled = !canWrite;
    dom.btnAddTx.disabled = !canWrite;
    dom.txReadonlyHint.style.display = state.role === 'read' ? 'inline' : 'none';

    if (state.transactions.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'data-row-sub';
      emptyEl.textContent = '目前尚無收支紀錄。';
      dom.txListContainer.appendChild(emptyEl);
      return;
    }

    state.transactions.forEach((tx) => {
      const row = document.createElement('div');
      row.className = 'data-row';

      const left = document.createElement('div');
      const main = document.createElement('div');
      main.className = 'data-row-main';
      main.textContent = `${tx.title} — ${Number(tx.amount).toLocaleString('zh-TW')} TWD`;

      const sub = document.createElement('div');
      sub.className = 'data-row-sub';
      sub.textContent = `分類：${tx.category || '其他'}`;

      left.appendChild(main);
      left.appendChild(sub);
      row.appendChild(left);

      if (canWrite) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger';
        delBtn.textContent = '刪除';
        delBtn.addEventListener('click', () => handleDeleteTx(tx.id));
        row.appendChild(delBtn);
      }

      dom.txListContainer.appendChild(row);
    });
  }

  function renderPermissionCard() {
    const isOwner = state.role === 'owner';
    dom.ownerEmailDisplay.textContent = state.accessConfig.ownerEmail || '尚未設定（擁有者首次登入後自動綁定）';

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

  function renderAll() {
    renderHeaderAuth();

    if (state.role === 'guest') {
      dom.accessNoticeTitle.textContent = '請先登入 Google 帳號';
      dom.accessNoticeDesc.textContent = '本系統僅限擁有者與授權白名單帳號存取，未登入或未授權帳號一律禁止讀寫。';
      dom.accessNoticeCard.style.display = 'block';
      dom.systemDataSection.style.display = 'none';
      dom.permissionCard.style.display = 'none';
      return;
    }

    if (state.role === 'denied') {
      dom.accessNoticeTitle.textContent = '存取被拒（未在授權白名單內）';
      dom.accessNoticeDesc.textContent = `帳號 ${state.user ? state.user.email : ''} 未獲得系統擁有者授權，無法讀取或寫入任何資料。`;
      dom.accessNoticeCard.style.display = 'block';
      dom.systemDataSection.style.display = 'none';
      dom.permissionCard.style.display = 'none';
      return;
    }

    dom.accessNoticeCard.style.display = 'none';
    dom.systemDataSection.style.display = 'grid';
    dom.permissionCard.style.display = 'block';
    renderTransactions();
    renderPermissionCard();
  }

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

  async function handleAddTx(event) {
    event.preventDefault();
    dom.txFormError.textContent = '';
    if (state.role !== 'owner' && state.role !== 'write') return;

    const title = dom.inputTxTitle.value.trim();
    const amount = Number(dom.inputTxAmount.value.trim());
    const category = dom.selectTxCategory.value;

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
    const id = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      title,
      amount,
      category,
      createdBy: normalizeEmail(state.user.email),
      createdAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(state.db, 'transactions', id), record);
      state.transactions.unshift({ id, ...record });
      dom.inputTxTitle.value = '';
      dom.inputTxAmount.value = '';
      renderTransactions();
    } catch (err) {
      console.error('[Firestore] 新增紀錄失敗:', err);
      dom.txFormError.textContent = '新增失敗，目前帳號可能無寫入權限。';
    }
  }

  async function handleDeleteTx(id) {
    if (state.role !== 'owner' && state.role !== 'write') return;
    const { doc, deleteDoc } = state.sdk.firestore;
    try {
      await deleteDoc(doc(state.db, 'transactions', id));
      state.transactions = state.transactions.filter((t) => t.id !== id);
      renderTransactions();
    } catch (err) {
      console.error('[Firestore] 刪除紀錄失敗:', err);
      dom.txFormError.textContent = '刪除失敗，目前帳號可能無寫入權限。';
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
    dom.btnGoogleAuth.addEventListener('click', handleGoogleAuth);
    dom.formQuickTx.addEventListener('submit', handleAddTx);
    dom.formAddWhitelist.addEventListener('submit', handleAddWhitelist);

    try {
      await ensureFirebaseInitialized();
      state.sdk.auth.onAuthStateChanged(state.auth, async (user) => {
        state.user = user || null;
        await loadAccessControlAndResolveRole(state.user);
        await loadTransactions();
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
