# NanoStat 分析模块 - 快速测试清单

## 修复内容验证 ✅

### 1. 导航栏修复
- [x] setup.html - 添加了 Analysis 链接
- [x] panel.html - 添加了 Analysis 链接
- [x] download.html - 添加了 Analysis 链接
- [x] firmware.html - 添加了 Analysis 链接
- [x] wifi.html - 添加了 Analysis 链接
- [x] files.html - 添加了 Analysis 链接
- [x] reboot.html - 添加了 Analysis 链接

**预期效果**：从所有页面的导航栏都能看到"Analysis"链接

---

### 2. 数据自动保存
- [x] websocketcode.js - 在 plotGlobalArrays() 中添加自动保存逻辑
- [x] dataManager.js - 提供 createExperiment() 和 addData() 方法
- [x] analysis-logic.js - 完全重写为离线分析工具

**预期效果**：
- Sweep 页面扫描完成后自动保存到 localStorage
- 用户会看到绿色提示："Scan data saved to localhost"

---

### 3. HTML 元素修复
- [x] analysis.html - 所有 HTML 元素 ID 已更新和同步

**更新的元素**：
- `experimentsListContainer` - 实验列表
- `selectedExperimentInfo` - 已选实验信息
- `analyzeBtn` - 分析按钮
- `plotContainer` - 图表容器
- `plotIVBtn`, `plotTimeBtn`, `plotSmoothBtn`, `plotFitBtn`, `plotPeaksBtn` - 各类图表按钮
- `echemParamsDisplay` - 电化学参数
- `peaksDisplay` - 峰值检测结果
- `fitDisplay` - 拟合结果
- `exportCSVBtn`, `exportJSONBtn`, `exportHTMLBtn` - 导出按钮
- `clearStorageBtn` - 清空数据按钮
- `storageStats` - 存储统计
- `statusMessage` - 状态消息

---

## 功能测试流程

### 测试 1：导航栏可见性
**操作步骤**：
1. 打开 NanoStat 的任何页面（setup.html、panel.html 等）
2. 观察导航栏

**预期结果**：
✓ 所有页面的导航栏中都能看到"Analysis"链接
✓ 点击 Analysis 链接能成功加载分析页面

---

### 测试 2：数据自动保存
**操作步骤**：
1. 打开 Sweep 页面（index.html）
2. 选择任意扫描模式
3. 执行扫描
4. 等待扫描完成，观察图表和界面

**预期结果**：
✓ 扫描完成后显示 I-V 曲线和 I vs Time 图表
✓ 右上角出现绿色提示框："Success! Scan data saved to history"
✓ 提示框在 5 秒后自动消失

---

### 测试 3：分析页面加载
**操作步骤**：
1. 点击导航栏的"Analysis"链接
2. 等待页面加载完成

**预期结果**：
✓ Analysis 页面加载成功
✓ 看到 4 个标签页：📈 可视化、🔬 分析、📚 历史记录、💾 导出
✓ "📚 历史记录"标签显示刚才保存的实验（或"加载中..."）

---

### 测试 4：实验选择
**操作步骤**：
1. 在"📚 历史记录"标签中查看保存的实验列表
2. 点击某个实验的"选择"按钮

**预期结果**：
✓ "📈 可视化"标签中显示实验信息：
  ```
  已选择实验：CV
  时间戳
  数据点：XXX
  ```
✓ 能看到 5 个图表按钮

---

### 测试 5：图表可视化
**操作步骤**：
1. 选择一个实验（见测试 4）
2. 在"📈 可视化"标签中点击各个按钮：
   - 📈 I-V 曲线
   - 📊 电流随时间变化
   - 🔄 数据平滑对比
   - 📐 多项式拟合
   - 🔍 峰值检测

**预期结果**：
✓ 每个按钮点击后都显示相应的 Plotly 图表
✓ 图表可以交互（缩放、平移、悬停显示数据）

---

### 测试 6：数据分析
**操作步骤**：
1. 选择一个实验（见测试 4）
2. 切换到"🔬 分析"标签
3. 点击绿色的"🔬 分析数据"按钮

**预期结果**：
✓ 按钮旁显示"🔄 正在分析数据..."
✓ 分析完成后显示：
  - 基本参数卡片（最大电流、最小电流等）
  - 统计信息卡片（平均值、标准差等）
  - 检测到的峰值（如果有）
  - 拟合结果（多项式系数等）

---

