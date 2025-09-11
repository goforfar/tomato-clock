// 番茄时钟后台服务工作者

// 默认设置
const DEFAULT_SETTINGS = {
  focusMinutes: 25,
  feishuWebhook: '',
  enableFeishuNotification: false
};

// 当前状态
let currentState = {
  phase: 'idle', // 'idle' | 'focus'
  targetTime: 0,
  note: '',
  paused: false,
  remainingOnPause: 0,
  startTime: 0,
  settings: DEFAULT_SETTINGS
};

// 图标管理函数
function setActiveIcon() {
  chrome.action.setIcon({
    path: {
      '16': 'icons/16-active.png',
      '48': 'icons/48-active.png',
      '128': 'icons/128-active.png'
    }
  });
}

function setInactiveIcon() {
  chrome.action.setIcon({
    path: {
      '16': 'icons/16.png',
      '48': 'icons/48.png',
      '128': 'icons/128.png'
    }
  });
}

// 发送飞书通知
async function sendFeishuNotification(startTime, endTime, minutes, note, phase) {
  if (!currentState.settings.enableFeishuNotification || !currentState.settings.feishuWebhook) {
    console.log('飞书通知未启用或未配置Webhook URL');
    return;
  }

  const startTimeStr = new Date(startTime).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  
  const endTimeStr = new Date(endTime).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const phaseText = phase === 'focus' ? '专注' : '休息';
  const emoji = phase === 'focus' ? '🍅' : '☕';
  
  const message = {
    msg_type: 'text',
    content: {
      text: `${emoji} 番茄钟${phaseText}完成通知\n\n` +
            `📅 开始时间：${startTimeStr}\n` +
            `⏰ 结束时间：${endTimeStr}\n` +
            `⏱️ 时长：${minutes}分钟\n` +
            `📝 备注：${note || '无'}\n\n` +
            `恭喜完成一个${phaseText}时间段！`
    }
  };

  try {
    console.log('发送飞书通知:', message);
    
    const response = await fetch(currentState.settings.feishuWebhook, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    });

    if (response.ok) {
      const result = await response.json();
      console.log('飞书通知发送成功:', result);
    } else {
      console.error('飞书通知发送失败:', response.status, response.statusText);
      const errorText = await response.text();
      console.error('错误详情:', errorText);
    }
  } catch (error) {
    console.error('发送飞书通知时出错:', error);
  }
}

// 扩展安装时的初始化
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // 首次安装欢迎通知
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/48.png',
      title: '番茄时钟已安装',
      message: '欢迎使用番茄时钟！点击扩展图标开始专注工作。'
    });
    
    // 初始化存储
    await chrome.storage.local.set({
      logs: [],
      settings: DEFAULT_SETTINGS
    });
  }
  
  // 加载设置
  const result = await chrome.storage.local.get(['settings']);
  if (result.settings) {
    currentState.settings = result.settings;
  }
  
  // 根据当前状态设置图标
  if (currentState.phase === 'idle') {
    setInactiveIcon();
  } else {
    setActiveIcon();
  }
});

// 处理来自popup的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // 处理keepAlive消息
  if (message.type === 'keepAlive') {
    sendResponse({ alive: true });
    return;
  }
  
  switch (message.action) {
    case 'getState':
      sendResponse(getCurrentStateWithRemaining());
      break;
      
    case 'startFocus':
      startTimer('focus', message.note || '');
      sendResponse({ success: true });
      break;
      

      
    case 'pause':
      pauseTimer();
      sendResponse({ success: true });
      break;
      
    case 'resume':
      resumeTimer();
      sendResponse({ success: true });
      break;
      
    case 'stop':
      stopTimer();
      sendResponse({ success: true });
      break;
      
    case 'complete':
      completeTimer();
      sendResponse({ success: true });
      break;
      
    case 'updateNote':
      updateNote(message.note);
      sendResponse({ success: true });
      break;
      
    case 'updateSettings':
      updateSettings(message.settings);
      sendResponse({ success: true });
      break;
      
    case 'getTodayStats':
      getTodayStats().then(stats => sendResponse(stats));
      return true; // 异步响应
      
    case 'downloadLogs':
      downloadLogs().then(result => sendResponse(result));
      return true; // 异步响应
      
    case 'getLogs':
      getLogs().then(result => sendResponse(result));
      return true; // 异步响应
      
    case 'updateLogNote':
      try {
        const { logId, note } = message;
        updateLogNote(logId, note).then(result => {
          sendResponse({ success: true, result });
        }).catch(error => {
          console.error('更新日志备注失败:', error);
          sendResponse({ success: false, error: error.message });
        });
      } catch (error) {
        console.error('更新日志备注失败:', error);
        sendResponse({ success: false, error: error.message });
      }
      return true; // 异步响应
      break;
  }
});

