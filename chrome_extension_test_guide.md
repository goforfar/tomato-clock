# Chrome扩展测试指南

## 重要说明

这是一个Chrome扩展，**不能**在普通网页环境中正常工作。必须作为Chrome扩展安装后才能使用所有功能，包括：
- chrome.storage.local 存储功能
- chrome.alarms 闹钟功能
- chrome.notifications 通知功能
- background.js 后台脚本

## 安装步骤

1. **打开Chrome扩展管理页面**
   - 在Chrome浏览器中输入：`chrome://extensions/`
   - 或者：菜单 → 更多工具 → 扩展程序

2. **启用开发者模式**
   - 在扩展管理页面右上角，打开"开发者模式"开关

3. **加载扩展**
   - 点击"加载已解压的扩展程序"
   - 选择项目文件夹：`/Users/lizhi/dev/code/interest/trae/tomato-clock`
   - 确认加载

4. **验证安装**
   - 扩展列表中应该出现"番茄钟计时器"
   - 浏览器工具栏应该出现番茄钟图标

## 测试步骤

### 1. 基本功能测试
- 点击浏览器工具栏中的番茄钟图标
- 弹出窗口应该显示计时器界面
- 测试开始、暂停、停止功能

### 2. 自动完成测试
- 设置较短的时间（如1分钟）进行测试
- 启动专注模式
- 等待自动完成
- 检查是否收到通知
- 查看统计数据是否更新
- 下载日志文件验证记录

### 3. 调试日志查看
- 右键点击扩展图标 → "检查弹出内容"
- 打开开发者工具的Console标签
- 查看是否有调试日志输出

### 4. 后台脚本调试
- 在扩展管理页面找到"番茄钟计时器"
- 点击"service worker"链接
- 在打开的开发者工具中查看Console
- 这里可以看到background.js的调试日志

## 常见问题

### Q: 为什么在网页中测试没有统计数据和日志？
A: Chrome扩展的API（如chrome.storage、chrome.alarms）只能在扩展环境中工作，在普通网页中这些API不存在。

### Q: 如何查看扩展的存储数据？
A: 在扩展的service worker开发者工具中，可以在Console中输入：
```javascript
chrome.storage.local.get(null, (data) => console.log(data));
```

### Q: 自动完成没有触发怎么办？
A: 检查chrome.alarms是否正常工作，在service worker控制台中输入：
```javascript
chrome.alarms.getAll((alarms) => console.log(alarms));
```

## 重新加载扩展

如果修改了代码，需要重新加载扩展：
1. 在扩展管理页面找到"番茄钟计时器"
2. 点击刷新按钮（🔄）
3. 或者先移除扩展，再重新加载

## 注意事项

- 扩展必须在HTTPS或本地文件环境中运行
- 某些功能需要用户授权（如通知权限）
- 后台脚本在扩展安装后会自动运行
- 修改代码后必须重新加载扩展才能生效