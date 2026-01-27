/**
 * NanoStat 数据管理模块
 * 负责本地数据存储、历史记录、导出等功能
 */

class DataManager {
    constructor() {
        console.log('初始化DataManager...');
        this.experiments = [];
        this.currentExperiment = null;
        this.loadFromLocalStorage();
        console.log('DataManager初始化完成，已加载' + this.experiments.length + '个实验');
    }

    /**
     * 创建新实验记录
     */
    createExperiment(name, mode, params = {}) {
        const experiment = {
            id: Date.now(),
            name: name || `Experiment_${new Date().toLocaleString()}`,
            timestamp: new Date().toISOString(),
            mode: mode,
            parameters: params,
            voltage: [],
            current: [],
            time: [],
            analysis: {}
        };
        this.experiments.push(experiment);
        this.currentExperiment = experiment;
        this.saveToLocalStorage();
        console.log('✓ 创建新实验:', experiment.id, '模式:', mode, '总实验数:', this.experiments.length);
        return experiment;
    }

    /**
     * 添加数组数据（批量）- 推荐使用
     * @param {number[]} voltage - 电压数组
     * @param {number[]} current - 电流数组
     * @param {number[]} time - 时间数组
     */
    addArrayData(voltage, current, time) {
        if (!this.currentExperiment) {
            throw new Error('No current experiment');
        }
        
        // 验证数组长度一致性
        if (voltage.length !== current.length || voltage.length !== time.length) {
            throw new Error(`Array length mismatch: voltage=${voltage.length}, current=${current.length}, time=${time.length}`);
        }
        
        // 验证数组不为空
        if (voltage.length === 0) {
            throw new Error('Cannot add empty data arrays');
        }
        
        this.currentExperiment.voltage = voltage;
        this.currentExperiment.current = current;
        this.currentExperiment.time = time;
        this.saveToLocalStorage();
    }

    /**
     * 添加单个数据点
     * @param {number} experimentId - 实验ID
     * @param {number} current - 电流值
     * @param {number} voltage - 电压值
     * @param {number} time - 时间值
     */
    addDataPoint(experimentId, current, voltage, time) {
        const exp = this.experiments.find(e => e.id === experimentId);
        if (!exp) {
            throw new Error(`Experiment ${experimentId} not found`);
        }
        
        if (!Array.isArray(exp.current)) exp.current = [];
        if (!Array.isArray(exp.voltage)) exp.voltage = [];
        if (!Array.isArray(exp.time)) exp.time = [];
        
        exp.current.push(current);
        exp.voltage.push(voltage);
        exp.time.push(time);
        this.saveToLocalStorage();
    }

    /**
     * 添加数据到当前实验
     * 支持两种格式：
     * 1. addData(voltage[], current[], time[]) - 数组格式
     * 2. addData(id, current, voltage, time) - 单点格式
     * @deprecated 推荐使用 addArrayData 或 addDataPoint
     */
    addData(param1, param2, param3, param4) {
        // 判断是单点格式还是数组格式
        if (Array.isArray(param2)) {
            // 数组格式：addData(voltage[], current[], time[])
            if (!this.currentExperiment) return;
            
            // ✅ 修复：验证数组长度一致性
            if (param1.length !== param2.length || param1.length !== param3.length) {
                console.error(`Array length mismatch: voltage=${param1.length}, current=${param2.length}, time=${param3.length}`);
                throw new Error(`Array length mismatch: voltage=${param1.length}, current=${param2.length}, time=${param3.length}`);
            }
            
            // ✅ 修复：验证数组不为空
            if (param1.length === 0) {
                console.warn('Cannot add empty data arrays');
                return;
            }
            
            this.currentExperiment.voltage = param1;  // voltage array
            this.currentExperiment.current = param2;  // current array
            this.currentExperiment.time = param3;    // time array
        } else if (typeof param1 === 'number' && !isNaN(param1)) {
            // 单点格式：addData(id, current, voltage, time)
            const experimentId = param1;
            const current = param2;
            const voltage = param3;
            const time = param4;
            
            const exp = this.experiments.find(e => e.id === experimentId);
            if (!exp) return;
            
            // 如果还没有初始化数组，先初始化
            if (!Array.isArray(exp.current)) exp.current = [];
            if (!Array.isArray(exp.voltage)) exp.voltage = [];
            if (!Array.isArray(exp.time)) exp.time = [];
            
            // 添加单个数据点
            exp.current.push(current);
            exp.voltage.push(voltage);
            exp.time.push(time);
        } else {
            // 单点格式（不带ID）：addData(current, voltage, time)
            if (!this.currentExperiment) return;
            
            if (!Array.isArray(this.currentExperiment.current)) this.currentExperiment.current = [];
            if (!Array.isArray(this.currentExperiment.voltage)) this.currentExperiment.voltage = [];
            if (!Array.isArray(this.currentExperiment.time)) this.currentExperiment.time = [];
            
            this.currentExperiment.current.push(param1);
            this.currentExperiment.voltage.push(param2);
            this.currentExperiment.time.push(param3);
        }
        
        this.saveToLocalStorage();
    }