// 保持Service Worker活跃
let keepAliveInterval;

function keepServiceWorkerAlive() {
  // 每25秒发送一个消息给自己，防止Service Worker休眠
  keepAliveInterval = setInterval(() => {
    chrome.runtime.sendMessage({ type: 'keepAlive' }, () => {
      if (chrome.runtime.lastError) {
        // 忽略错误，这是正常的
      }
    });
  }, 25000);
}

// 启动时开始保持活跃并加载设置
keepServiceWorkerAlive();

// 确保每次Service Worker启动时都加载设置
async function loadSettingsOnStartup() {
  try {
    const result = await chrome.storage.local.get(['settings']);
    if (result.settings) {
      currentState.settings = result.settings;
      console.log('Service Worker启动时加载设置成功:', result.settings);
    } else {
      console.log('未找到已保存的设置，使用默认设置');
    }
  } catch (error) {
    console.error('加载设置时出错:', error);
  }
}

// 启动时加载设置
loadSettingsOnStartup();

// 处理闹钟事件
chrome.alarms.onAlarm.addListener((alarm) => {
  console.log('⏰ 闹钟触发！闹钟名称:', alarm.name, '触发时间:', new Date().toISOString());
  if (alarm.name === 'pomodoroTimer') {
    console.log('⏰ 番茄钟闹钟触发，调用handleTimerComplete');
    handleTimerComplete();
  }
});

// 开始计时器
function startTimer(phase, note = '') {
  // 只支持专注阶段
  if (phase !== 'focus') return;
  
  const minutes = currentState.settings.focusMinutes;
  const now = Date.now();
  
  currentState.phase = phase;
  currentState.targetTime = now + (minutes * 60 * 1000);
  currentState.note = note;
  currentState.paused = false;
  currentState.remainingOnPause = 0;
  currentState.startTime = now;
  
  // 设置闹钟
  console.log('⏰ 创建闹钟 - 当前时间:', new Date().toISOString());
  console.log('⏰ 创建闹钟 - 目标时间:', new Date(currentState.targetTime).toISOString());
  console.log('⏰ 创建闹钟 - 持续时间(分钟):', minutes);
  chrome.alarms.create('pomodoroTimer', {
    when: currentState.targetTime
  });
  console.log('⏰ 闹钟已创建');
  
  // 设置活动图标（显示红点）
  setActiveIcon();
  
  // 发送通知
  const title = '开始专注';
  const message = note ? `备注: ${note.substring(0, 10)}${note.length > 10 ? '...' : ''}` : '专注工作时间开始！';
  
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/48.png',
    title: title,
    message: message
  });
}

// 暂停计时器
function pauseTimer() {
  if (currentState.phase === 'idle' || currentState.paused) return;
  
  const now = Date.now();
  currentState.remainingOnPause = currentState.targetTime - now;
  currentState.paused = true;
  
  // 清除闹钟
  chrome.alarms.clear('pomodoroTimer');
  
  // 恢复普通图标
  setInactiveIcon();
}

// 恢复计时器
function resumeTimer() {
  if (currentState.phase === 'idle' || !currentState.paused) return;
  
  const now = Date.now();
  currentState.targetTime = now + currentState.remainingOnPause;
  currentState.paused = false;
  currentState.remainingOnPause = 0;
  
  // 重新设置闹钟
  chrome.alarms.create('pomodoroTimer', {
    when: currentState.targetTime
  });
  
  // 恢复活动图标（显示红点）
  setActiveIcon();
}