### 测试 7：数据导出
**操作步骤**：
1. 选择一个实验并执行分析（见测试 6）
2. 切换到"💾 导出"标签
3. 分别点击以下按钮：
   - 📄 导出为 CSV
   - 📋 导出为 JSON
   - 📑 生成 HTML 报告

**预期结果**：
✓ 每个按钮点击后浏览器下载相应格式的文件
✓ CSV 文件可用 Excel 打开
✓ JSON 文件包含所有实验数据
✓ HTML 报告包含漂亮的格式和分析结果

---

### 测试 8：数据管理
**操作步骤**：
1. 在"💾 导出"标签中
2. 点击"🗑️ 删除当前实验"或"🧹 清空所有数据"

**预期结果**：
✓ 弹出确认对话框
✓ 确认后数据被删除
✓ "📚 历史记录"标签中的实验列表更新

---

## 故障排除

### 问题 1：Analysis 链接不显示
**症状**：导航栏中看不到"Analysis"链接

**解决方案**：
1. 检查浏览器缓存：Ctrl+Shift+Del，清空缓存
2. 刷新页面：Ctrl+F5
3. 检查网络控制台是否有 JavaScript 错误

### 问题 2：扫描完成后没有"Scan data saved"提示
**症状**：扫描完成但没看到成功提示

**解决方案**：
1. 打开浏览器控制台（F12 → Console）
2. 查看是否有错误信息，特别是关于 dataManager 的
3. 确认 dataManager.js 已被正确加载

### 问题 3：Analysis 页面加载缓慢或出现错误
**症状**：Analysis 页面加载很慢或显示错误信息

**解决方案**：
1. 清空 localStorage：
   ```javascript
   // 在浏览器控制台运行
   localStorage.clear();
   ```
2. 刷新页面
3. 检查控制台的完整错误信息

### 问题 4：无法选择实验或显示"无保存的实验"
**症状**：即使执行了扫描，"历史记录"标签仍显示无实验

**解决方案**：
1. 确保 Sweep 页面扫描已完成（看到图表）
2. 确保看到了绿色"Scan data saved"提示
3. 打开浏览器开发工具 F12 → Application → LocalStorage
4. 查看是否存在 `experiment_*` 键
5. 如果没有，可能是 dataManager.js 未加载，检查网络标签

---

## 浏览器开发工具调试

### 查看保存的数据
```javascript
// 在浏览器控制台（F12）运行以下命令
Object.keys(localStorage).filter(k => k.startsWith('experiment_')).length
// 返回保存的实验数量

// 查看具体的实验数据
JSON.parse(localStorage.getItem('experiment_XXXX'))
```

### 查看 dataManager 状态
```javascript
// 检查是否正确加载
console.log(typeof window.dataManager)
// 应该返回 'object'

// 获取所有实验
window.dataManager?.getAllExperiments()
```

### 查看 analysis-logic 函数
```javascript
// 检查关键函数是否存在
console.log(typeof loadExperimentsList)  // 应该是 'function'
console.log(typeof analyzeSelectedExperiment)  // 应该是 'function'
```

---

## 性能指标

**预期的加载时间**：
- Sweep 页面：< 2 秒
- Analysis 页面：< 1 秒
- 图表渲染：< 1 秒/chart
- 分析计算：< 2 秒（取决于数据点数）

**存储限制**：
- 单个实验：约 50-100 KB（1000 个数据点）
- 总存储：约 5-10 MB（浏览器 localStorage 限制）
- 可保存实验数：100-200 个（取决于数据大小）

---

## 成功指标 ✓

完整修复后应该满足以下所有条件：

- [x] Analysis 导航链接在所有页面都可见
- [x] Sweep 页面自动保存扫描数据
- [x] Analysis 页面能正确加载和显示实验列表
- [x] 可以选择实验并查看其数据
- [x] 所有 5 种图表都能正确渲染
- [x] 分析功能能计算并显示结果
- [x] 导出功能能正确生成 CSV/JSON/HTML
- [x] 数据管理（删除）功能正常工作
- [x] 用户界面清晰，操作流程直观
- [x] 浏览器控制台无致命错误

---

## 下一步建议

1. **数据验证**：对各种扫描模式（CV、DPV、SWV 等）进行测试
2. **大数据测试**：用 >5000 个数据点的实验测试性能
3. **跨浏览器测试**：在 Chrome、Firefox、Safari、Edge 上测试
4. **移动设备测试**：在手机和平板上测试响应式设计
5. **长期运行测试**：连续执行多个扫描并检查内存使用情况

---

**测试日期**：________________  
**测试人员**：________________  
**结果**：[ ] 全部通过  [ ] 有问题（请详述）
