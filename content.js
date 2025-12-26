// ==========================================
// ぷろん君 - フローティングウィンドウ
// ==========================================

(function() {
  // 二重読み込み防止
  if (window.promptManagerLoaded) return;
  window.promptManagerLoaded = true;

  // 状態
  let data = { categories: [], prompts: [], presets: [] };
  let currentView = 'list';
  let currentCategory = '';
  let currentEditId = null;
  let currentExecutePrompt = null;
  let isDragging = false;
  let dragOffset = { x: 0, y: 0 };

  // ==========================================
  // 初期化
  // ==========================================
  function init() {
    createFloatingWindow();
    loadData();
    setupEventListeners();
  }

  // ==========================================
  // フローティングウィンドウ作成
  // ==========================================
  function createFloatingWindow() {
    const container = document.createElement('div');
    container.id = 'prompt-manager-floating';
    container.innerHTML = `
      <div class="pm-header">
        <h1>📝 ぷろん君</h1>
        <div class="pm-header-actions">
          <button id="pm-minimize" title="最小化">−</button>
          <button id="pm-close" title="閉じる">×</button>
        </div>
      </div>

      <nav class="pm-nav">
        <button data-view="list" class="active">一覧</button>
        <button data-view="edit">作成</button>
        <button data-view="categories">カテゴリ</button>
      </nav>

      <div class="pm-content">
        <!-- 一覧画面 -->
        <div class="pm-view active" id="pm-view-list">
          <div class="pm-search">
            <input type="text" id="pm-search" placeholder="検索...">
            <select id="pm-category-filter">
              <option value="">全て</option>
            </select>
          </div>
          <div id="pm-prompt-list"></div>
        </div>

        <!-- 編集画面 -->
        <div class="pm-view" id="pm-view-edit">
          <div class="pm-form-group">
            <label>タイトル</label>
            <input type="text" id="pm-edit-title" placeholder="プロンプト名">
          </div>
          <div class="pm-form-group">
            <label>カテゴリ</label>
            <select id="pm-edit-category"></select>
          </div>
          <div class="pm-form-group">
            <label>プロンプト</label>
            <textarea id="pm-edit-content" placeholder="プロンプトを入力..."></textarea>
            <div class="pm-form-hint">変数: {{変数名}} の形式</div>
          </div>
          <div id="pm-variable-settings"></div>
          <button class="pm-btn pm-btn-secondary" id="pm-detect-vars" style="margin-bottom:12px;width:100%;">変数を検出して設定</button>
          <div class="pm-form-actions">
            <button class="pm-btn pm-btn-secondary" id="pm-cancel-edit">キャンセル</button>
            <button class="pm-btn pm-btn-primary" id="pm-save-prompt">保存</button>
          </div>
        </div>

        <!-- 実行画面 -->
        <div class="pm-view" id="pm-view-execute">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 id="pm-execute-title" style="font-size:15px;margin:0;"></h3>
          </div>

          <!-- 保存済みプリセット -->
          <div id="pm-preset-section" style="margin-bottom:12px;display:none;">
            <label style="font-size:12px;color:#666;display:block;margin-bottom:4px;">保存済み条件</label>
            <select id="pm-preset-select" style="width:100%;padding:8px;border:1px solid #ddd;border-radius:6px;">
              <option value="">選択してください</option>
            </select>
          </div>

          <div id="pm-variable-inputs"></div>
          <div class="pm-preview" id="pm-preview"></div>
          <div class="pm-form-actions" style="flex-wrap:wrap;gap:8px;">
            <button class="pm-btn pm-btn-secondary" id="pm-back-to-list">戻る</button>
            <button class="pm-btn pm-btn-secondary" id="pm-save-preset">💾 条件保存</button>
            <button class="pm-btn pm-btn-primary" id="pm-copy-prompt">📋 コピー</button>
          </div>
        </div>

        <!-- カテゴリ管理画面 -->
        <div class="pm-view" id="pm-view-categories">
          <div class="pm-form-group">
            <label>新規カテゴリ</label>
            <div style="display:flex;gap:8px;">
              <input type="text" id="pm-new-category" placeholder="カテゴリ名">
              <button class="pm-btn pm-btn-primary" id="pm-add-category">追加</button>
            </div>
          </div>
          <div id="pm-category-list" style="margin-top:16px;"></div>
        </div>
      </div>

      <div class="pm-notification" id="pm-notification"></div>
    `;

    document.body.appendChild(container);

    // ボタン選択用のスタイルを追加
    const style = document.createElement('style');
    style.textContent = `
      #prompt-manager-floating .pm-btn-group {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 4px;
      }
      #prompt-manager-floating .pm-btn-option {
        padding: 6px 12px;
        border: 2px solid #ddd;
        border-radius: 6px;
        background: white;
        cursor: pointer;
        font-size: 13px;
        transition: all 0.15s;
      }
      #prompt-manager-floating .pm-btn-option:hover {
        border-color: #667eea;
        background: #f8f9ff;
      }
      #prompt-manager-floating .pm-btn-option.selected {
        border-color: #667eea;
        background: #667eea;
        color: white;
      }
      #prompt-manager-floating .pm-input-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 4px;
      }
      #prompt-manager-floating .pm-input-row input {
        flex: 1;
        padding: 8px 10px;
        border: 2px solid #667eea;
        border-radius: 6px;
        font-size: 13px;
      }
      #prompt-manager-floating .pm-input-row .pm-unit {
        font-size: 13px;
        color: #666;
        white-space: nowrap;
      }
      #prompt-manager-floating .pm-var-block {
        margin-bottom: 14px;
        padding-bottom: 14px;
        border-bottom: 1px solid #eee;
      }
      #prompt-manager-floating .pm-var-block:last-child {
        border-bottom: none;
        margin-bottom: 0;
        padding-bottom: 0;
      }
      #prompt-manager-floating .pm-var-label {
        font-size: 12px;
        font-weight: 600;
        color: #555;
        margin-bottom: 4px;
      }
    `;
    document.head.appendChild(style);
  }

  // ==========================================
  // データ管理
  // ==========================================
  function loadData() {
    chrome.storage.local.get(['promptManagerData'], (result) => {
      if (result.promptManagerData) {
        data = result.promptManagerData;
        if (!data.presets) data.presets = [];
      } else {
        // サンプルデータ
        data = {
          categories: ['商品リサーチ', 'メール', '文章作成'],
          prompts: [
            {
              id: generateId(),
              title: 'メルカリ商品検索',
              category: '商品リサーチ',
              content: `メルカリに出品されている商品で、ebayに出品する商品を調べている。以下の条件に合う商品を{{タブ数}}件タブを開いて欲しい。

カテゴリ　{{カテゴリ}}
価格帯　{{最低価格}}円〜{{最高価格}}円
販売状況　販売中
商品の状態　新品、未使用、未使用に近い、目立った傷や汚れなし
出品形式　通常出品
配送料の負担　送料込み
評価件数　{{評価件数}}件以上
悪い評価　{{悪い評価率}}％以下
更新日からの日数　{{更新日数}}日以内
発送までの日数　{{発送日数}}日以内`,
              variables: {
                'タブ数': { type: 'buttons', options: ['10', '20', '30', '50'], default: '30' },
                'カテゴリ': { type: 'text', default: '' },
                '最低価格': { type: 'number', default: '6000', unit: '円' },
                '最高価格': { type: 'number', default: '30000', unit: '円' },
                '評価件数': { type: 'buttons', options: ['10', '30', '50', '100'], default: '50', unit: '件以上' },
                '悪い評価率': { type: 'buttons', options: ['3', '5', '10'], default: '5', unit: '%以下' },
                '更新日数': { type: 'buttons', options: ['30', '60', '90', '180'], default: '90', unit: '日以内' },
                '発送日数': { type: 'buttons', options: ['1', '2', '3'], default: '3', unit: '日以内' }
              }
            },
            {
              id: generateId(),
              title: 'ビジネスメール返信',
              category: 'メール',
              content: `以下のメールに対して、丁寧なビジネスメールで返信を作成してください。

【受信メール】
{{受信メール内容}}

【返信のポイント】
{{返信ポイント}}

【署名】
{{署名}}`,
              variables: {
                '受信メール内容': { type: 'textarea', default: '' },
                '返信ポイント': { type: 'text', default: '' },
                '署名': { type: 'text', default: '' }
              }
            }
          ],
          presets: []
        };
        saveData();
      }
      render();
    });
  }

  function saveData() {
    chrome.storage.local.set({ promptManagerData: data });
  }

  // ==========================================
  // イベントリスナー
  // ==========================================
  function setupEventListeners() {
    const container = document.getElementById('prompt-manager-floating');

    chrome.runtime.onMessage.addListener((request) => {
      if (request.action === 'toggleFloating') {
        container.classList.toggle('visible');
      }
    });

    document.getElementById('pm-close').addEventListener('click', () => {
      container.classList.remove('visible');
    });

    document.getElementById('pm-minimize').addEventListener('click', () => {
      container.classList.remove('visible');
    });

    const header = container.querySelector('.pm-header');
    header.addEventListener('mousedown', startDrag);
    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', stopDrag);

    container.querySelectorAll('.pm-nav button').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.view;
        switchView(view);
      });
    });

    document.getElementById('pm-search').addEventListener('input', renderPromptList);
    document.getElementById('pm-category-filter').addEventListener('change', renderPromptList);

    document.getElementById('pm-save-prompt').addEventListener('click', savePrompt);
    document.getElementById('pm-cancel-edit').addEventListener('click', () => switchView('list'));
    document.getElementById('pm-detect-vars').addEventListener('click', detectAndShowVariables);

    document.getElementById('pm-copy-prompt').addEventListener('click', copyPrompt);
    document.getElementById('pm-back-to-list').addEventListener('click', () => switchView('list'));
    document.getElementById('pm-save-preset').addEventListener('click', savePreset);
    document.getElementById('pm-preset-select').addEventListener('change', loadPreset);

    document.getElementById('pm-add-category').addEventListener('click', addCategory);
  }

  // ==========================================
  // ドラッグ処理
  // ==========================================
  function startDrag(e) {
    if (e.target.tagName === 'BUTTON') return;
    isDragging = true;
    const container = document.getElementById('prompt-manager-floating');
    const rect = container.getBoundingClientRect();
    dragOffset.x = e.clientX - rect.left;
    dragOffset.y = e.clientY - rect.top;
  }

  function drag(e) {
    if (!isDragging) return;
    const container = document.getElementById('prompt-manager-floating');
    container.style.left = (e.clientX - dragOffset.x) + 'px';
    container.style.top = (e.clientY - dragOffset.y) + 'px';
    container.style.right = 'auto';
  }

  function stopDrag() {
    isDragging = false;
  }

  // ==========================================
  // ビュー切り替え
  // ==========================================
  function switchView(view) {
    currentView = view;

    document.querySelectorAll('.pm-nav button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    document.querySelectorAll('.pm-view').forEach(v => {
      v.classList.remove('active');
    });
    document.getElementById(`pm-view-${view}`).classList.add('active');

    if (view === 'edit' && !currentEditId) {
      document.getElementById('pm-edit-title').value = '';
      document.getElementById('pm-edit-content').value = '';
      document.getElementById('pm-variable-settings').innerHTML = '';
      updateCategorySelect();
    }

    if (view === 'categories') {
      renderCategoryList();
    }

    if (view === 'list') {
      currentEditId = null;
      render();
    }
  }

  // ==========================================
  // レンダリング
  // ==========================================
  function render() {
    renderPromptList();
    updateCategoryFilter();
    updateCategorySelect();
  }

  function renderPromptList() {
    const container = document.getElementById('pm-prompt-list');
    const search = document.getElementById('pm-search').value.toLowerCase();
    const category = document.getElementById('pm-category-filter').value;

    let filtered = data.prompts;
    if (category) {
      filtered = filtered.filter(p => p.category === category);
    }
    if (search) {
      filtered = filtered.filter(p =>
        p.title.toLowerCase().includes(search) ||
        p.content.toLowerCase().includes(search)
      );
    }

    if (filtered.length === 0) {
      container.innerHTML = '<div class="pm-empty">プロンプトがありません</div>';
      return;
    }

    container.innerHTML = filtered.map(p => `
      <div class="pm-card" data-id="${p.id}">
        <div class="pm-card-title">
          <span>${escapeHtml(p.title)}</span>
          <span class="pm-card-category">${escapeHtml(p.category)}</span>
        </div>
        <div class="pm-card-preview">${escapeHtml(p.content.substring(0, 80))}...</div>
        <div class="pm-card-actions">
          <button data-action="edit" data-id="${p.id}">✏️ 編集</button>
          <button data-action="delete" data-id="${p.id}">🗑️ 削除</button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('.pm-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        executePrompt(card.dataset.id);
      });
    });

    container.querySelectorAll('button[data-action]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        if (action === 'edit') editPrompt(id);
        if (action === 'delete') deletePrompt(id);
      });
    });
  }

  function updateCategoryFilter() {
    const select = document.getElementById('pm-category-filter');
    select.innerHTML = '<option value="">全て</option>' +
      data.categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  }

  function updateCategorySelect() {
    const select = document.getElementById('pm-edit-category');
    select.innerHTML = data.categories.map(c =>
      `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`
    ).join('');
  }

  function renderCategoryList() {
    const container = document.getElementById('pm-category-list');
    container.innerHTML = data.categories.map((c, i) => `
      <div class="pm-category-item">
        <span>📂 ${escapeHtml(c)}</span>
        <button data-index="${i}">🗑️</button>
      </div>
    `).join('');

    container.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const index = parseInt(btn.dataset.index);
        deleteCategory(index);
      });
    });
  }

  // ==========================================
  // 変数設定（編集画面）
  // ==========================================
  function detectAndShowVariables() {
    const content = document.getElementById('pm-edit-content').value;
    const variables = extractVariables(content);
    const container = document.getElementById('pm-variable-settings');

    let existingVars = {};
    if (currentEditId) {
      const prompt = data.prompts.find(p => p.id === currentEditId);
      if (prompt && prompt.variables) {
        existingVars = prompt.variables;
      }
    }

    if (variables.length === 0) {
      container.innerHTML = '<p style="color:#999;font-size:12px;">変数が見つかりません</p>';
      return;
    }

    container.innerHTML = `
      <div style="margin-bottom:12px;padding:12px;background:#f5f5f5;border-radius:8px;">
        <label style="font-weight:600;font-size:13px;display:block;margin-bottom:8px;">変数の入力タイプ設定</label>
        ${variables.map(v => {
          const existing = existingVars[v] || { type: 'text', options: [], default: '', unit: '' };
          return `
            <div style="margin-bottom:10px;padding:8px;background:white;border-radius:6px;">
              <div style="font-weight:500;color:#667eea;margin-bottom:6px;">{{${escapeHtml(v)}}}</div>
              <select data-var="${escapeHtml(v)}" class="pm-var-type" style="width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;margin-bottom:6px;">
                <option value="text" ${existing.type === 'text' ? 'selected' : ''}>テキスト入力</option>
                <option value="number" ${existing.type === 'number' ? 'selected' : ''}>数値入力</option>
                <option value="textarea" ${existing.type === 'textarea' ? 'selected' : ''}>複数行テキスト</option>
                <option value="buttons" ${existing.type === 'buttons' ? 'selected' : ''}>ボタン選択</option>
              </select>
              <input type="text" data-var-options="${escapeHtml(v)}"
                placeholder="選択肢（カンマ区切り）例: 10,20,30"
                value="${existing.options ? existing.options.join(',') : ''}"
                style="width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;margin-bottom:6px;${existing.type === 'buttons' ? '' : 'display:none;'}">
              <input type="text" data-var-default="${escapeHtml(v)}"
                placeholder="デフォルト値"
                value="${existing.default || ''}"
                style="width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;margin-bottom:6px;">
              <input type="text" data-var-unit="${escapeHtml(v)}"
                placeholder="単位（例: 円、件以上、日以内）"
                value="${existing.unit || ''}"
                style="width:100%;padding:6px;border:1px solid #ddd;border-radius:4px;">
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('.pm-var-type').forEach(select => {
      select.addEventListener('change', (e) => {
        const varName = e.target.dataset.var;
        const optionsInput = container.querySelector(`input[data-var-options="${varName}"]`);
        optionsInput.style.display = e.target.value === 'buttons' ? 'block' : 'none';
      });
    });
  }

  // ==========================================
  // プロンプト操作
  // ==========================================
  function editPrompt(id) {
    const prompt = data.prompts.find(p => p.id === id);
    if (!prompt) return;

    currentEditId = id;
    document.getElementById('pm-edit-title').value = prompt.title;
    document.getElementById('pm-edit-content').value = prompt.content;
    updateCategorySelect();
    document.getElementById('pm-edit-category').value = prompt.category;

    setTimeout(detectAndShowVariables, 100);

    switchView('edit');
  }

  function savePrompt() {
    const title = document.getElementById('pm-edit-title').value.trim();
    const category = document.getElementById('pm-edit-category').value;
    const content = document.getElementById('pm-edit-content').value.trim();

    if (!title || !content) {
      showNotification('タイトルと内容を入力してください');
      return;
    }

    const variables = {};
    document.querySelectorAll('#pm-variable-settings .pm-var-type').forEach(select => {
      const varName = select.dataset.var;
      const type = select.value;
      const optionsInput = document.querySelector(`input[data-var-options="${varName}"]`);
      const defaultInput = document.querySelector(`input[data-var-default="${varName}"]`);
      const unitInput = document.querySelector(`input[data-var-unit="${varName}"]`);
      const options = optionsInput && optionsInput.value ? optionsInput.value.split(',').map(s => s.trim()) : [];
      const defaultVal = defaultInput ? defaultInput.value.trim() : '';
      const unit = unitInput ? unitInput.value.trim() : '';
      variables[varName] = { type, options, default: defaultVal, unit };
    });

    if (currentEditId) {
      const index = data.prompts.findIndex(p => p.id === currentEditId);
      if (index !== -1) {
        data.prompts[index] = { ...data.prompts[index], title, category, content, variables };
      }
    } else {
      data.prompts.unshift({
        id: generateId(),
        title,
        category,
        content,
        variables
      });
    }

    saveData();
    currentEditId = null;
    switchView('list');
    showNotification('保存しました');
  }

  function deletePrompt(id) {
    if (!confirm('削除しますか？')) return;
    data.prompts = data.prompts.filter(p => p.id !== id);
    data.presets = data.presets.filter(p => p.promptId !== id);
    saveData();
    renderPromptList();
    showNotification('削除しました');
  }

  // ==========================================
  // プロンプト実行
  // ==========================================
  function executePrompt(id) {
    const prompt = data.prompts.find(p => p.id === id);
    if (!prompt) return;

    currentExecutePrompt = prompt;
    document.getElementById('pm-execute-title').textContent = prompt.title;

    // プリセット表示
    const presets = data.presets.filter(p => p.promptId === id);
    const presetSection = document.getElementById('pm-preset-section');
    const presetSelect = document.getElementById('pm-preset-select');

    if (presets.length > 0) {
      presetSection.style.display = 'block';
      presetSelect.innerHTML = '<option value="">-- 保存済み条件を選択 --</option>' +
        presets.map(p => `<option value="${p.id}">${escapeHtml(p.name)} (${formatDate(p.createdAt)})</option>`).join('');
    } else {
      presetSection.style.display = 'none';
    }

    const variables = extractVariables(prompt.content);
    const inputsDiv = document.getElementById('pm-variable-inputs');
    const varSettings = prompt.variables || {};

    if (variables.length === 0) {
      inputsDiv.innerHTML = '<p style="color:#666;font-size:13px;">変数なし</p>';
    } else {
      inputsDiv.innerHTML = variables.map(v => {
        const setting = varSettings[v] || { type: 'text', options: [], default: '', unit: '' };
        return renderVariableInput(v, setting);
      }).join('');

      // ボタンクリックイベント
      inputsDiv.querySelectorAll('.pm-btn-option').forEach(btn => {
        btn.addEventListener('click', () => {
          const varName = btn.dataset.var;
          // 同じ変数の他のボタンの選択を解除
          inputsDiv.querySelectorAll(`.pm-btn-option[data-var="${varName}"]`).forEach(b => {
            b.classList.remove('selected');
          });
          btn.classList.add('selected');
          updatePreview();
        });
      });

      // テキスト入力イベント
      inputsDiv.querySelectorAll('input, textarea').forEach(el => {
        el.addEventListener('input', updatePreview);
      });
    }

    updatePreview();

    document.querySelectorAll('.pm-nav button').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.pm-view').forEach(v => v.classList.remove('active'));
    document.getElementById('pm-view-execute').classList.add('active');
  }

  function renderVariableInput(varName, setting) {
    const escaped = escapeHtml(varName);
    const unit = setting.unit ? `<span class="pm-unit">${escapeHtml(setting.unit)}</span>` : '';

    switch (setting.type) {
      case 'buttons':
        return `
          <div class="pm-var-block">
            <div class="pm-var-label">${escaped} ${setting.unit ? escapeHtml(setting.unit) : ''}</div>
            <div class="pm-btn-group">
              ${setting.options.map(opt => `
                <button type="button" class="pm-btn-option ${opt === setting.default ? 'selected' : ''}"
                        data-var="${escaped}" data-value="${escapeHtml(opt)}">
                  ${escapeHtml(opt)}
                </button>
              `).join('')}
            </div>
          </div>
        `;
      case 'number':
        return `
          <div class="pm-var-block">
            <div class="pm-var-label">${escaped}</div>
            <div class="pm-input-row">
              <input type="number" data-var="${escaped}" value="${escapeHtml(setting.default || '')}" placeholder="${escaped}">
              ${unit}
            </div>
          </div>
        `;
      case 'textarea':
        return `
          <div class="pm-var-block">
            <div class="pm-var-label">${escaped}</div>
            <textarea data-var="${escaped}" placeholder="${escaped}"
                      style="width:100%;min-height:80px;padding:8px 10px;border:2px solid #667eea;border-radius:6px;resize:vertical;">${escapeHtml(setting.default || '')}</textarea>
          </div>
        `;
      default:
        return `
          <div class="pm-var-block">
            <div class="pm-var-label">${escaped}</div>
            <div class="pm-input-row">
              <input type="text" data-var="${escaped}" value="${escapeHtml(setting.default || '')}" placeholder="${escaped}">
              ${unit}
            </div>
          </div>
        `;
    }
  }

  function extractVariables(content) {
    const regex = /\{\{([^}]+)\}\}/g;
    const vars = [];
    let match;
    while ((match = regex.exec(content)) !== null) {
      if (!vars.includes(match[1])) vars.push(match[1]);
    }
    return vars;
  }

  function updatePreview() {
    if (!currentExecutePrompt) return;

    let content = currentExecutePrompt.content;
    const inputsDiv = document.getElementById('pm-variable-inputs');

    // ボタン選択の値を取得
    const buttonValues = {};
    inputsDiv.querySelectorAll('.pm-btn-option.selected').forEach(btn => {
      buttonValues[btn.dataset.var] = btn.dataset.value;
    });

    // テキスト入力の値を取得
    inputsDiv.querySelectorAll('input, textarea').forEach(el => {
      const varName = el.dataset.var;
      const value = el.value || `{{${varName}}}`;
      content = content.replace(new RegExp(`\\{\\{${escapeRegex(varName)}\\}\\}`, 'g'), value);
    });

    // ボタン選択の値を適用
    Object.entries(buttonValues).forEach(([varName, value]) => {
      content = content.replace(new RegExp(`\\{\\{${escapeRegex(varName)}\\}\\}`, 'g'), value || `{{${varName}}}`);
    });

    document.getElementById('pm-preview').textContent = content;
  }

  function copyPrompt() {
    const content = document.getElementById('pm-preview').textContent;
    navigator.clipboard.writeText(content);
    showNotification('コピーしました');
  }

  // ==========================================
  // プリセット（条件保存）
  // ==========================================
  function savePreset() {
    if (!currentExecutePrompt) return;

    const name = prompt('保存名を入力してください（例: ブランドバングル検索）');
    if (!name) return;

    const inputsDiv = document.getElementById('pm-variable-inputs');
    const values = {};

    // ボタン選択の値
    inputsDiv.querySelectorAll('.pm-btn-option.selected').forEach(btn => {
      values[btn.dataset.var] = btn.dataset.value;
    });

    // テキスト入力の値
    inputsDiv.querySelectorAll('input, textarea').forEach(el => {
      values[el.dataset.var] = el.value;
    });

    const preset = {
      id: generateId(),
      promptId: currentExecutePrompt.id,
      name,
      values,
      createdAt: Date.now()
    };

    data.presets.push(preset);
    saveData();

    const presets = data.presets.filter(p => p.promptId === currentExecutePrompt.id);
    const presetSection = document.getElementById('pm-preset-section');
    const presetSelect = document.getElementById('pm-preset-select');

    presetSection.style.display = 'block';
    presetSelect.innerHTML = '<option value="">-- 保存済み条件を選択 --</option>' +
      presets.map(p => `<option value="${p.id}">${escapeHtml(p.name)} (${formatDate(p.createdAt)})</option>`).join('');

    showNotification('条件を保存しました');
  }

  function loadPreset() {
    const presetId = document.getElementById('pm-preset-select').value;
    if (!presetId) return;

    const preset = data.presets.find(p => p.id === presetId);
    if (!preset) return;

    const inputsDiv = document.getElementById('pm-variable-inputs');

    Object.entries(preset.values).forEach(([varName, value]) => {
      // ボタン選択
      const btn = inputsDiv.querySelector(`.pm-btn-option[data-var="${varName}"][data-value="${value}"]`);
      if (btn) {
        inputsDiv.querySelectorAll(`.pm-btn-option[data-var="${varName}"]`).forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
      }

      // テキスト入力
      const input = inputsDiv.querySelector(`input[data-var="${varName}"], textarea[data-var="${varName}"]`);
      if (input) {
        input.value = value;
      }
    });

    updatePreview();
    showNotification('条件を読み込みました');
  }

  // ==========================================
  // カテゴリ操作
  // ==========================================
  function addCategory() {
    const input = document.getElementById('pm-new-category');
    const name = input.value.trim();

    if (!name) return;
    if (data.categories.includes(name)) {
      showNotification('既に存在します');
      return;
    }

    data.categories.push(name);
    saveData();
    input.value = '';
    renderCategoryList();
    updateCategoryFilter();
    updateCategorySelect();
    showNotification('追加しました');
  }

  function deleteCategory(index) {
    if (!confirm('削除しますか？')) return;
    data.categories.splice(index, 1);
    saveData();
    renderCategoryList();
    updateCategoryFilter();
    updateCategorySelect();
    showNotification('削除しました');
  }

  // ==========================================
  // ユーティリティ
  // ==========================================
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function formatDate(timestamp) {
    const d = new Date(timestamp);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  function showNotification(msg) {
    const notif = document.getElementById('pm-notification');
    notif.textContent = msg;
    notif.classList.add('show');
    setTimeout(() => notif.classList.remove('show'), 2000);
  }

  // 初期化実行
  init();
})();