// 停止计时器
function stopTimer() {
  // 保留用户设置
  const userSettings = currentState.settings;
  currentState.phase = 'idle';
  currentState.targetTime = 0;
  currentState.note = '';
  currentState.paused = false;
  currentState.remainingOnPause = 0;
  currentState.startTime = 0;
  currentState.settings = userSettings;
  
  // 清除闹钟
  chrome.alarms.clear('pomodoroTimer');
  
  // 恢复普通图标
  setInactiveIcon();
}

// 手动完成计时器
async function completeTimer() {
  if (currentState.phase === 'idle' || currentState.phase !== 'focus') return;
  
  const endTime = Date.now();
  const startTime = currentState.startTime;
  const phase = currentState.phase;
  const note = currentState.note;
  
  // 计算实际专注时间（排除暂停期间的时间）
  let actualMinutes;
  if (currentState.paused) {
    // 如果当前暂停，实际时间 = 设定时间 - 剩余时间
    const totalMinutes = currentState.settings.focusMinutes;
    const remainingMinutes = currentState.remainingOnPause / (1000 * 60);
    actualMinutes = Math.round(totalMinutes - remainingMinutes);
  } else {
    // 如果当前运行中，实际时间 = 设定时间 - 当前剩余时间
    const totalMinutes = currentState.settings.focusMinutes;
    const remainingMinutes = Math.max(0, currentState.targetTime - endTime) / (1000 * 60);
    actualMinutes = Math.round(totalMinutes - remainingMinutes);
  }
  
  // 确保实际时间不为负数
  actualMinutes = Math.max(0, actualMinutes);
  
  // 记录日志
  const startDate = new Date(startTime);
  const endDate = new Date(endTime);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  
  const logEntry = {
    startISO: startDate.toISOString(),
    endISO: endDate.toISOString(),
    weekday: weekdays[startDate.getDay()],
    note: note,
    minutes: actualMinutes,
    type: phase
  };
  
  // 保存到存储
  const result = await chrome.storage.local.get(['logs']);
  const logs = result.logs || [];
  logs.push(logEntry);
  await chrome.storage.local.set({ logs });
  
  // 发送飞书通知
  await sendFeishuNotification(startTime, endTime, actualMinutes, note, phase);
  
  // 发送完成通知
  const title = '手动完成专注时间';
  const message = `手动完成番茄钟！实际专注了${actualMinutes}分钟${note ? '，备注: ' + note.substring(0, 10) + (note.length > 10 ? '...' : '') : ''}`;
  
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/48.png',
    title: title,
    message: message
  });
  
  // 重置状态（保留用户设置）
  const userSettings = currentState.settings;
  currentState.phase = 'idle';
  currentState.targetTime = 0;
  currentState.note = '';
  currentState.paused = false;
  currentState.remainingOnPause = 0;
  currentState.startTime = 0;
  currentState.settings = userSettings;
  
  // 清除闹钟
  chrome.alarms.clear('pomodoroTimer');
  
  // 恢复非活动图标（绿色番茄）
  setInactiveIcon();
}

// 更新备注
function updateNote(note) {
  currentState.note = note;
  // 备注修改不影响计时器
}

// 更新设置
async function updateSettings(settings) {
  try {
    // 更新内存中的设置
    currentState.settings = { ...currentState.settings, ...settings };
    
    // 立即持久化到存储
    console.log('正在保存设置:', currentState.settings);
    await chrome.storage.local.set({ settings: currentState.settings });
    
    // 验证保存结果
    const result = await chrome.storage.local.get(['settings']);
    console.log('验证设置保存结果:', result.settings);
    
    return { success: true };
  } catch (error) {
    console.error('保存设置时出错:', error);
    return { success: false, error: error.message };
  }
}

