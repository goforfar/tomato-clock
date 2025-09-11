// 番茄时钟前端逻辑

// DOM 元素
const elements = {
  timeDisplay: document.getElementById('timeDisplay'),
  phaseDisplay: document.getElementById('phaseDisplay'),
  progressBar: document.getElementById('progressBar'),
  noteInput: document.getElementById('noteInput'),
  noteCounter: document.getElementById('noteCounter'),
  startFocusBtn: document.getElementById('startFocusBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  resumeBtn: document.getElementById('resumeBtn'),
  completeBtn: document.getElementById('completeBtn'),
  stopBtn: document.getElementById('stopBtn'),
  todayPomodoros: document.getElementById('todayPomodoros'),
  todayMinutes: document.getElementById('todayMinutes'),
  downloadBtn: document.getElementById('downloadBtn'),
  viewLogsBtn: document.getElementById('viewLogsBtn'),
  viewHeatmapBtn: document.getElementById('viewHeatmapBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  logsPanel: document.getElementById('logsPanel'),
  closeLogsBtn: document.getElementById('closeLogsBtn'),
  logsFilter: document.getElementById('logsFilter'),
  logsList: document.getElementById('logsList'),
  logsCount: document.getElementById('logsCount'),
  heatmapPanel: document.getElementById('heatmapPanel'),
  closeHeatmapBtn: document.getElementById('closeHeatmapBtn'),
  monthHeatmap: document.getElementById('monthHeatmap'),
  monthSelect: document.getElementById('monthSelect'),
  settingsPanel: document.getElementById('settingsPanel'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  focusMinutes: document.getElementById('focusMinutes'),
  feishuWebhook: document.getElementById('feishuWebhook'),
  enableFeishuNotification: document.getElementById('enableFeishuNotification'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  resetSettingsBtn: document.getElementById('resetSettingsBtn')
};

// 当前状态
let currentState = null;
let previousState = null;
let updateInterval = null;

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await updateDisplay();
  await updateTodayStats();
  setupEventListeners();
  startPeriodicUpdate();
});

// 设置事件监听器
function setupEventListeners() {
  // 控制按钮
  elements.startFocusBtn.addEventListener('click', () => startFocus());
  elements.pauseBtn.addEventListener('click', () => pauseTimer());
  elements.resumeBtn.addEventListener('click', () => resumeTimer());
  elements.completeBtn.addEventListener('click', () => completeTimer());
  elements.stopBtn.addEventListener('click', () => stopTimer());
  
  // 备注输入
  elements.noteInput.addEventListener('input', handleNoteInput);
  elements.noteInput.addEventListener('keydown', handleNoteKeydown);
  
  // 下载日志
  elements.downloadBtn.addEventListener('click', downloadLogs);
  
  // 查看日志
  elements.viewLogsBtn.addEventListener('click', openLogs);
  elements.closeLogsBtn.addEventListener('click', closeLogs);
  elements.logsFilter.addEventListener('change', handleFilterChange);
  
  // 热力图
  elements.viewHeatmapBtn.addEventListener('click', openHeatmap);
  elements.closeHeatmapBtn.addEventListener('click', closeHeatmap);
// 热力图月份选择器
  elements.monthSelect.addEventListener('change', () => {
    renderHeatmap();
  });
  
  // 自定义月份选择
  const customMonthSelector = document.getElementById('customMonthSelector');
  const customMonth = document.getElementById('customMonth');
  const applyCustomMonth = document.getElementById('applyCustomMonth');

  if (customMonthSelector && customMonth && applyCustomMonth) {
    applyCustomMonth.addEventListener('click', () => {
      filterLogs('custom');
    });
    
    // 设置默认值为当前月份
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    customMonth.value = `${year}-${month}`;
  }

  // 特定日期选择
  const specificDate = document.getElementById('specificDate');
  const applySpecificDate = document.getElementById('applySpecificDate');

  if (specificDate && applySpecificDate) {
    // 设置默认值为今天
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = (today.getMonth() + 1).toString().padStart(2, '0');
    const todayDay = today.getDate().toString().padStart(2, '0');
    specificDate.value = `${todayYear}-${todayMonth}-${todayDay}`;
    
    // 添加应用按钮的点击事件
    applySpecificDate.addEventListener('click', () => {
      filterLogs('specific');
    });
  }
  
  // 设置面板
  elements.settingsBtn.addEventListener('click', openSettings);
  elements.closeSettingsBtn.addEventListener('click', closeSettings);
  elements.saveSettingsBtn.addEventListener('click', saveSettings);
  elements.resetSettingsBtn.addEventListener('click', resetSettings);
  
  // 快捷键
  document.addEventListener('keydown', handleGlobalKeydown);
}

// 开始专注
async function startFocus() {
  const note = elements.noteInput.value.trim();
  try {
    await sendMessage({ action: 'startFocus', note });
    await updateDisplay();
  } catch (error) {
    console.error('启动专注失败:', error);
  }
}

// 暂停计时器
async function pauseTimer() {
  try {
    await sendMessage({ action: 'pause' });
    await updateDisplay();
  } catch (error) {
    console.error('暂停失败:', error);
  }
}

// 恢复计时器
async function resumeTimer() {
  try {
    await sendMessage({ action: 'resume' });
    await updateDisplay();
  } catch (error) {
    console.error('恢复失败:', error);
  }
}

// 停止计时器
async function stopTimer() {
  try {
    await sendMessage({ action: 'stop' });
    await updateDisplay();
    
    // 更新统计数据（防止手动停止时统计不更新）
    await updateTodayStats();
    
    // 清空备注
    elements.noteInput.value = '';
    updateNoteCounter();
  } catch (error) {
    console.error('停止失败:', error);
  }
}

// 手动完成计时器
async function completeTimer() {
  try {
    // 先确保备注已经同步到background
    if (currentState && currentState.phase !== 'idle') {
      await sendMessage({ 
        action: 'updateNote', 
        note: elements.noteInput.value.trim() 
      });
    }
    
    await sendMessage({ action: 'complete' });
    await updateDisplay();
    
    // 更新统计数据
    await updateTodayStats();
    
    // 清空备注
    elements.noteInput.value = '';
    updateNoteCounter();
    
    // 显示完成提示
    showToast('番茄钟已手动完成！', 'success');
  } catch (error) {
    console.error('完成失败:', error);
  }
}

// 处理备注输入
function handleNoteInput() {
  updateNoteCounter();
  showSaveStatus('输入...');
  debounceUpdateNote();
}

// 处理备注快捷键
function handleNoteKeydown(event) {
  if (event.key === 'Enter') {
    elements.noteInput.blur();
  }
}

// 处理全局快捷键
function handleGlobalKeydown(event) {
  if (event.ctrlKey && event.key === 'e') {
    event.preventDefault();
    elements.noteInput.focus();
    elements.noteInput.select();
  }
}

// 更新备注计数器
function updateNoteCounter() {
  const length = elements.noteInput.value.length;
  elements.noteCounter.textContent = `${length}/100`;
  
  if (length > 90) {
    elements.noteCounter.style.color = '#e53e3e';
  } else if (length > 70) {
    elements.noteCounter.style.color = '#dd6b20';
  } else {
    elements.noteCounter.style.color = '#a0aec0';
  }
}

// 防抖更新备注
let noteUpdateTimeout = null;
let inputStatusTimeout = null;

function debounceUpdateNote() {
  clearTimeout(noteUpdateTimeout);
  clearTimeout(inputStatusTimeout);
  
  noteUpdateTimeout = setTimeout(async () => {
    if (currentState && currentState.phase !== 'idle') {
      try {
        await sendMessage({ 
          action: 'updateNote', 
          note: elements.noteInput.value.trim() 
        });
        showSaveStatus('已保存', 'success');
      } catch (error) {
        console.error('更新备注失败:', error);
        showSaveStatus('保存失败', 'error');
      }
    } else {
      // 在idle状态下，不保存备注，只显示提示
      showSaveStatus('番茄钟启动后将保存备注', 'info');
    }
    
    // 设置延迟隐藏输入状态提示
    inputStatusTimeout = setTimeout(() => {
      const saveStatus = document.getElementById('save-status');
      if (saveStatus && saveStatus.textContent === '输入...') {
        saveStatus.style.display = 'none';
      }
    }, 2000);
  }, 500);
}

// 下载日志
async function downloadLogs() {
  try {
    elements.downloadBtn.disabled = true;
    elements.downloadBtn.textContent = '下载中...';
    
    const result = await sendMessage({ action: 'downloadLogs' });
    
    if (result.success) {
      showToast(`日志已下载: ${result.filename}`);
    } else {
      showToast(result.message || '下载失败', 'error');
    }
  } catch (error) {
    console.error('下载日志失败:', error);
    showToast('下载失败', 'error');
  } finally {
    elements.downloadBtn.disabled = false;
    elements.downloadBtn.textContent = '📥 下载日志';
  }
}

// 打开设置面板
function openSettings() {
  elements.settingsPanel.style.display = 'block';
}

// 关闭设置面板
function closeSettings() {
  elements.settingsPanel.style.display = 'none';
}

// 加载设置
async function loadSettings() {
  try {
    console.log('正在加载设置...');
    const state = await sendMessage({ action: 'getState' });
    console.log('从后台接收到的状态:', state);
    
    if (state && state.settings) {
      console.log('成功加载设置:', state.settings);
      elements.focusMinutes.value = state.settings.focusMinutes;
      elements.feishuWebhook.value = state.settings.feishuWebhook || '';
      elements.enableFeishuNotification.checked = state.settings.enableFeishuNotification || false;
    } else {
      console.warn('未能从后台获取设置或设置为空');
    }
  } catch (error) {
    console.error('加载设置失败:', error);
  }
}

// 保存设置
async function saveSettings() {
  try {
    const settings = {
      focusMinutes: parseInt(elements.focusMinutes.value),
      feishuWebhook: elements.feishuWebhook.value.trim(),
      enableFeishuNotification: elements.enableFeishuNotification.checked
    };
    
    // 验证设置
    if (settings.focusMinutes < 1 || settings.focusMinutes > 60) {
      showToast('专注时间必须在1-60分钟之间', 'error');
      return;
    }
    
    // 验证飞书Webhook URL
    if (settings.enableFeishuNotification && settings.feishuWebhook) {
      if (!settings.feishuWebhook.startsWith('https://open.feishu.cn/open-apis/bot/v2/hook/')) {
        showToast('请输入有效的飞书机器人Webhook URL', 'error');
        return;
      }
    }
    
    if (settings.enableFeishuNotification && !settings.feishuWebhook) {
      showToast('启用飞书通知时必须填写Webhook URL', 'error');
      return;
    }
    
    console.log('正在保存设置:', settings);
    const response = await sendMessage({ action: 'updateSettings', settings });
    
    if (response && response.success) {
      showToast('设置已成功保存');
      console.log('设置保存成功');
    } else {
      const errorMsg = response && response.error ? response.error : '未知错误';
      showToast(`设置保存失败: ${errorMsg}`, 'error');
      console.error('设置保存失败:', errorMsg);
      return;
    }
    
    closeSettings();
  } catch (error) {
    console.error('保存设置失败:', error);
    showToast(`保存失败: ${error.message}`, 'error');
  }
}

// 重置设置
function resetSettings() {
  elements.focusMinutes.value = 25;
  elements.feishuWebhook.value = '';
  elements.enableFeishuNotification.checked = false;
}

// 更新显示
async function updateDisplay() {
  try {
    const newState = await sendMessage({ action: 'getState' });
    
    // 检查状态是否从运行状态变为空闲状态（番茄钟完成）
    if (previousState && 
        previousState.phase === 'focus' && 
        newState.phase === 'idle') {
      // 立即更新统计数据
      await updateTodayStats();
    }
    
    previousState = currentState;
    currentState = newState;
    
    // 更新时间显示
    updateTimeDisplay();
    
    // 更新阶段显示
    updatePhaseDisplay();
    
    // 更新进度条
    updateProgressBar();
    
    // 更新按钮状态
    updateButtonStates();
    
    // 更新备注
    updateNoteInput();
    
  } catch (error) {
    console.error('更新显示失败:', error);
  }
}

// 更新时间显示
function updateTimeDisplay() {
  if (!currentState) return;
  
  let timeText = '25:00';
  
  if (currentState.phase === 'idle') {
    const focusMinutes = currentState.settings?.focusMinutes || 25;
    timeText = `${focusMinutes}:00`;
  } else {
    const remaining = Math.max(0, currentState.remaining || 0);
    const minutes = Math.floor(remaining / (1000 * 60));
    const seconds = Math.floor((remaining % (1000 * 60)) / 1000);
    timeText = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  
  elements.timeDisplay.textContent = timeText;
  
  // 添加动画效果
  if (currentState.phase !== 'idle' && !currentState.paused) {
    elements.timeDisplay.parentElement.classList.add('active');
  } else {
    elements.timeDisplay.parentElement.classList.remove('active');
  }
}

// 更新阶段显示
function updatePhaseDisplay() {
  if (!currentState) return;
  
  let phaseText = '准备开始';
  
  switch (currentState.phase) {
    case 'focus':
      phaseText = currentState.paused ? '专注已暂停' : '专注中';
      break;
    case 'idle':
      phaseText = '准备开始';
      break;
  }
  
  elements.phaseDisplay.textContent = phaseText;
}

// 更新进度条
function updateProgressBar() {
  if (!currentState) return;
  
  let progress = 0;
  
  if (currentState.phase !== 'idle') {
    const totalTime = (currentState.settings?.focusMinutes || 25) * 60 * 1000;
    
    const remaining = Math.max(0, currentState.remaining || 0);
    progress = Math.max(0, Math.min(100, ((totalTime - remaining) / totalTime) * 100));
  }
  
  elements.progressBar.style.width = `${progress}%`;
}

// 更新按钮状态
function updateButtonStates() {
  if (!currentState) return;
  
  // 隐藏所有按钮
  elements.startFocusBtn.style.display = 'none';
  elements.pauseBtn.style.display = 'none';
  elements.resumeBtn.style.display = 'none';
  elements.completeBtn.style.display = 'none';
  elements.stopBtn.style.display = 'none';
  
  switch (currentState.phase) {
    case 'idle':
      elements.startFocusBtn.style.display = 'block';
      break;
      
    case 'focus':
      if (currentState.paused) {
        elements.resumeBtn.style.display = 'block';
        elements.completeBtn.style.display = 'block';
        elements.stopBtn.style.display = 'block';
      } else {
        elements.pauseBtn.style.display = 'block';
        elements.completeBtn.style.display = 'block';
        elements.stopBtn.style.display = 'block';
      }
      break;
  }
}

// 更新备注输入
function updateNoteInput() {
  if (!currentState) return;
  
  // 只在开始新的专注时清空备注
  if (currentState.phase === 'focus' && elements.noteInput.value === '' && currentState.note) {
    elements.noteInput.value = currentState.note;
    updateNoteCounter();
  }
  
  // 备注输入始终启用，允许在idle状态下输入备注
  elements.noteInput.disabled = false;
}

// 更新今日统计
async function updateTodayStats() {
  try {
    const stats = await sendMessage({ action: 'getTodayStats' });
    elements.todayPomodoros.textContent = stats.completedPomodoros;
    elements.todayMinutes.textContent = stats.totalFocusMinutes;
  } catch (error) {
    console.error('更新统计失败:', error);
  }
}

// 开始定期更新
function startPeriodicUpdate() {
  updateInterval = setInterval(async () => {
    await updateDisplay();
  }, 1000);
  
  // 每30秒更新一次统计数据
  setInterval(async () => {
    await updateTodayStats();
  }, 30000);
}

// 发送消息到后台
function sendMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(response);
      }
    });
  });
}

