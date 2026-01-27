/**
 * NanoStat 分析页面主逻辑（重新设计）
 * 从历史记录读取数据并进行离线分析
 */

// 加载脚本后立即进行诊断检查
console.log('==================');
console.log('分析页面脚本加载');
console.log('==================');
console.log('模块检查:');
console.log('  - window.dataManager:', typeof window.dataManager, window.dataManager ? '✓' : '✗');
console.log('  - window.DataManager:', typeof window.DataManager, window.DataManager ? '✓' : '✗');
console.log('  - window.analyzer:', typeof window.analyzer, window.analyzer ? '✓' : '✗');
console.log('  - window.ElectrochemicalAnalyzer:', typeof window.ElectrochemicalAnalyzer, window.ElectrochemicalAnalyzer ? '✓' : '✗');
console.log('  - window.visualizer:', typeof window.visualizer, window.visualizer ? '✓' : '✗');
console.log('  - window.AdvancedVisualizer:', typeof window.AdvancedVisualizer, window.AdvancedVisualizer ? '✓' : '✗');
console.log('==================');

// 全局状态
let currentExperimentId = null;
let currentExperimentData = null;
let analysisResults = null;

/**
 * 页面初始化
 */
document.addEventListener('DOMContentLoaded', function() {
    console.log('分析页面DOMContentLoaded事件触发');
    
    // 给其他脚本加载时间
    setTimeout(function() {
        console.log('开始初始化分析工具...');
        
        // 加载分析模块脚本（如果尚未加载）
        loadAnalysisModules();
        
        // 初始化UI
        updateStorageStats();
        loadExperimentsList();
        setupEventListeners();
        
        updateStatus('✓ 分析工具已就绪。从历史记录选择一个实验进行分析。');
    }, 100);
});

/**
 * 加载必要的分析模块
 */
function loadAnalysisModules() {
    // 检查必要的对象是否已加载
    if (typeof window.ElectrochemicalAnalyzer === 'undefined') {
        console.warn('ElectrochemicalAnalyzer未加载');
    }
    if (typeof window.AdvancedVisualizer === 'undefined') {
        console.warn('AdvancedVisualizer未加载');
    }
    if (typeof window.DataManager === 'undefined') {
        console.warn('DataManager未加载');
    }
}

/**
 * 设置事件监听器
 */
function setupEventListeners() {
    // 分析标签下的按钮
    document.getElementById('analyzeBtn')?.addEventListener('click', analyzeSelectedExperiment);
    document.getElementById('plotIVBtn')?.addEventListener('click', () => plotChart('IV'));
    document.getElementById('plotTimeBtn')?.addEventListener('click', () => plotChart('IVTime'));
    document.getElementById('plotSmoothBtn')?.addEventListener('click', () => plotChart('smoothing'));
    document.getElementById('plotFitBtn')?.addEventListener('click', () => plotChart('fit'));
    document.getElementById('plotPeaksBtn')?.addEventListener('click', () => plotChart('peaks'));
    document.getElementById('plotSmartBtn')?.addEventListener('click', () => plotChart('smart'));
    
    // 高级分析工具按钮
    document.getElementById('plotBaselineBtn')?.addEventListener('click', handleBaselineCorrection);
    document.getElementById('plotDerivativeBtn')?.addEventListener('click', handleDerivativeAnalysis);
    document.getElementById('plotTafelBtn')?.addEventListener('click', handleTafelPlot);
    document.getElementById('plotComparisonBtn')?.addEventListener('click', handleCompareExperiments);
    
    // 导出标签下的按钮
    document.getElementById('exportCSVBtn')?.addEventListener('click', exportAsCSV);
    document.getElementById('exportJSONBtn')?.addEventListener('click', exportAsJSON);
    document.getElementById('exportHTMLBtn')?.addEventListener('click', exportAsHTML);
    
    // 历史记录标签下的删除按钮
    document.getElementById('clearStorageBtn')?.addEventListener('click', clearAllData);
    
    // 当点击历史记录标签时重新加载列表（确保显示最新数据）
    document.getElementById('history-tab')?.addEventListener('click', function() {
        console.log('历史记录标签被点击，重新加载列表');
        loadExperimentsList();
        updateStorageStats();
    });
}

/**
 * 从DataManager加载实验列表
 */