// 计时器完成处理
async function handleTimerComplete() {
  console.log('🔔 handleTimerComplete函数被调用！当前状态:', currentState.phase);
  console.log('🔔 当前时间:', new Date().toISOString());
  console.log('🔔 目标时间:', new Date(currentState.targetTime).toISOString());
  
  if (currentState.phase === 'idle') {
    console.log('当前状态为idle，跳过处理');
    return;
  }
  
  const endTime = Date.now();
  const startTime = currentState.startTime;
  const phase = currentState.phase;
  const note = currentState.note;
  
  // 自动完成时，实际专注时间就是设定的时间（因为计时器自然结束）
  const actualMinutes = currentState.settings.focusMinutes;
  
  console.log('自动完成信息:', { phase, note, actualMinutes, startTime, endTime });
  
  // 记录日志（使用与手动完成相同的格式）
  const startDate = new Date(startTime);
  const endDate = new Date(endTime);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  
  const logEntry = {
    startISO: startDate.toISOString(),
    endISO: endDate.toISOString(),
    weekday: weekdays[startDate.getDay()],
    note: note,
    minutes: actualMinutes,
    type: phase
  };
  
  console.log('准备保存日志:', logEntry);
  
  try {
    // 保存到存储
    const result = await chrome.storage.local.get(['logs']);
    const logs = result.logs || [];
    logs.push(logEntry);
    await chrome.storage.local.set({ logs });
    
    console.log('日志已保存，当前日志数量:', logs.length);
    
    // 验证保存结果
    const verifyResult = await chrome.storage.local.get(['logs']);
    console.log('验证保存结果 - 实际日志数量:', verifyResult.logs ? verifyResult.logs.length : 0);
  } catch (error) {
    console.error('保存日志时出错:', error);
  }
  
  // 发送完成通知
  const title = '专注时间结束';
  const message = `恭喜完成一个番茄钟！${note ? '备注: ' + note.substring(0, 10) + (note.length > 10 ? '...' : '') : ''}`;

  // Chrome扩展通知 - 添加详细的调试信息
  console.log('开始创建Chrome通知...');
  console.log('通知参数:', { title, message });
  
  // 检查通知权限
  if (chrome.notifications) {
    console.log('chrome.notifications API 可用');
    
    // 检查权限
    chrome.permissions.contains({
      permissions: ['notifications']
    }, (hasPermission) => {
      console.log('通知权限状态:', hasPermission);
      
      if (!hasPermission) {
        console.error('缺少通知权限！');
        return;
      }
      
      // 创建通知
      try {
        const notificationId = 'pomodoro-notification-' + Date.now();
        console.log('准备创建通知，ID:', notificationId);
        
        chrome.notifications.create(
          notificationId,
          {
            type: 'basic',
            iconUrl: 'icons/48.png',
            title: title,
            message: message,
            requireInteraction: true,
            priority: 2 // 高优先级
          },
          (createdNotificationId) => {
            if (chrome.runtime.lastError) {
              console.error('Chrome扩展通知创建失败:', chrome.runtime.lastError.message);
              console.error('错误详情:', chrome.runtime.lastError);
            } else {
              console.log('Chrome扩展通知已成功创建！');
              console.log('通知ID:', createdNotificationId);
              console.log('通知应该已经显示在系统中');
            }
          }
        );
      } catch (error) {
        console.error('Chrome扩展通知发送异常:', error);
        console.error('错误堆栈:', error.stack);
      }
    });
  } else {
    console.error('chrome.notifications API 不可用！');
  }

  console.log('通知创建流程已启动');
  
  // 发送飞书通知
  await sendFeishuNotification(startTime, endTime, actualMinutes, note, phase);
  
  // 重置状态（保留用户设置）
  const userSettings = currentState.settings;
  currentState.phase = 'idle';
  currentState.targetTime = 0;
  currentState.note = '';
  currentState.paused = false;
  currentState.remainingOnPause = 0;
  currentState.startTime = 0;
  currentState.settings = userSettings;
  
  // 清除闹钟
  chrome.alarms.clear('pomodoroTimer');
  
  // 恢复非活动图标（绿色番茄）
  setInactiveIcon();
}

