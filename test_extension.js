// Chrome扩展测试脚本
// 在扩展的service worker控制台中运行此脚本来测试功能

// 测试1: 检查当前存储的日志
async function checkLogs() {
  const result = await chrome.storage.local.get(['logs']);
  console.log('当前日志数量:', result.logs ? result.logs.length : 0);
  console.log('最近5条日志:', result.logs ? result.logs.slice(-5) : []);
  return result.logs || [];
}

// 测试2: 检查当前闹钟状态
async function checkAlarms() {
  const alarms = await chrome.alarms.getAll();
  console.log('当前闹钟:', alarms);
  return alarms;
}

// 测试3: 模拟自动完成（仅用于测试）
async function simulateAutoComplete() {
  console.log('开始模拟自动完成测试...');
  
  // 设置一个测试状态
  const testStartTime = Date.now() - 60000; // 1分钟前开始
  
  // 模拟当前状态
  const mockState = {
    phase: 'focus',
    startTime: testStartTime,
    note: '测试备注',
    targetTime: Date.now() + 1000
  };
  
  console.log('模拟状态:', mockState);
  
  // 模拟handleTimerComplete逻辑
  const endTime = Date.now();
  const actualMinutes = Math.round((endTime - testStartTime) / (1000 * 60));
  
  const logEntry = {
    startISO: new Date(testStartTime).toISOString(),
    endISO: new Date(endTime).toISOString(),
    note: mockState.note,
    minutes: actualMinutes,
    type: mockState.phase
  };
  
  console.log('准备保存的日志条目:', logEntry);
  
  // 保存到存储
  const result = await chrome.storage.local.get(['logs']);
  const logs = result.logs || [];
  logs.push(logEntry);
  await chrome.storage.local.set({ logs });
  
  console.log('日志已保存，新的日志数量:', logs.length);
  
  // 验证保存结果
  const newResult = await chrome.storage.local.get(['logs']);
  console.log('验证保存结果 - 日志数量:', newResult.logs.length);
  console.log('最新日志条目:', newResult.logs[newResult.logs.length - 1]);
}

// 测试4: 检查统计数据计算
async function checkTodayStats() {
  const result = await chrome.storage.local.get(['logs']);
  const logs = result.logs || [];
  
  // 获取本地时间的今天日期字符串（YYYY-MM-DD格式）
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const todayLocal = `${year}-${month}-${day}`;
  
  console.log('今天日期:', todayLocal);
  
  const todayLogs = logs.filter(log => {
    // 将ISO时间转换为本地日期进行比较
    const logDate = new Date(log.startISO);
    const logYear = logDate.getFullYear();
    const logMonth = String(logDate.getMonth() + 1).padStart(2, '0');
    const logDay = String(logDate.getDate()).padStart(2, '0');
    const logLocal = `${logYear}-${logMonth}-${logDay}`;
    
    return logLocal === todayLocal && log.type === 'focus';
  });
  
  const stats = {
    completedPomodoros: todayLogs.length,
    totalFocusMinutes: todayLogs.reduce((sum, log) => sum + log.minutes, 0)
  };
  
  console.log('今天的focus日志:', todayLogs);
  console.log('今天的统计数据:', stats);
  
  return stats;
}

// 测试5: 清除所有日志（谨慎使用）
async function clearAllLogs() {
  await chrome.storage.local.set({ logs: [] });
  console.log('所有日志已清除');
}

// 运行所有测试
async function runAllTests() {
  console.log('=== Chrome扩展功能测试 ===');
  
  console.log('\n1. 检查当前日志:');
  await checkLogs();
  
  console.log('\n2. 检查闹钟状态:');
  await checkAlarms();
  
  console.log('\n3. 检查今天统计数据:');
  await checkTodayStats();
  
  console.log('\n4. 模拟自动完成测试:');
  await simulateAutoComplete();
  
  console.log('\n5. 重新检查统计数据:');
  await checkTodayStats();
  
  console.log('\n=== 测试完成 ===');
}

// 导出测试函数
if (typeof window !== 'undefined') {
  window.testExtension = {
    checkLogs,
    checkAlarms,
    simulateAutoComplete,
    checkTodayStats,
    clearAllLogs,
    runAllTests
  };
}

console.log('测试脚本已加载。使用以下命令进行测试:');
console.log('- checkLogs(): 检查当前日志');
console.log('- checkAlarms(): 检查闹钟状态');
console.log('- simulateAutoComplete(): 模拟自动完成');
console.log('- checkTodayStats(): 检查统计数据');
console.log('- runAllTests(): 运行所有测试');
console.log('- clearAllLogs(): 清除所有日志（谨慎使用）');