// 显示提示消息
function showToast(message, type = 'success') {
  // 创建提示元素
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  
  // 添加样式
  Object.assign(toast.style, {
    position: 'fixed',
    top: '20px',
    right: '20px',
    padding: '12px 16px',
    borderRadius: '8px',
    color: 'white',
    fontSize: '14px',
    fontWeight: '500',
    zIndex: '10000',
    transform: 'translateX(100%)',
    transition: 'transform 0.3s ease',
    backgroundColor: type === 'error' ? '#e53e3e' : '#48bb78'
  });
  
  document.body.appendChild(toast);
  
  // 显示动画
  setTimeout(() => {
    toast.style.transform = 'translateX(0)';
  }, 100);
  
  // 自动隐藏
  setTimeout(() => {
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => {
      document.body.removeChild(toast);
    }, 300);
  }, 3000);
}

// 显示保存状态
function showSaveStatus(message, type = 'info') {
  const saveStatus = document.getElementById('save-status');
  if (!saveStatus) {
    console.error('save-status element not found');
    return;
  }
  
  saveStatus.textContent = message;
  saveStatus.style.display = 'block';
  
  // 设置颜色
  if (type === 'success') {
    saveStatus.style.backgroundColor = '#c6f6d5';
    saveStatus.style.color = '#22543d';
  } else if (type === 'error') {
    saveStatus.style.backgroundColor = '#fed7d7';
    saveStatus.style.color = '#742a2a';
  } else {
    saveStatus.style.backgroundColor = '#e2e8f0';
    saveStatus.style.color = '#4a5568';
  }
  
  // 自动隐藏（除了输入中状态，输入中状态由debounceUpdateNote控制隐藏）
  if (type !== 'info' && message !== '输入...') {
    setTimeout(() => {
      saveStatus.style.display = 'none';
    }, 2000);
  }
}