// 获取当前状态（包含剩余时间）
function getCurrentStateWithRemaining() {
  const state = { ...currentState };
  
  if (state.phase !== 'idle' && !state.paused) {
    const now = Date.now();
    state.remaining = Math.max(0, state.targetTime - now);
  } else if (state.paused) {
    state.remaining = state.remainingOnPause;
  } else {
    state.remaining = 0;
  }
  
  return state;
}

// 获取今日统计
async function getTodayStats() {
  const result = await chrome.storage.local.get(['logs']);
  const logs = result.logs || [];
  
  // 获取本地时间的今天日期字符串（YYYY-MM-DD格式）
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const todayLocal = `${year}-${month}-${day}`;
  
  const todayLogs = logs.filter(log => {
    // 将ISO时间转换为本地日期进行比较
    const logDate = new Date(log.startISO);
    const logYear = logDate.getFullYear();
    const logMonth = String(logDate.getMonth() + 1).padStart(2, '0');
    const logDay = String(logDate.getDate()).padStart(2, '0');
    const logLocal = `${logYear}-${logMonth}-${logDay}`;
    
    return logLocal === todayLocal && log.type === 'focus';
  });
  
  return {
    completedPomodoros: todayLogs.length,
    totalFocusMinutes: todayLogs.reduce((sum, log) => sum + log.minutes, 0)
  };
}

// 下载日志
async function downloadLogs() {
  try {
    const result = await chrome.storage.local.get(['logs']);
    const logs = result.logs || [];
    
    if (logs.length === 0) {
      return { success: false, message: '暂无日志记录' };
    }
    
    // 生成日志内容
    let logContent = '番茄时钟日志\n';
    logContent += '='.repeat(50) + '\n';
    logContent += '开始时间\t\t结束时间\t\t类型\t时长(分钟)\t备注\n';
    logContent += '-'.repeat(80) + '\n';
    
    logs.forEach(log => {
      const startTime = new Date(log.startISO).toLocaleString('zh-CN');
      const endTime = new Date(log.endISO).toLocaleString('zh-CN');
      const type = log.type === 'focus' ? '专注' : '休息';
      logContent += `${startTime}\t${endTime}\t${type}\t${log.minutes}\t\t${log.note || '无'}\n`;
    });
    
    // 生成文件名
    const today = new Date();
    const dateStr = today.getFullYear() + 
                   String(today.getMonth() + 1).padStart(2, '0') + 
                   String(today.getDate()).padStart(2, '0');
    const filename = `pomodoro-${dateStr}.log`;
    
    // 使用data URL创建下载（兼容service worker环境）
    const encodedContent = encodeURIComponent(logContent);
    const dataUrl = `data:text/plain;charset=utf-8,${encodedContent}`;
    
    await chrome.downloads.download({
      url: dataUrl,
      filename: filename,
      saveAs: true
    });
    
    return { success: true, filename };
  } catch (error) {
    return { success: false, message: '下载失败: ' + error.message };
  }
}

// 获取日志数据
async function getLogs() {
  try {
    const result = await chrome.storage.local.get(['logs']);
    const logs = result.logs || [];
    
    return {
      success: true,
      logs: logs
    };
  } catch (error) {
    console.error('获取日志失败:', error);
    return {
      success: false,
      error: error.message,
      logs: []
    };
  }
}

// 更新日志备注
async function updateLogNote(logId, note) {
  try {
    const result = await chrome.storage.local.get(['logs']);
    const logs = result.logs || [];
    const logIndex = logs.findIndex(log => (log.startISO || log.startTime) === logId);
    
    if (logIndex === -1) {
      throw new Error('未找到指定的日志记录');
    }
    
    // 更新备注
    logs[logIndex].note = note;
    
    // 保存到存储
    await chrome.storage.local.set({ logs });
    
    console.log('日志备注已更新:', { logId, note });
    return logs[logIndex];
  } catch (error) {
    console.error('更新日志备注失败:', error);
    throw error;
  }
}