    /**
     * 保存分析结果
     */
    saveAnalysis(analysisResults) {
        if (!this.currentExperiment) return;
        this.currentExperiment.analysis = analysisResults;
        this.saveToLocalStorage();
    }

    /**
     * 导出为 CSV
     */
    // 生成 CSV 字符串（不进行下载）
    buildCSV(experimentId = null) {
        const exp = experimentId 
            ? this.experiments.find(e => e.id === experimentId)
            : this.currentExperiment;

        if (!exp || !Array.isArray(exp.voltage) || exp.voltage.length === 0) {
            return '';
        }

        let csv = `NanoStat 实验数据导出\n`;
        csv += `名称,${exp.name}\n`;
        csv += `日期,${exp.timestamp}\n`;
        csv += `模式,${exp.mode}\n\n`;

        // 数据表
        csv += `时间 (ms),电压 (mV),电流 (µA)\n`;
        for (let i = 0; i < exp.voltage.length; i++) {
            csv += `${exp.time[i] || i},${exp.voltage[i]},${exp.current[i]}\n`;
        }

        // 分析结果（更鲁棒地处理数组/对象/数值）
        if (exp.analysis && Object.keys(exp.analysis).length > 0) {
            csv += `\n\n分析结果\n`;
            Object.entries(exp.analysis).forEach(([key, value]) => {
                if (value === null || value === undefined) {
                    csv += `${key},N/A\n`;
                } else if (Array.isArray(value)) {
                    // 若为数组，尝试以 JSON 字符串输出（便于后续解析）
                    csv += `${key},"${JSON.stringify(value)}"\n`;
                } else if (typeof value === 'object') {
                    Object.entries(value).forEach(([k, v]) => {
                        if (v === null || v === undefined) {
                            csv += `${key}.${k},N/A\n`;
                        } else if (typeof v === 'number') {
                            csv += `${key}.${k},${v.toFixed(4)}\n`;
                        } else if (Array.isArray(v)) {
                            csv += `${key}.${k},"${JSON.stringify(v)}"\n`;
                        } else {
                            csv += `${key}.${k},"${String(v)}"\n`;
                        }
                    });
                } else if (typeof value === 'number') {
                    csv += `${key},${value.toFixed(4)}\n`;
                } else {
                    csv += `${key},"${String(value)}"\n`;
                }
            });
        }

        return csv;
    }

    /**
     * 导出为 CSV（保留向后兼容，仍然触发下载）
     */
    exportAsCSV(experimentId = null) {
        const csv = this.buildCSV(experimentId);
        if (!csv) {
            alert('无数据可导出');
            return;
        }
        this._downloadCSV(csv, `${(this.experiments.find(e => e.id === experimentId) || this.currentExperiment).name}.csv`);
    }

    /**
     * 导出为 JSON
     */
    // 生成 JSON 字符串（不下载）
    buildJSON(experimentId = null) {
        const exp = experimentId 
            ? this.experiments.find(e => e.id === experimentId)
            : this.currentExperiment;

        if (!exp) return '';
        return JSON.stringify(exp, null, 2);
    }