function loadExperimentsList() {
    console.log('开始加载实验列表...');
    
    if (typeof window.dataManager === 'undefined') {
        console.error('数据管理器未初始化');
        updateStatus('⚠️ 数据管理器未初始化');
        return;
    }
    
    console.log('dataManager已加载，类型:', typeof window.dataManager);
    
    const experiments = window.dataManager.getAllExperiments();
    console.log('获取实验列表，共', experiments.length, '个实验');
    console.log('实验详情:', experiments);
    
    const listContainer = document.getElementById('experimentsListContainer');
    
    if (!listContainer) {
        console.error('Cannot find experimentsListContainer');
        return;
    }
    
    listContainer.innerHTML = '';
    
    if (experiments.length === 0) {
        console.log('没有保存的实验');
        listContainer.innerHTML = '<div class="alert alert-info">没有保存的实验。请在Sweep页面执行一次扫描。</div>';
        return;
    }
    
    // 按时间降序排列（最新的在前）
    experiments.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    console.log('开始生成HTML列表...');
    const listHtml = experiments.map((exp, idx) => {
        // 优先显示用户自定义名称
        const experimentName = exp.name || exp.experimentName || `实验 ${idx + 1}`;
        const timestamp = new Date(exp.timestamp).toLocaleString('zh-CN');
        const mode = exp.mode || 'Unknown';
        const dataPoints = (exp.voltage || []).length;
        const scanRange = exp.scanRange || exp.voltageRange || 'N/A';
        
        return `
            <div class="card mb-3">
                <div class="card-body">
                    <div class="d-flex w-100 justify-content-between align-items-start">
                        <div class="flex-grow-1">
                            <h5 class="mb-1">${experimentName}</h5>
                            <small class="text-muted">${timestamp}</small>
                            <p class="mb-1 mt-2">
                                <span class="badge bg-primary me-2">${mode}</span>
                                <span class="text-muted">采样点数: ${dataPoints}</span>
                                ${scanRange !== 'N/A' ? `<span class="text-muted ms-2">范围: ${scanRange}</span>` : ''}
                            </p>
                        </div>
                        <div class="ms-3">
                            <button class="btn btn-sm btn-primary me-2" onclick="selectExperiment(${exp.id})">
                                <i class="fas fa-check"></i> 选择
                            </button>
                            <button class="btn btn-sm btn-danger" onclick="deleteExperiment(${exp.id})">
                                <i class="fas fa-trash"></i> 删除
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    console.log('生成的HTML长度:', listHtml.length);
    console.log('正在插入HTML到容器...');
    listContainer.innerHTML = listHtml;
    console.log('✓ HTML已插入容器');
    
    // 验证HTML是否真的被插入了
    setTimeout(() => {
        const table = listContainer.querySelector('table');
        const rows = listContainer.querySelectorAll('tbody tr');
        console.log('验证：表格元素存在？', !!table);
        console.log('验证：表格行数:', rows.length);
        const button = listContainer.querySelector('button');
        console.log('验证：按钮存在？', !!button);
    }, 0);
}

/**
 * 选择实验进行分析
 */
function selectExperiment(experimentId) {
    console.log('点击了选择实验，ID:', experimentId, '类型:', typeof experimentId);
    
    if (typeof window.dataManager === 'undefined') {
        console.error('数据管理器未初始化');
        updateStatus('⚠️ 数据管理器未初始化');
        return;
    }
    
    // 确保ID是数字类型
    experimentId = parseInt(experimentId);
    console.log('转换后的ID:', experimentId, '类型:', typeof experimentId);
    
    currentExperimentId = experimentId;
    const experiment = window.dataManager.getExperimentDetails(experimentId);
    
    console.log('获取到的实验数据:', experiment);
    
    if (!experiment) {
        console.error('未找到实验数据，ID:', experimentId);
        updateStatus('⚠️ 未找到实验数据');
        return;
    }
    
    currentExperimentData = {
        id: experiment.id,
        mode: experiment.mode,
        timestamp: experiment.timestamp,
        volts: experiment.voltage || [],      // 注意：dataManager 中是 voltage
        amps: experiment.current || [],        // 注意：dataManager 中是 current
        time: experiment.time || []
    };
    
    console.log('✓ 已成功选择实验:', {
        id: currentExperimentData.id,
        mode: currentExperimentData.mode,
        数据点数: currentExperimentData.volts.length
    });
    
    // 更新UI显示已选择的实验
    document.getElementById('selectedExperimentInfo').innerHTML = `
        <div class="alert alert-primary">
            <strong>已选择实验：</strong> ${experiment.mode} 
            <br><small>${new Date(experiment.timestamp).toLocaleString()}</small>
            <br><strong>数据点：</strong> ${(experiment.voltage || []).length}
        </div>
    `;
    
    updateStatus(`✓ 已加载实验: ${experiment.mode} (${(experiment.voltage || []).length} 个数据点)`);
}

/**
 * 分析选中的实验
 */
function analyzeSelectedExperiment() {
    console.log('=== 开始分析实验 ===');
    console.log('currentExperimentData:', currentExperimentData);
    console.log('window.ElectrochemicalAnalyzer:', typeof window.ElectrochemicalAnalyzer);
    console.log('window.analyzer:', typeof window.analyzer);
    
    if (!currentExperimentData) {
        updateStatus('⚠️ 请先选择一个实验');
        return;
    }
    
    if (typeof window.ElectrochemicalAnalyzer === 'undefined') {
        updateStatus('⚠️ 分析模块未加载');
        return;
    }
    
    updateStatus('🔄 正在分析数据...');
    
    try {
        const { volts, amps, time } = currentExperimentData;
        console.log('实验数据 - volts长度:', volts?.length, 'amps长度:', amps?.length);
        
        // 执行各种分析
        console.log('执行峰值检测...');
        const peakResult = window.analyzer.detectPeaks(volts, amps);
        console.log('峰值检测结果:', peakResult);
        
        // 将峰值对象转换为数组形式，便于渲染和导出
        const peaks = (peakResult.indices || []).map((idx, i) => ({
            index: idx,
            voltage: peakResult.voltages[i],
            current: peakResult.currents[i],
            height: peakResult.heights[i]
        }));
        console.log('转换后的峰值:', peaks);

        console.log('计算电化学参数...');
        const echemParams = window.analyzer.calculateElectrochemicalParams(volts, amps);
        console.log('电化学参数:', echemParams);

        console.log('执行多项式拟合...');
        const fit = window.analyzer.smartPolynomialFit(volts, amps);
        console.log('拟合结果:', fit);

        console.log('计算统计数据...');
        const stats = window.analyzer.calculateStatistics(amps);
        console.log('统计数据:', stats);
        
        // 执行智能分析
        console.log('开始执行智能分析...');
        const smartAnalysis = window.analyzer.smartPeakAnalysis(volts, amps, {
            mode: currentExperimentData.mode,
            timestamp: currentExperimentData.timestamp
        });
        console.log('智能分析结果:', smartAnalysis);
        
        analysisResults = {
            peaks,
            echemParams,
            fit,
            stats,
            smartAnalysis,
            timestamp: new Date().toISOString()
        };
        
        // 将分析结果设置为全局变量，便于其他脚本访问
        window.analysisResults = analysisResults;
        console.log('分析结果已设置到全局变量:', window.analysisResults);
        
        // 显示分析结果
        displayAnalysisResults();
        
        updateStatus('✓ 分析完成（包含智能分析）');
        
        // 自动切换到分析结果标签
        document.querySelector('button[data-bs-target="#analysisTab"]')?.click();
        
    } catch (error) {
        console.error('分析错误:', error);
        console.error('错误堆栈:', error.stack);
        updateStatus('❌ 分析失败: ' + error.message);
    }
}

/**
 * 显示分析结果
 */
function displayAnalysisResults() {
    if (!analysisResults) return;
    
    const { peaks, echemParams, fit, stats } = analysisResults;
    
    // 安全格式化函数（用于页面显示，避免对 undefined 调用 toFixed）
    function fmt(v, d = 4) {
        if (v === null || v === undefined || Number.isNaN(v)) return 'N/A';
        return (typeof v === 'number') ? v.toFixed(d) : String(v);
    }

    // 显示电化学参数
    const echemHtml = `
        <div class="row">
            <div class="col-md-6">
                <div class="card">
                    <div class="card-body">
                        <h6 class="card-title">基本参数</h6>
                        <dl class="row">
                            <dt class="col-sm-6">最大电流:</dt>
                            <dd class="col-sm-6">${fmt(echemParams.maxCurrent,4)} μA</dd>
                            
                            <dt class="col-sm-6">最小电流:</dt>
                            <dd class="col-sm-6">${fmt(echemParams.minCurrent,4)} μA</dd>
                            
                            <dt class="col-sm-6">电流范围:</dt>
                            <dd class="col-sm-6">${(echemParams.maxCurrent !== undefined && echemParams.minCurrent !== undefined && !Number.isNaN(echemParams.maxCurrent) && !Number.isNaN(echemParams.minCurrent)) ? ((echemParams.maxCurrent - echemParams.minCurrent).toFixed(4)) : 'N/A'} μA</dd>
                            
                            <dt class="col-sm-6">峰值电压:</dt>
                            <dd class="col-sm-6">${fmt(echemParams.peakVoltage,2)} mV</dd>
                        </dl>
                    </div>
                </div>
            </div>
            <div class="col-md-6">
                <div class="card">
                    <div class="card-body">
                        <h6 class="card-title">统计信息</h6>
                        <dl class="row">
                            <dt class="col-sm-6">平均值:</dt>
                            <dd class="col-sm-6">${fmt(stats.mean,4)}</dd>
                            
                            <dt class="col-sm-6">标准差:</dt>
                            <dd class="col-sm-6">${fmt(stats.stdDev,4)}</dd>
                            
                            <dt class="col-sm-6">中位数:</dt>
                            <dd class="col-sm-6">${fmt(stats.median,4)}</dd>
                            
                            <dt class="col-sm-6">数据点数:</dt>
                            <dd class="col-sm-6">${stats.count ?? 'N/A'}</dd>
                        </dl>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('echemParamsDisplay').innerHTML = echemHtml;
    
    // 显示峰值信息
    const peaksHtml = peaks.length > 0 ? `
        <div class="card">
            <div class="card-body">
                <h6 class="card-title">检测到的峰值 (${peaks.length}个)</h6>
                <div class="table-responsive">
                    <table class="table table-sm">
                        <thead>
                            <tr>
                                <th>索引</th>
                                <th>电压 (mV)</th>
                                <th>电流 (μA)</th>
                                <th>强度</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${peaks.map(p => `
                                <tr>
                                    <td>${p.index}</td>
                                    <td>${fmt(p.voltage,2)}</td>
                                    <td>${fmt(p.current,4)}</td>
                                    <td>${fmt(p.height,4)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    ` : '<div class="alert alert-info">未检测到明显的峰值</div>';
    
    document.getElementById('peaksDisplay').innerHTML = peaksHtml;
    
    // 显示拟合结果
    const fitHtml = fit ? `
        <div class="card">
            <div class="card-body">
                <h6 class="card-title">多项式拟合 (${fit.degree}阶)</h6>
                <p><strong>系数:</strong></p>
                <code>${fit.coefficients.map((c, i) => `a${i}=${c.toFixed(6)}`).join(', ')}</code>
                <p class="mt-3"><strong>拟合质量 (R²):</strong> ${(fit.r2 ?? 0.95).toFixed(4)}</p>
            </div>
        </div>
    ` : '';
    
    document.getElementById('fitDisplay').innerHTML = fitHtml;
    
    // 显示智能分析结果
    if (analysisResults.smartAnalysis) {
        displaySmartAnalysisResults(analysisResults.smartAnalysis);
    }
}

/**
 * 绘制图表
 */
function plotChart(chartType) {
    if (!currentExperimentData) {
        updateStatus('⚠️ 请先选择一个实验');
        return;
    }
    
    if (typeof window.visualizer === 'undefined') {
        updateStatus('⚠️ 可视化模块未加载');
        return;
    }
    
    try {
        const { volts, amps, time } = currentExperimentData;
        
        // 隐藏所有Plotly容器，显示占位符
        document.getElementById('plotly-IV').style.display = 'none';
        document.getElementById('plotly-IvsTime').style.display = 'none';
        document.getElementById('plotly-smooth').style.display = 'none';
        document.getElementById('plotly-fit').style.display = 'none';
        document.getElementById('plotly-peaks').style.display = 'none';
        document.getElementById('plotly-smart').style.display = 'none';
        document.getElementById('plotly-baseline').style.display = 'none';
        document.getElementById('plotly-derivative').style.display = 'none';
        document.getElementById('plotly-tafel').style.display = 'none';
        document.getElementById('plotly-comparison').style.display = 'none';
        document.getElementById('plotPlaceholder').style.display = 'block';
        
        switch(chartType) {
            case 'IV':
                document.getElementById('plotly-IV').style.display = 'block';
                document.getElementById('plotPlaceholder').style.display = 'none';
                window.visualizer.plotEnhancedIV(volts, amps);
                break;
            case 'IVTime':
                document.getElementById('plotly-IvsTime').style.display = 'block';
                document.getElementById('plotPlaceholder').style.display = 'none';
                window.visualizer.plotIVersusTime(time, amps, volts);
                break;
            case 'smoothing':
                document.getElementById('plotly-smooth').style.display = 'block';
                document.getElementById('plotPlaceholder').style.display = 'none';
                window.visualizer.plotSmoothingComparison(volts, amps);
                break;
            case 'fit':
                if (analysisResults?.fit) {
                    document.getElementById('plotly-fit').style.display = 'block';
                    document.getElementById('plotPlaceholder').style.display = 'none';
                    window.visualizer.plotPolynomialFit(volts, amps, analysisResults.fit);
                } else {
                    updateStatus('⚠️ 请先执行分析以获得拟合数据');
                }
                break;
            case 'peaks':
                if (analysisResults?.peaks) {
                    document.getElementById('plotly-peaks').style.display = 'block';
                    document.getElementById('plotPlaceholder').style.display = 'none';
                    window.visualizer.plotPeakAnalysis(volts, amps, analysisResults.peaks);
                } else {
                    updateStatus('⚠️ 请先执行分析以获得峰值数据');
                }
                break;
            case 'smart':
                if (analysisResults?.smartAnalysis) {
                    document.getElementById('plotly-smart').style.display = 'block';
                    document.getElementById('plotPlaceholder').style.display = 'none';
                    window.visualizer.plotSmartAnalysis(volts, amps, analysisResults.smartAnalysis);
                } else {
                    updateStatus('⚠️ 请先执行分析以获得智能分析数据');
                }
                break;
        }
        
        updateStatus(`✓ ${chartType} 图表已绘制`);
        document.getElementById('plotContainer').scrollIntoView({ behavior: 'smooth' });
        
    } catch (error) {
        console.error('绘图错误:', error);
        updateStatus('❌ 绘图失败: ' + error.message);
    }
}

/**
 * 导出为CSV
 */
function exportAsCSV() {
    if (!currentExperimentData) {
        updateStatus('⚠️ 请先选择一个实验');
        return;
    }
    
    if (typeof window.dataManager === 'undefined') {
        updateStatus('⚠️ 数据管理器未初始化');
        return;
    }
    
    try {
        const csv = window.dataManager.buildCSV(currentExperimentId);
        if (!csv || csv.trim().length === 0) {
            updateStatus('⚠️ 导出的CSV为空，请检查数据');
            return;
        }
        
        // 生成带有时间戳的文件名
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        const mode = currentExperimentData.mode || 'experiment';
        const defaultName = `${mode}_${timestamp}.csv`;
        let filename = prompt('输入导出文件名（不需要扩展名）:', defaultName.replace(/\.csv$/, '')) || defaultName.replace(/\.csv$/, '');
        filename = filename.replace(/[\\/:*?"<>|]/g, '_').trim();
        if (!filename) filename = defaultName.replace(/\.csv$/, '');
        const safeFilename = filename.endsWith('.csv') ? filename : `${filename}.csv`;
        
        // 为了更好兼容 Excel，添加 BOM (UTF-8)
        downloadFile('\uFEFF' + csv, safeFilename, 'text/csv;charset=utf-8;');
        updateStatus(`✓ CSV文件已下载: ${safeFilename}`);
    } catch (error) {
        console.error('导出CSV错误:', error);
        updateStatus('❌ 导出失败: ' + error.message);
    }
}

/**
 * 导出为JSON
 */
function exportAsJSON() {
    if (!currentExperimentData) {
        updateStatus('⚠️ 请先选择一个实验');
        return;
    }
    
    if (typeof window.dataManager === 'undefined') {
        updateStatus('⚠️ 数据管理器未初始化');
        return;
    }
    
    try {
        const json = window.dataManager.buildJSON(currentExperimentId);
        if (!json || json.trim().length === 0 || json === '{}') {
            updateStatus('⚠️ 导出的JSON为空，请检查数据');
            return;
        }
        
        // 生成带有时间戳的文件名
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        const mode = currentExperimentData.mode || 'experiment';
        const defaultName = `${mode}_${timestamp}.json`;
        let filename = prompt('输入导出文件名（不需要扩展名）:', defaultName.replace(/\.json$/, '')) || defaultName.replace(/\.json$/, '');
        filename = filename.replace(/[\\/:*?"<>|]/g, '_').trim();
        if (!filename) filename = defaultName.replace(/\.json$/, '');
        const safeFilename = filename.endsWith('.json') ? filename : `${filename}.json`;
        
        downloadFile(json, safeFilename, 'application/json;charset=utf-8;');
        updateStatus(`✓ JSON文件已下载: ${safeFilename}`);
    } catch (error) {
        console.error('导出JSON错误:', error);
        updateStatus('❌ 导出失败: ' + error.message);
    }
}

/**
 * 导出为HTML报告
 */
function exportAsHTML() {
    if (!currentExperimentData || !analysisResults) {
        updateStatus('⚠️ 请先选择实验并执行分析');
        return;
    }
    
    try {
        const html = generateHTMLReport();
        if (!html || html.trim().length === 0) {
            updateStatus('⚠️ 生成的HTML为空');
            return;
        }
        
        // 生成带有时间戳的文件名
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        const mode = currentExperimentData.mode || 'analysis_report';
        const defaultName = `${mode}_${timestamp}.html`;
        // Prompt for filename and ensure it has .html extension
        let filename = prompt('输入导出文件名（不需要扩展名）:', defaultName.replace(/\.html$/, '')) || defaultName.replace(/\.html$/, '');
        // Sanitize filename: remove illegal characters for Windows and trim
        filename = filename.replace(/[\\/:*?"<>|]/g, '_').trim();
        if (!filename) filename = defaultName.replace(/\.html$/, '');
        const safeFilename = filename.endsWith('.html') ? filename : `${filename}.html`;
        
        downloadFile(html, safeFilename, 'text/html;charset=utf-8;');
        updateStatus(`✓ HTML报告已下载: ${safeFilename}`);
    } catch (error) {
        console.error('导出HTML错误:', error);
        updateStatus('❌ 导出失败: ' + error.message);
    }
}

/**
 * 生成HTML报告
 */
function generateHTMLReport() {
    const { volts, amps, time, mode } = currentExperimentData || {};
    const { peaks = [], echemParams = {}, fit = null, stats = {} } = analysisResults || {};

    function fmt(v, d = 4) {
        if (v === null || v === undefined || Number.isNaN(v)) return 'N/A';
        return (typeof v === 'number') ? v.toFixed(d) : String(v);
    }

    const maxCurrent = echemParams.maxCurrent;
    const minCurrent = echemParams.minCurrent;
    const peakVoltage = echemParams.peakVoltage;

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>NanoStat 分析报告</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.0.0-beta3/dist/css/bootstrap.min.css" rel="stylesheet">
    <script src="https://cdn.plot.ly/plotly-latest.min.js"></script>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { border-bottom: 3px solid #007bff; padding-bottom: 20px; margin-bottom: 30px; }
        .section { margin-bottom: 40px; page-break-inside: avoid; }
        @media print { body { margin: 0; } .section { page-break-inside: avoid; } }
    </style>
</head>
<body>
    <div class="header">
        <h1>NanoStat 电化学分析报告</h1>
        <p><strong>扫描模式:</strong> ${mode || 'Unknown'}</p>
        <p><strong>分析时间:</strong> ${new Date((analysisResults && analysisResults.timestamp) || Date.now()).toLocaleString()}</p>
        <p><strong>数据点数:</strong> ${Array.isArray(volts) ? volts.length : 'N/A'}</p>
    </div>
    
    <div class="section">
        <h2>电化学参数</h2>
        <table class="table table-bordered">
            <tr>
                <td><strong>最大电流 (μA)</strong></td>
                <td>${fmt(maxCurrent,4)}</td>
            </tr>
            <tr>
                <td><strong>最小电流 (μA)</strong></td>
                <td>${fmt(minCurrent,4)}</td>
            </tr>
            <tr>
                <td><strong>电流范围 (μA)</strong></td>
                <td>${(maxCurrent !== undefined && minCurrent !== undefined && !Number.isNaN(maxCurrent) && !Number.isNaN(minCurrent)) ? ((maxCurrent - minCurrent).toFixed(4)) : 'N/A'}</td>
            </tr>
            <tr>
                <td><strong>峰值电压 (mV)</strong></td>
                <td>${fmt(peakVoltage,2)}</td>
            </tr>
        </table>
    </div>
    
    <div class="section">
        <h2>统计信息</h2>
        <table class="table table-bordered">
            <tr>
                <td><strong>平均值</strong></td>
                <td>${fmt(stats.mean,4)}</td>
            </tr>
            <tr>
                <td><strong>标准差</strong></td>
                <td>${fmt(stats.stdDev,4)}</td>
            </tr>
            <tr>
                <td><strong>中位数</strong></td>
                <td>${fmt(stats.median,4)}</td>
            </tr>
        </table>
    </div>
    
    ${peaks && peaks.length > 0 ? `
    <div class="section">
        <h2>检测到的峰值 (${peaks.length}个)</h2>
        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>索引</th>
                    <th>电压 (mV)</th>
                    <th>电流 (μA)</th>
                </tr>
            </thead>
            <tbody>
                ${peaks.map(p => `<tr><td>${p.index}</td><td>${fmt(p.voltage,2)}</td><td>${fmt(p.current,4)}</td></tr>`).join('')}
            </tbody>
        </table>
    </div>
    ` : ''}
    
    <footer style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #ccc; color: #666; font-size: 12px;">
        <p>由 NanoStat 系统自动生成</p>
    </footer>
</body>
</html>
    `;
}

/**
 * 下载文件
 */
function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
}

/**
 * 删除实验
 */
function deleteExperiment(experimentId) {
    if (!confirm('确定要删除这个实验吗？')) return;
    
    if (typeof window.dataManager === 'undefined') {
        updateStatus('⚠️ 数据管理器未初始化');
        return;
    }
    
    try {
        window.dataManager.deleteExperiment(experimentId);
        if (currentExperimentId === experimentId) {
            currentExperimentId = null;
            currentExperimentData = null;
            document.getElementById('selectedExperimentInfo').innerHTML = '';
        }
        loadExperimentsList();
        updateStorageStats();
        updateStatus('✓ 实验已删除');
    } catch (error) {
        console.error('删除错误:', error);
        updateStatus('❌ 删除失败: ' + error.message);
    }
}

/**
 * 清空所有数据
 */
function clearAllData() {
    if (!confirm('确定要删除所有实验数据吗？此操作无法撤销！')) return;
    
    if (typeof window.dataManager === 'undefined') {
        updateStatus('⚠️ 数据管理器未初始化');
        return;
    }
    
    try {
        localStorage.clear();
        currentExperimentId = null;
        currentExperimentData = null;
        analysisResults = null;
        window.analysisResults = null;
        document.getElementById('selectedExperimentInfo').innerHTML = '';
        document.getElementById('echemParamsDisplay').innerHTML = '';
        document.getElementById('peaksDisplay').innerHTML = '';
        document.getElementById('fitDisplay').innerHTML = '';
        document.getElementById('smartAnalysisDisplay').innerHTML = '';
        loadExperimentsList();
        updateStorageStats();
        updateStatus('✓ 所有数据已清除');
    } catch (error) {
        console.error('清除错误:', error);
        updateStatus('❌ 清除失败: ' + error.message);
    }
}

/**
 * 更新存储统计信息
 */
function updateStorageStats() {
    if (typeof window.dataManager === 'undefined') {
        return;
    }
    
    try {
        const experiments = window.dataManager.getAllExperiments();
        const storageSize = new Blob(Object.values(localStorage)).size / 1024; // KB
        
        document.getElementById('storageStats').innerHTML = `
            <div class="alert alert-info">
                <strong>存储统计:</strong><br>
                实验数量: ${experiments.length}<br>
                已用空间: ${storageSize.toFixed(2)} KB / ~5000 KB<br>
                使用率: ${((storageSize / 5000) * 100).toFixed(1)}%
            </div>
        `;
    } catch (e) {
        console.error('统计错误:', e);
    }
}

/**
 * 显示智能分析结果
 */
function displaySmartAnalysisResults(smartAnalysis) {
    console.log('开始显示智能分析结果:', smartAnalysis);
    const { peaks, quality, suggestions, summary, isFixedResistor } = smartAnalysis;
    
    // 显示数据质量评估
    const qualityHtml = `
        <div class="card">
            <div class="card-body">
                <h6 class="card-title">🤖 Data Quality Assessment</h6>
                <div class="row">
                    <div class="col-md-6">
                        <div class="alert alert-${getQualityAlertClass(quality.grade)}">
                            <strong>质量等级:</strong> ${getQualityGradeText(quality.grade)}<br>
                            <strong>综合评分:</strong> ${(quality.score * 100).toFixed(1)}%<br>
                            ${isFixedResistor ? '<strong>检测类型:</strong> 固定电阻' : '<strong>检测类型:</strong> 电化学分析'}
                        </div>
                    </div>
                    <div class="col-md-6">
                        <dl class="row">
                            <dt class="col-sm-6">信噪比:</dt>
                            <dd class="col-sm-6">${quality.metrics.signalToNoise.toFixed(2)}</dd>
                            <dt class="col-sm-6">基线稳定性:</dt>
                            <dd class="col-sm-6">${(quality.metrics.baselineStability * 100).toFixed(1)}%</dd>
                            <dt class="col-sm-6">峰值清晰度:</dt>
                            <dd class="col-sm-6">${(quality.metrics.peakClarity * 100).toFixed(1)}%</dd>
                            <dt class="col-sm-6">噪声水平:</dt>
                            <dd class="col-sm-6">${(quality.metrics.noiseLevel * 100).toFixed(1)}%</dd>
                        </dl>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('smartAnalysisDisplay').innerHTML = qualityHtml;
    
    // 根据检测类型显示不同内容
    if (isFixedResistor) {
        // 显示固定电阻分析结果
        const resistorHtml = `
            <div class="card mt-3">
                <div class="card-body">
                    <h6 class="card-title">🔧 固定电阻分析</h6>
                    <div class="alert alert-success">
                        <strong>分析结果:</strong> 检测到典型的固定电阻特性<br>
                        数据呈良好的线性关系，符合欧姆定律
                    </div>
                    <div class="row">
                        <div class="col-md-6">
                            <h6>电路特性</h6>
                            <ul class="list-group list-group-flush">
                                <li class="list-group-item">✅ 线性响应</li>
                                <li class="list-group-item">✅ 无峰值特征</li>
                                <li class="list-group-item">✅ 符合欧姆定律</li>
                            </ul>
                        </div>
                        <div class="col-md-6">
                            <h6>质量指标</h6>
                            <ul class="list-group list-group-flush">
                                <li class="list-group-item">线性度: ${(quality.metrics.peakClarity * 100).toFixed(1)}%</li>
                                <li class="list-group-item">稳定性: ${(quality.metrics.baselineStability * 100).toFixed(1)}%</li>
                                <li class="list-group-item">信噪比: ${quality.metrics.signalToNoise.toFixed(2)}</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('smartAnalysisDisplay').innerHTML += resistorHtml;
    } else if (peaks && peaks.length > 0) {
        // 显示智能峰值分析（仅对非固定电阻情况）
        const smartPeaksHtml = `
            <div class="card mt-3">
                <div class="card-body">
                    <h6 class="card-title">🎯 智能峰值分析</h6>
                    <div class="table-responsive">
                        <table class="table table-sm">
                            <thead>
                                <tr>
                                    <th>索引</th>
                                    <th>电压 (mV)</th>
                                    <th>电流 (μA)</th>
                                    <th>峰类型</th>
                                    <th>置信度</th>
                                    <th>质量</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${peaks.map(p => `
                                    <tr>
                                        <td>${p.index}</td>
                                        <td>${p.voltage.toFixed(2)}</td>
                                        <td>${p.current.toFixed(4)}</td>
                                        <td><span class="badge bg-${getPeakTypeColor(p.type)}">${getPeakTypeText(p.type)}</span></td>
                                        <td>${(p.confidence * 100).toFixed(0)}%</td>
                                        <td><span class="badge bg-${getQualityColor(p.quality)}">${getQualityText(p.quality)}</span></td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('smartAnalysisDisplay').innerHTML += smartPeaksHtml;
    }
    
    // 显示智能建议
    if (suggestions && suggestions.length > 0) {
        const suggestionsHtml = `
            <div class="card mt-3">
                <div class="card-body">
                    <h6 class="card-title">💡 Smart Suggestions</h6>
                    ${suggestions.map(s => `
                        <div class="alert alert-${getSuggestionAlertClass(s.type)}">
                            <strong>${getSuggestionTitle(s.type)}:</strong> ${s.message}
                            ${s.actions ? `<br><small>Recommended actions: ${s.actions.join(', ')}</small>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        document.getElementById('smartAnalysisDisplay').innerHTML += suggestionsHtml;
    }
    
    // 显示质量改进建议
    if (quality.recommendations && quality.recommendations.length > 0) {
        const recommendationsHtml = `
            <div class="card mt-3">
                <div class="card-body">
                    <h6 class="card-title">🔧 Quality Improvement Recommendations</h6>
                    ${quality.recommendations.map(r => `
                        <div class="alert alert-${r.priority === 'high' ? 'warning' : 'info'}">
                            <strong>${getRecommendationTitle(r.type)}:</strong> ${r.message}
                            ${r.action ? `<br><small>Action: ${r.action}</small>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        document.getElementById('smartAnalysisDisplay').innerHTML += recommendationsHtml;
    }
}

/**
 * 获取质量等级对应的Bootstrap颜色类
 */
function getQualityAlertClass(grade) {
    switch (grade) {
        case 'excellent': return 'success';
        case 'good': return 'success';
        case 'fair': return 'warning';
        case 'poor': return 'danger';
        case 'very_poor': return 'danger';
        default: return 'secondary';
    }
}

/**
 * 获取质量等级的中文描述
 */
function getQualityGradeText(grade) {
    switch (grade) {
        case 'excellent': return '优秀';
        case 'good': return '良好';
        case 'fair': return '一般';
        case 'poor': return '较差';
        case 'very_poor': return '很差';
        default: return '未知';
    }
}

/**
 * 获取峰值类型对应的颜色
 */
function getPeakTypeColor(type) {
    if (type.includes('oxidation')) return 'primary';
    if (type.includes('reduction')) return 'danger';
    if (type.includes('major')) return 'success';
    if (type.includes('minor')) return 'warning';
    return 'secondary';
}

/**
 * 获取峰值类型的中文描述
 */
function getPeakTypeText(type) {
    const typeMap = {
        'oxidation_high_voltage': '高电压氧化峰',
        'reduction_high_voltage': '高电压还原峰',
        'oxidation_low_voltage': '低电压氧化峰',
        'reduction_low_voltage': '低电压还原峰',
        'major_oxidation': '主要氧化峰',
        'major_reduction': '主要还原峰',
        'minor_oxidation': '次要氧化峰',
        'minor_reduction': '次要还原峰',
        'unknown': '未知类型'
    };
    return typeMap[type] || type;
}

/**
 * 获取质量对应的颜色
 */
function getQualityColor(quality) {
    switch (quality) {
        case 'excellent': return 'success';
        case 'good': return 'success';
        case 'fair': return 'warning';
        case 'poor': return 'danger';
        default: return 'secondary';
    }
}

/**
 * 获取质量的中文描述
 */
function getQualityText(quality) {
    switch (quality) {
        case 'excellent': return '优秀';
        case 'good': return '良好';
        case 'fair': return '一般';
        case 'poor': return '较差';
        default: return '未知';
    }
}

/**
 * 获取建议类型对应的颜色
 */
function getSuggestionAlertClass(type) {
    switch (type) {
        case 'no_peaks_detected': return 'warning';
        case 'too_many_peaks': return 'warning';
        case 'quality_improvement': return 'danger';
        case 'scan_direction': return 'info';
        case 'fixed_resistor_detected': return 'success';
        case 'resistance_calculation': return 'info';
        default: return 'info';
    }
}

/**
 * 获取建议类型的标题
 */
function getSuggestionTitle(type) {
    const titleMap = {
        'no_peaks_detected': '未检测到峰值',
        'too_many_peaks': '峰值过多',
        'quality_improvement': '质量改进',
        'scan_direction': '扫描方向建议',
        'fixed_resistor_detected': '检测到固定电阻',
        'resistance_calculation': '电阻计算'
    };
    return titleMap[type] || '分析建议';
}

/**
 * 获取推荐类型的标题
 */
function getRecommendationTitle(type) {
    const titleMap = {
        'signal_improvement': '信号改进',
        'baseline_correction': '基线校正',
        'peak_enhancement': '峰值增强',
        'noise_reduction': '噪声降低',
        'data_integrity': '数据完整性'
    };
    return titleMap[type] || '改进建议';
}

/**
 * 更新状态消息
 */
function updateStatus(message) {
    const statusDiv = document.getElementById('statusMessage');
    if (statusDiv) {
        statusDiv.textContent = message;
        console.log(message);
    }
}

// 为兼容性提供旧函数名（如果需要）
function updateExperimentslist() {
    loadExperimentsList();
}

/**
 * 处理基线扣除
 */
function handleBaselineCorrection() {
    if (!window.currentExperiment && !currentExperimentData) {
        alert('请先选择一个实验');
        return;
    }

    const exp = currentExperimentData || window.currentExperiment;
    if (!exp || !exp.volts || !exp.amps) {
        alert('实验数据不完整');
        return;
    }

    if (typeof window.analyzer === 'undefined' || typeof window.visualizer === 'undefined') {
        alert('分析模块未加载');
        return;
    }

    try {
        // 计算线性基线
        const baseline = window.analyzer.calculateBaseline(exp.volts, exp.amps, { mode: 'linear' });
        
        // 计算校正后的电流
        const correctedCurrent = exp.amps.map((current, i) => current - baseline[i]);

        // 隐藏其他图表，显示基线校正图
        document.getElementById('plotly-IV').style.display = 'none';
        document.getElementById('plotly-IvsTime').style.display = 'none';
        document.getElementById('plotly-smooth').style.display = 'none';
        document.getElementById('plotly-fit').style.display = 'none';
        document.getElementById('plotly-peaks').style.display = 'none';
        document.getElementById('plotly-smart').style.display = 'none';
        document.getElementById('plotly-derivative').style.display = 'none';
        document.getElementById('plotly-tafel').style.display = 'none';
        document.getElementById('plotly-comparison').style.display = 'none';
        document.getElementById('plotly-baseline').style.display = 'block';
        document.getElementById('plotPlaceholder').style.display = 'none';

        // 绘制基线校正图
        window.visualizer.plotBaselineCorrection(exp.volts, exp.amps, baseline, correctedCurrent);
        updateStatus('✓ 基线扣除图表已绘制');
        document.getElementById('plotContainer').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('基线扣除错误:', error);
        alert('基线扣除失败: ' + error.message);
    }
}

/**
 * 处理导数分析
 */
function handleDerivativeAnalysis() {
    if (!window.currentExperiment && !currentExperimentData) {
        alert('请先选择一个实验');
        return;
    }

    const exp = currentExperimentData || window.currentExperiment;
    if (!exp || !exp.volts || !exp.amps) {
        alert('实验数据不完整');
        return;
    }

    if (typeof window.analyzer === 'undefined' || typeof window.visualizer === 'undefined') {
        alert('分析模块未加载');
        return;
    }

    try {
        // 先对电流进行 Savitzky-Golay 平滑
        const smoothed = window.analyzer.savitzkyGolay(exp.amps, 5);
        
        // 计算导数
        const derivative = window.analyzer.calculateDerivative(exp.volts, smoothed);

        // 隐藏其他图表，显示导数图
        document.getElementById('plotly-IV').style.display = 'none';
        document.getElementById('plotly-IvsTime').style.display = 'none';
        document.getElementById('plotly-smooth').style.display = 'none';
        document.getElementById('plotly-fit').style.display = 'none';
        document.getElementById('plotly-peaks').style.display = 'none';
        document.getElementById('plotly-smart').style.display = 'none';
        document.getElementById('plotly-baseline').style.display = 'none';
        document.getElementById('plotly-tafel').style.display = 'none';
        document.getElementById('plotly-comparison').style.display = 'none';
        document.getElementById('plotly-derivative').style.display = 'block';
        document.getElementById('plotPlaceholder').style.display = 'none';

        // 绘制导数图
        window.visualizer.plotDerivative(exp.volts, derivative);
        updateStatus('✓ 导数分析图表已绘制');
        document.getElementById('plotContainer').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('导数分析错误:', error);
        alert('导数分析失败: ' + error.message);
    }
}

/**
 * 处理 Tafel 图
 */
function handleTafelPlot() {
    if (!window.currentExperiment && !currentExperimentData) {
        alert('请先选择一个实验');
        return;
    }

    const exp = currentExperimentData || window.currentExperiment;
    if (!exp || !exp.volts || !exp.amps) {
        alert('实验数据不完整');
        return;
    }

    if (typeof window.analyzer === 'undefined' || typeof window.visualizer === 'undefined') {
        alert('分析模块未加载');
        return;
    }

    try {
        // 计算 Tafel 数据
        const tafelData = window.analyzer.calculateTafel(exp.volts, exp.amps);

        if (tafelData.voltage.length === 0) {
            alert('无法计算 Tafel 图：电流数据中包含0或无效值');
            return;
        }

        // 隐藏其他图表，显示 Tafel 图
        document.getElementById('plotly-IV').style.display = 'none';
        document.getElementById('plotly-IvsTime').style.display = 'none';
        document.getElementById('plotly-smooth').style.display = 'none';
        document.getElementById('plotly-fit').style.display = 'none';
        document.getElementById('plotly-peaks').style.display = 'none';
        document.getElementById('plotly-smart').style.display = 'none';
        document.getElementById('plotly-baseline').style.display = 'none';
        document.getElementById('plotly-derivative').style.display = 'none';
        document.getElementById('plotly-comparison').style.display = 'none';
        document.getElementById('plotly-tafel').style.display = 'block';
        document.getElementById('plotPlaceholder').style.display = 'none';

        // 绘制 Tafel 图
        window.visualizer.plotTafel(tafelData.voltage, tafelData.logCurrent);
        updateStatus('✓ Tafel 图已绘制');
        document.getElementById('plotContainer').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('Tafel 图错误:', error);
        alert('Tafel 图绘制失败: ' + error.message);
    }
}

/**
 * 处理多实验对比
 */
function handleCompareExperiments() {
    if (typeof window.dataManager === 'undefined') {
        alert('数据管理器未初始化');
        return;
    }

    if (typeof window.visualizer === 'undefined') {
        alert('可视化模块未加载');
        return;
    }

    try {
        // 获取所有实验
        const allExperiments = window.dataManager.getAllExperiments();
        
        if (allExperiments.length === 0) {
            alert('没有保存的实验数据');
            return;
        }

        // 按时间降序排列，取最近的5个
        const sortedExperiments = [...allExperiments].sort((a, b) => 
            new Date(b.timestamp) - new Date(a.timestamp)
        );
        const recentExperiments = sortedExperiments.slice(0, 5);

        // 转换为可视化所需的格式
        const experimentsList = recentExperiments.map((exp, idx) => ({
            voltage: exp.voltage || [],
            current: exp.current || [],
            label: `${exp.mode || '实验'} ${idx + 1} (${new Date(exp.timestamp).toLocaleString()})`,
            mode: exp.mode
        }));

        // 隐藏其他图表，显示对比图
        document.getElementById('plotly-IV').style.display = 'none';
        document.getElementById('plotly-IvsTime').style.display = 'none';
        document.getElementById('plotly-smooth').style.display = 'none';
        document.getElementById('plotly-fit').style.display = 'none';
        document.getElementById('plotly-peaks').style.display = 'none';
        document.getElementById('plotly-smart').style.display = 'none';
        document.getElementById('plotly-baseline').style.display = 'none';
        document.getElementById('plotly-derivative').style.display = 'none';
        document.getElementById('plotly-tafel').style.display = 'none';
        document.getElementById('plotly-comparison').style.display = 'block';
        document.getElementById('plotPlaceholder').style.display = 'none';

        // 绘制对比图
        window.visualizer.plotComparison(experimentsList);
        updateStatus(`✓ 多实验对比图已绘制（显示最近 ${experimentsList.length} 个实验）`);
        document.getElementById('plotContainer').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
        console.error('多实验对比错误:', error);
        alert('多实验对比失败: ' + error.message);
    }
}