// 日志相关功能
let allLogs = [];

// 热力图相关功能
async function openHeatmap() {
  elements.heatmapPanel.style.display = 'flex';
  
  await loadLogs(); // 确保日志已加载
  initializeMonthSelector(); // 初始化月份选择器
  renderHeatmap(); // 显示月视图
}

function closeHeatmap() {
  elements.heatmapPanel.style.display = 'none';
}

function renderHeatmap() {
  if (!allLogs || allLogs.length === 0) {
    elements.monthHeatmap.innerHTML = '<div class="heatmap-empty">暂无专注数据</div>';
    return;
  }
  
  // 只处理专注类型的日志
  const focusLogs = allLogs.filter(log => log.type === 'focus');
  renderMonthHeatmap(focusLogs);
}



// 周视图已移除

// 初始化月份选择器
function initializeMonthSelector() {
  if (!allLogs || allLogs.length === 0) {
    return;
  }
  
  // 获取所有日志的月份（基于结束时间）
  const months = new Set();
  allLogs.forEach(log => {
    if (log.type === 'focus') {
      // 使用结束时间来确定月份归属
      const endTime = new Date(log.endISO || log.endTime);
      const monthKey = `${endTime.getFullYear()}-${String(endTime.getMonth() + 1).padStart(2, '0')}`;
      months.add(monthKey);
    }
  });
  
  // 按时间排序
  const sortedMonths = Array.from(months).sort().reverse();
  
  // 清空并重新填充选择器
  elements.monthSelect.innerHTML = '';
  
  sortedMonths.forEach(monthKey => {
    const [year, month] = monthKey.split('-');
    const option = document.createElement('option');
    option.value = monthKey;
    option.textContent = `${year}年${month}月`;
    elements.monthSelect.appendChild(option);
  });
  
  // 默认选择当前月份或最新月份
  const currentMonth = new Date();
  const currentMonthKey = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}`;
  
  if (sortedMonths.includes(currentMonthKey)) {
    elements.monthSelect.value = currentMonthKey;
  } else if (sortedMonths.length > 0) {
    elements.monthSelect.value = sortedMonths[0];
  }
}

function renderMonthHeatmap(logs) {
  // 获取选择的月份
  const selectedMonth = elements.monthSelect.value;
  if (!selectedMonth) {
    return;
  }
  
  const [year, month] = selectedMonth.split('-').map(Number);
  
  // 当月第一天
  const firstDayOfMonth = new Date(year, month - 1, 1);
  // 下月第一天
  const firstDayOfNextMonth = new Date(year, month, 1);
  // 当月最后一天
  const lastDayOfMonth = new Date(firstDayOfNextMonth);
  lastDayOfMonth.setDate(lastDayOfMonth.getDate() - 1);
  
  // 当月天数
  const daysInMonth = lastDayOfMonth.getDate();
  
  // 当月第一天是星期几（0-6，0是周日）
  const firstDayWeekday = firstDayOfMonth.getDay();
  
  // 按天统计专注时间
  const dailyData = {};
  for (let i = 1; i <= daysInMonth; i++) {
    dailyData[i] = 0;
  }
  
  // 筛选当月的日志（按结束时间归类）
  const thisMonthLogs = logs.filter(log => {
    const logDate = new Date(log.endISO || log.endTime);
    return logDate.getFullYear() === year && logDate.getMonth() === (month - 1);
  });
  
  thisMonthLogs.forEach(log => {
    const endTime = new Date(log.endISO || log.endTime);
    const day = endTime.getDate(); // 1-31
    const duration = log.minutes || 0;
    
    dailyData[day] += duration;
  });
  
  // 找出最大值，用于计算颜色深浅
  const maxValue = Math.max(...Object.values(dailyData));
  
  // 生成热力图HTML
  let html = '<div class="month-heatmap">';
  html += `<div class="heatmap-title">${year}年${month}月专注分布</div>`;
  
  // 添加星期标签
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  html += '<div class="month-weekday-labels">';
  weekdays.forEach(day => {
    html += `<div class="month-weekday">周${day}</div>`;
  });
  html += '</div>';
  
  // 创建日历网格
  html += '<div class="month-grid">';
  
  // 添加空白格子，直到月份第一天
  for (let i = 0; i < firstDayWeekday; i++) {
    html += '<div class="month-day" style="visibility: hidden;"></div>';
  }
  
  // 添加每天的格子
  for (let day = 1; day <= daysInMonth; day++) {
    const value = dailyData[day];
    const title = `${month}月${day}日: ${value}分钟`;
    
    let backgroundColor;
    if (value === 0) {
      // 没有专注时间时使用白色背景
      backgroundColor = 'white';
    } else {
      // 有专注时间时使用绿色渐变
      const intensity = maxValue > 0 ? value / maxValue : 0;
      const alpha = Math.max(0.2, intensity);
      backgroundColor = `rgba(76, 175, 80, ${alpha})`;
    }
    
    html += `
      <div class="month-day" style="background-color: ${backgroundColor};" title="${title}">
        <div class="month-day-label">${day}</div>
      </div>
    `;
  }
  
  html += '</div></div>';
  
  elements.monthHeatmap.innerHTML = html;
}

async function openLogs() {
  elements.logsPanel.style.display = 'block';
  await loadLogs();
}

function closeLogs() {
  elements.logsPanel.style.display = 'none';
}

async function loadLogs() {
  try {
    const response = await sendMessage({ action: 'getLogs' });
    console.log('日志响应:', response);
    if (response && response.logs) {
      allLogs = response.logs;
      console.log('加载的日志数量:', allLogs.length);
      filterLogs();
    } else {
      console.log('没有日志数据或响应格式错误');
      allLogs = [];
      displayLogs([]);
    }
  } catch (error) {
    console.error('加载日志失败:', error);
    allLogs = [];
    displayLogs([]);
  }
}

// 处理筛选器变化
function handleFilterChange() {
  const filterValue = elements.logsFilter.value;
  const customMonthSelector = document.getElementById('customMonthSelector');
  
  // 显示或隐藏自定义月份选择器
  if (customMonthSelector) {
    customMonthSelector.style.display = filterValue === 'custom' ? 'block' : 'none';
  }
  
  // 应用筛选
  filterLogs(filterValue);
}

// 筛选日志
function filterLogs(filterType) {
  const filterValue = filterType || elements.logsFilter.value;
  const now = new Date();
  let filteredLogs = [];
  
  switch (filterValue) {
    case 'today':
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const endOfToday = new Date(today);
      endOfToday.setHours(23, 59, 59, 999);
      filteredLogs = allLogs.filter(log => {
        const logDate = new Date(log.startISO || log.startTime);
        return logDate >= today && logDate <= endOfToday;
      });
      break;
    case 'week':
      // 获取本周的第一天（周日）
      const firstDayOfWeek = new Date(now);
      const day = now.getDay(); // 0是周日，1是周一，以此类推
      firstDayOfWeek.setDate(now.getDate() - day); // 设置为本周的周日
      firstDayOfWeek.setHours(0, 0, 0, 0); // 设置为当天的0点
      
      // 设置本周最后一天为23:59:59.999
      const lastDayOfWeek = new Date(firstDayOfWeek);
      lastDayOfWeek.setDate(firstDayOfWeek.getDate() + 6);
      lastDayOfWeek.setHours(23, 59, 59, 999);
      
      filteredLogs = allLogs.filter(log => {
        const logDate = new Date(log.startISO || log.startTime);
        return logDate >= firstDayOfWeek && logDate <= lastDayOfWeek;
      });
      break;
    case 'month':
      // 获取当前月份的第一天
      const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      // 获取当前月份的最后一天
      const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      lastDayOfMonth.setHours(23, 59, 59, 999);
      
      filteredLogs = allLogs.filter(log => {
        const logDate = new Date(log.startISO || log.startTime);
        return logDate >= firstDayOfMonth && logDate <= lastDayOfMonth;
      });
      break;
    case 'specific':
      // 获取用户选择的特定日期
      const specificDate = document.getElementById('specificDate');
      if (specificDate && specificDate.value) {
        const selectedDate = new Date(specificDate.value);
        // 设置为当天的0点
        selectedDate.setHours(0, 0, 0, 0);
        // 创建当天结束时间 23:59:59.999
        const endOfDay = new Date(selectedDate);
        endOfDay.setHours(23, 59, 59, 999);
        
        console.log('特定日期筛选:', selectedDate, endOfDay);
        
        filteredLogs = allLogs.filter(log => {
          const logDate = new Date(log.startISO || log.startTime);
          return logDate >= selectedDate && logDate <= endOfDay;
        });
      } else {
        filteredLogs = allLogs;
      }
      break;
    case 'custom':
      // 获取用户选择的月份
      const customMonth = document.getElementById('customMonth');
      if (customMonth && customMonth.value) {
        const [year, month] = customMonth.value.split('-').map(Number);
        const startDate = new Date(year, month - 1, 1); // 月份从0开始，所以要减1
        
        // 计算月末（下个月的第0天就是当前月的最后一天）
        const endDate = new Date(year, month, 0); 
        // 设置为当天的23:59:59.999，确保包含整天
        endDate.setHours(23, 59, 59, 999);
        
        console.log('自定义月份筛选:', startDate, endDate);
        
        filteredLogs = allLogs.filter(log => {
          const logDate = new Date(log.startISO || log.startTime);
          return logDate >= startDate && logDate <= endDate;
        });
      } else {
        filteredLogs = allLogs;
      }
      break;
    default:
      filteredLogs = allLogs;
  }
  
  displayLogs(filteredLogs);
}

function displayLogs(logs) {
  elements.logsCount.textContent = logs.length;
  
  if (logs.length === 0) {
    elements.logsList.innerHTML = '<div class="logs-empty">暂无日志记录</div>';
    return;
  }
  
  // 按时间倒序排列
  logs.sort((a, b) => new Date(b.startISO || b.startTime) - new Date(a.startISO || a.startTime));
  
  const logsHtml = logs.map((log, index) => {
    const startTime = new Date(log.startISO || log.startTime);
    const endTime = new Date(log.endISO || log.endTime);
    const duration = log.minutes || Math.round((endTime - startTime) / 60000); // 使用记录的分钟数或计算
    const type = log.type === 'focus' ? '专注' : '休息';
    const icon = log.type === 'focus' ? '🍅' : '☕';
    
    // 获取星期几信息，优先使用记录的weekday，否则从时间计算
    let weekday = log.weekday;
    if (!weekday) {
      const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      weekday = weekdays[startTime.getDay()];
    }
    
    // 为每个日志项生成唯一ID
    const logId = log.startISO || log.startTime;
    
    return `
      <div class="log-item" data-log-id="${logId}">
        <div class="log-date">
          ${startTime.toLocaleDateString()} ${weekday} ${startTime.toLocaleTimeString()} - ${endTime.toLocaleTimeString()}
        </div>
        <div class="log-duration">
          ${icon} ${type} ${duration} 分钟
        </div>
        <div class="log-note-container">
          <div class="log-note" data-original-note="${(log.note || '').replace(/"/g, '&quot;')}">${log.note || ''}</div>
          <button class="edit-note-btn" data-log-id="${logId}" title="编辑备注">✏️</button>
        </div>
      </div>
    `;
  }).join('');

  elements.logsList.innerHTML = logsHtml;
  
  // 为编辑按钮添加事件监听器
  const editButtons = elements.logsList.querySelectorAll('.edit-note-btn');
  editButtons.forEach(button => {
    button.addEventListener('click', (e) => {
      const logId = e.target.dataset.logId;
      editLogNote(logId);
    });
  });
}

// 编辑日志备注功能
function editLogNote(logId) {
  const logItem = document.querySelector(`[data-log-id="${logId}"]`);
  if (!logItem) return;
  
  const noteElement = logItem.querySelector('.log-note');
  const editBtn = logItem.querySelector('.edit-note-btn');
  const originalNote = noteElement.dataset.originalNote || '';
  
  // 如果已经在编辑状态，则取消编辑
  if (noteElement.querySelector('input')) {
    cancelEditNote(logId);
    return;
  }
  
  // 创建多行文本域
  const textarea = document.createElement('textarea');
  textarea.value = originalNote;
  textarea.className = 'edit-note-textarea';
  textarea.maxLength = 200;
  textarea.placeholder = '输入备注...';
  textarea.rows = 3;
  
  // 创建保存和取消按钮
  const saveBtn = document.createElement('button');
  saveBtn.textContent = '✓';
  saveBtn.className = 'save-note-btn';
  saveBtn.title = '保存';
  
  const cancelBtn = document.createElement('button');
  cancelBtn.textContent = '✕';
  cancelBtn.className = 'cancel-note-btn';
  cancelBtn.title = '取消';
  
  // 替换内容
  noteElement.innerHTML = '';
  noteElement.appendChild(textarea);
  noteElement.appendChild(saveBtn);
  noteElement.appendChild(cancelBtn);
  
  // 隐藏编辑按钮
  editBtn.style.display = 'none';
  
  // 聚焦文本域并选中文本
  textarea.focus();
  textarea.select();
  
  // 事件处理
  saveBtn.onclick = () => saveLogNote(logId);
  cancelBtn.onclick = () => cancelEditNote(logId);
  
  textarea.onkeydown = (e) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      saveLogNote(logId);
    } else if (e.key === 'Escape') {
      cancelEditNote(logId);
    }
  };
}

function cancelEditNote(logId) {
  const logItem = document.querySelector(`[data-log-id="${logId}"]`);
  if (!logItem) return;
  
  const noteElement = logItem.querySelector('.log-note');
  const editBtn = logItem.querySelector('.edit-note-btn');
  const originalNote = noteElement.dataset.originalNote || '';
  
  // 恢复原始内容
  noteElement.innerHTML = originalNote;
  editBtn.style.display = 'inline-block';
}

async function saveLogNote(logId) {
  const logItem = document.querySelector(`[data-log-id="${logId}"]`);
  if (!logItem) return;
  
  const noteElement = logItem.querySelector('.log-note');
  const editBtn = logItem.querySelector('.edit-note-btn');
  const textarea = noteElement.querySelector('textarea');
  
  if (!textarea) return;
  
  const newNote = textarea.value.trim();
  const originalNote = noteElement.dataset.originalNote || '';
  
  // 检查内容是否有变更
  if (newNote === originalNote) {
    // 内容未变更，直接取消编辑并显示提示
    cancelEditNote(logId);
    showToast('备注未变更', 'info');
    return;
  }
  
  try {
    // 发送更新请求到background
    const response = await sendMessage({
      action: 'updateLogNote',
      logId: logId,
      note: newNote
    });
    
    if (response.success) {
      // 更新显示
      noteElement.dataset.originalNote = newNote;
      noteElement.innerHTML = newNote;
      editBtn.style.display = 'inline-block';
      
      // 更新本地日志数据
      const logIndex = allLogs.findIndex(log => (log.startISO || log.startTime) === logId);
      if (logIndex !== -1) {
        allLogs[logIndex].note = newNote;
      }
      
      showToast('备注已更新', 'success');
    } else {
      showToast('更新失败: ' + (response.error || '未知错误'), 'error');
      cancelEditNote(logId);
    }
  } catch (error) {
    console.error('更新日志备注失败:', error);
    showToast('更新失败', 'error');
    cancelEditNote(logId);
  }
}

// 页面卸载时清理
window.addEventListener('beforeunload', () => {
  if (updateInterval) {
    clearInterval(updateInterval);
  }
});