    /**
     * 导出为 JSON（保留向后兼容，仍然触发下载）
     */
    exportAsJSON(experimentId = null) {
        const json = this.buildJSON(experimentId);
        if (!json) {
            alert('未选择实验');
            return;
        }
        const exp = experimentId ? this.experiments.find(e => e.id === experimentId) : this.currentExperiment;
        this._downloadFile(json, `${exp.name}.json`, 'application/json');
    }

    /**
     * 获取所有实验列表
     */
    getExperimentsList() {
        return this.experiments.map(exp => ({
            id: exp.id,
            name: exp.name,
            timestamp: exp.timestamp,
            mode: exp.mode,
            dataPoints: exp.voltage.length
        }));
    }

    /**
     * 获取所有实验
     */
    getAllExperiments() {
        return this.experiments;
    }

    /**
     * 获取实验详情
     */
    getExperimentDetails(experimentId) {
        return this.experiments.find(e => e.id === experimentId);
    }

    /**
     * 删除实验
     */
    deleteExperiment(experimentId) {
        const index = this.experiments.findIndex(e => e.id === experimentId);
        if (index > -1) {
            this.experiments.splice(index, 1);
            if (this.currentExperiment && this.currentExperiment.id === experimentId) {
                this.currentExperiment = this.experiments[0] || null;
            }
            this.saveToLocalStorage();
            return true;
        }
        return false;
    }

    /**
     * 清空所有实验
     */
    clearAll() {
        if (confirm('确认删除？此操作无法撤销。')) {
            this.experiments = [];
            this.currentExperiment = null;
            this.saveToLocalStorage();
            return true;
        }
        return false;
    }

    /**
     * 本地存储保存
     * @private
     */
    saveToLocalStorage() {
        // ✅ 优化：使用防抖，避免频繁写入
        if (this._saveTimer) {
            clearTimeout(this._saveTimer);
        }
        
        // 防抖：500ms 内多次调用只保存一次
        this._saveTimer = setTimeout(() => {
            try {
                const data = {
                    experiments: this.experiments.slice(-20), // 仅保存最新20个
                    currentId: this.currentExperiment?.id || null
                };
                localStorage.setItem('nanostat_data', JSON.stringify(data));
                console.log('✓ 数据已保存到localStorage，共', this.experiments.length, '个实验');
            } catch (e) {
                console.error('LocalStorage 保存失败:', e);
            }
        }, 500);
    }

    /**
     * 从本地存储加载
     * @private
     */
    loadFromLocalStorage() {
        try {
            const data = JSON.parse(localStorage.getItem('nanostat_data') || '{}');
            this.experiments = data.experiments || [];
            console.log('✓ 从localStorage加载', this.experiments.length, '个实验');
            if (data.currentId) {
                this.currentExperiment = this.experiments.find(e => e.id === data.currentId);
            }
        } catch (e) {
            console.error('LocalStorage 加载失败:', e);
            this.experiments = [];
        }
    }

    /**
     * 下载 CSV 文件
     * @private
     */
    _downloadCSV(content, filename) {
        this._downloadFile(content, filename, 'text/csv;charset=utf-8;');
    }

    /**
     * 下载文件
     * @private
     */
    _downloadFile(content, filename, type) {
        const element = document.createElement('a');
        element.setAttribute('href', `data:${type},${encodeURIComponent(content)}`);
        element.setAttribute('download', filename);
        element.style.display = 'none';
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    }

    /**
     * 获取存储统计
     */
    getStorageStats() {
        const totalExp = this.experiments.length;
        const totalPoints = this.experiments.reduce((sum, exp) => sum + exp.voltage.length, 0);
        const storageUsed = new Blob([JSON.stringify(this.experiments)]).size;

        return {
            totalExperiments: totalExp,
            totalDataPoints: totalPoints,
            storageUsed: (storageUsed / 1024).toFixed(2) + ' KB',
            estimatedMax: (5 * 1024).toFixed(2) + ' KB' // 5MB typical limit
        };
    }
}

// 创建全局数据管理器
const dataManager = new DataManager();
// 暴露到 window 对象，供其他脚本使用
window.dataManager = dataManager;
window.DataManager = DataManager;