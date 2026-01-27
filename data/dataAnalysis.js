/**
 * NanoStat 高级数据分析模块
 * 提供电化学数据的自动分析和参数计算
 * 功能：峰值检测、拟合、参数计算等
 */

class ElectrochemicalAnalyzer {
    constructor() {
        this.smoothWindow = 15; // 平滑窗口大小（必须是奇数）- 提高平滑力度以减少误报
        this.peakThreshold = 0.03; // 相对阈值 (%) - 设置为3%以平衡检测灵敏度和误报率
        this.minPeakDistance = 10; // 最小峰值距离 (数据点) - 将在 detectPeaks 中动态计算
    }

    /**
     * Savitzky-Golay 平滑滤波器
     * @param {Array} data - 输入数据
     * @param {number} window - 窗口大小 (必须为奇数)
     * @returns {Array} 平滑后的数据
     */
    savitzkyGolay(data, window = 5) {
        if (window % 2 === 0) window += 1; // 确保奇数
        if (data.length < window) return [...data];

        const result = [];
        const halfWindow = Math.floor(window / 2);

        // 卷积系数（二次多项式，窗口大小5）
        const coeffs = [-2, 1, 2, 1, -2].map(c => c / 35);

        for (let i = 0; i < data.length; i++) {
            let value = 0;
            for (let j = 0; j < window; j++) {
                const idx = i + j - halfWindow;
                if (idx >= 0 && idx < data.length) {
                    value += data[idx] * coeffs[j];
                }
            }
            result.push(value);
        }
        return result;
    }

    /**
     * 智能排名峰值检测算法 (Smart Ranking Detection)
     * 既不漏峰、也不怕噪声，使用排名算法筛选最显著的峰值
     * @param {Array} voltage - 电压数据
     * @param {Array} current - 电流数据
     * @returns {Object} 峰值信息 {indices, voltages, currents, heights, peaksDetails}
     */
    detectPeaks(voltage, current) {
        if (!current || current.length < 10) {
            return { 
                indices: [], 
                voltages: [], 
                currents: [], 
                heights: [],
                peaksDetails: []
            };
        }

        // 1. 强力平滑：使用 Savitzky-Golay 平滑，去除毛刺
        const smoothed = this.savitzkyGolay(current, 15);

        // 2. 寻找所有候选点（氧化峰和还原峰）
        // 2.1 寻找氧化峰候选（局部最大值）
        const oxidationCandidates = this._findLocalMaxima(smoothed).map(idx => ({
            index: idx,
            voltage: voltage[idx],
            current: current[idx],
            type: 'oxidation',
            prominence: this._calculatePeakProminence(smoothed, idx)
        }));

        // 2.2 寻找还原峰候选（局部最小值）
        // 技巧：将数据取反后找最大值
        const inverted = smoothed.map(v => -v);
        const reductionCandidates = this._findLocalMaxima(inverted).map(idx => ({
            index: idx,
            voltage: voltage[idx],
            current: current[idx],
            type: 'reduction',
            prominence: this._calculatePeakProminence(inverted, idx)
        }));

        // 3. 精英筛选：按突起度排序，取前2名
        // 3.1 氧化峰：按突起度从大到小排序，取前2名
        oxidationCandidates.sort((a, b) => b.prominence - a.prominence);
        const topOxidationPeaks = oxidationCandidates.slice(0, 2);

        // 3.2 还原峰：按突起度从大到小排序，取前2名
        reductionCandidates.sort((a, b) => b.prominence - a.prominence);
        const topReductionPeaks = reductionCandidates.slice(0, 2);

        // 4. 最终过滤：只有当"第二名"的突起度不到"第一名"的20%时，才丢弃第二名
        const finalPeaks = [];

        // 处理氧化峰
        if (topOxidationPeaks.length > 0) {
            finalPeaks.push(topOxidationPeaks[0]); // 总是保留第一名
            if (topOxidationPeaks.length > 1) {
                const firstProminence = topOxidationPeaks[0].prominence;
                const secondProminence = topOxidationPeaks[1].prominence;
                // 如果第二名突起度 >= 第一名的20%，则保留第二名
                if (secondProminence >= firstProminence * 0.2) {
                    finalPeaks.push(topOxidationPeaks[1]);
                }
            }
        }

        // 处理还原峰
        if (topReductionPeaks.length > 0) {
            finalPeaks.push(topReductionPeaks[0]); // 总是保留第一名
            if (topReductionPeaks.length > 1) {
                const firstProminence = topReductionPeaks[0].prominence;
                const secondProminence = topReductionPeaks[1].prominence;
                // 如果第二名突起度 >= 第一名的20%，则保留第二名
                if (secondProminence >= firstProminence * 0.2) {
                    finalPeaks.push(topReductionPeaks[1]);
                }
            }
        }

        // 5. 按电压排序并返回
        finalPeaks.sort((a, b) => a.index - b.index);

        // 计算峰值高度（相对于最小值，用于向后兼容）
        const minCurrent = Math.min(...current);
        const heights = finalPeaks.map(p => p.current - minCurrent);

        return {
            indices: finalPeaks.map(p => p.index),
            voltages: finalPeaks.map(p => p.voltage),
            currents: finalPeaks.map(p => p.current),
            heights: heights,
            peaksDetails: finalPeaks, // 包含完整信息的对象数组
            smoothed: smoothed
        };
    }

    /**
     * 寻找局部最大值索引
     * @param {Array} data - 数据数组
     * @returns {Array} 局部最大值的索引数组
     * @private
     */
    _findLocalMaxima(data) {
        const indices = [];
        // 简单的三点比较法：中间点大于左右两点即为局部最大值
        for (let i = 1; i < data.length - 1; i++) {
            if (data[i] > data[i - 1] && data[i] > data[i + 1]) {
                indices.push(i);
            }
        }
        return indices;
    }

    /**
     * 计算单点突起度 (Simplified Prominence)
     * 突起度 = 峰值 - (左右最低点中较高的那个)
     * 这代表了该峰相对于其最近"鞍部"的高度
     * @param {Array} data - 数据数组
     * @param {number} peakIdx - 峰值索引
     * @returns {number} 突起度值
     * @private
     */
    _calculatePeakProminence(data, peakIdx) {
        const peakVal = data[peakIdx];
        
        // 向左搜索直到找到更高点或边界
        let leftMin = peakVal;
        for (let i = peakIdx - 1; i >= 0; i--) {
            if (data[i] > peakVal) break; // 找到更高点，停止
            if (data[i] < leftMin) leftMin = data[i];
        }

        // 向右搜索直到找到更高点或边界
        let rightMin = peakVal;
        for (let i = peakIdx + 1; i < data.length; i++) {
            if (data[i] > peakVal) break; // 找到更高点，停止
            if (data[i] < rightMin) rightMin = data[i];
        }

        // 突起度 = 峰值 - (左右最低点中较高的那个)
        // 这代表了该峰相对于其最近"鞍部"的高度
        const referenceBase = Math.max(leftMin, rightMin);
        return peakVal - referenceBase;
    }


    /**
     * 过滤距离过近的峰
     * @private
     */
    _filterClosePeaks(peaks, minDistance) {
        if (peaks.length <= 1) return peaks;

        const filtered = [peaks[0]];
        for (let i = 1; i < peaks.length; i++) {
            if (peaks[i] - filtered[filtered.length - 1] >= minDistance) {
                filtered.push(peaks[i]);
            }
        }
        return filtered;
    }

    /**
     * 计算电化学参数（E1/2, ΔEp等）
     * @param {Array} voltage - 电压数据
     * @param {Array} current - 电流数据
     * @returns {Object} 计算得到的参数
     */
    calculateElectrochemicalParams(voltage, current) {
        const result = {
            // 基本电流参数
            maxCurrent: Math.max(...current),
            minCurrent: Math.min(...current),
            peakVoltage: 0,
            
            // 电化学参数
            E1_2: null,        // 半波电势
            Epa: null,         // 阳极峰电势
            Epc: null,         // 阴极峰电势
            Ipa: null,         // 阳极峰电流
            Ipc: null,         // 阴极峰电流
            DeltaEp: null,     // 峰电势差
            IpaIpc_ratio: null, // 电流比
            Epc_Epa_avg: null   // 平均峰电势
        };

        if (voltage.length === 0) return result;

        const maxIdx = current.indexOf(Math.max(...current));
        const minIdx = current.indexOf(Math.min(...current));

        if (maxIdx >= 0) {
            result.Epa = voltage[maxIdx];
            result.Ipa = current[maxIdx];
            result.peakVoltage = voltage[maxIdx];
        }

        if (minIdx >= 0) {
            result.Epc = voltage[minIdx];
            result.Ipc = current[minIdx];
        }

        // 计算 E1/2 (半波电势)
        if (result.Epa !== null && result.Epc !== null) {
            result.Epc_Epa_avg = (result.Epa + result.Epc) / 2;
            result.E1_2 = result.Epc_Epa_avg;
        }

        // 计算 ΔEp (峰电势差)
        if (result.Epa !== null && result.Epc !== null) {
            result.DeltaEp = Math.abs(result.Epa - result.Epc);
        }

        // 计算峰电流比
        if (result.Ipa !== null && result.Ipc !== null && result.Ipc !== 0) {
            result.IpaIpc_ratio = Math.abs(result.Ipa / result.Ipc);
        }

        return result;
    }

    /**
     * 多项式拟合（最小二乘法）
     * @param {Array} x - X轴数据
     * @param {Array} y - Y轴数据
     * @param {number} degree - 多项式阶数（1-3）
     * @returns {Object} {coefficients, r2, fittedY}
     */
    polynomialFit(x, y, degree = 2) {
        if (x.length !== y.length || x.length < degree + 1) {
            return { coefficients: [], r2: 0, fittedY: [] };
        }

        // 构建范德蒙矩阵
        const n = x.length;
        const A = [];
        const b = [];

        for (let i = 0; i < n; i++) {
            const row = [];
            for (let j = 0; j <= degree; j++) {
                row.push(Math.pow(x[i], j));
            }
            A.push(row);
            b.push(y[i]);
        }

        // 使用正规方程求解：(A^T * A) * coeff = A^T * b
        const ATA = this._matrixMultiply(this._transpose(A), A);
        const ATb = this._matrixMultiply(this._transpose(A), A.map((_, i) => [b[i]]));

        const coefficients = this._gaussianElimination(ATA, ATb.map(row => row[0]));

        // 计算拟合值和 R²
        const fittedY = x.map(xi => {
            let val = 0;
            for (let j = 0; j < coefficients.length; j++) {
                val += coefficients[j] * Math.pow(xi, j);
            }
            return val;
        });

        const r2 = this._calculateR2(y, fittedY);

        return { coefficients, r2, fittedY };
    }

    /**
     * 智能多项式拟合 - 自动选择最佳阶数
     * @param {Array} x - X轴数据（电压）
     * @param {Array} y - Y轴数据（电流）
     * @returns {Object} {coefficients, r2, fittedY, degree, method}
     */
    smartPolynomialFit(x, y) {
        if (x.length !== y.length || x.length < 3) {
            return { coefficients: [], r2: 0, fittedY: [], degree: 0, method: 'insufficient_data' };
        }

        // 尝试不同阶数的多项式拟合，选择R²最高的
        let bestFit = { coefficients: [], r2: 0, fittedY: [], degree: 0 };
        const maxDegree = Math.min(3, Math.floor(x.length / 10)); // 最大阶数不超过3，且数据点数的1/10

        for (let degree = 1; degree <= maxDegree; degree++) {
            const fit = this.polynomialFit(x, y, degree);
            if (fit.r2 > bestFit.r2) {
                bestFit = { ...fit, degree };
            }
        }

        // 如果最好的R²仍然很低，使用线性拟合作为fallback
        if (bestFit.r2 < 0.5 && maxDegree >= 1) {
            const linearFit = this.polynomialFit(x, y, 1);
            if (linearFit.r2 > bestFit.r2) {
                bestFit = { ...linearFit, degree: 1 };
            }
        }

        return {
            ...bestFit,
            method: 'smart_polynomial'
        };
    }

    /**
     * 计算统计数据
     */
    calculateStatistics(data) {
        if (data.length === 0) return { mean: null, min: null, max: null, stdDev: null, std: null, rsd: null, median: null, count: 0 };

        const mean = data.reduce((a, b) => a + b, 0) / data.length;
        const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
        const std = Math.sqrt(variance);
        const rsd = data.length > 0 ? (std / (Math.abs(mean) || 1)) * 100 : 0;

        // 中位数
        const sorted = [...data].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        const median = (sorted.length % 2 === 0) ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];

        return {
            mean: mean,
            min: Math.min(...data),
            max: Math.max(...data),
            stdDev: std,
            std: std,
            rsd: rsd,  // 相对标准差 (%)
            median: median,
            count: data.length
        };
    }

    /**
     * 矩阵转置
     * @private
     */
    _transpose(matrix) {
        return matrix[0].map((_, i) => matrix.map(row => row[i]));
    }

    /**
     * 矩阵乘法
     * @private
     */
    _matrixMultiply(A, B) {
        const result = Array(A.length).fill(0).map(() => Array(B[0].length).fill(0));
        for (let i = 0; i < A.length; i++) {
            for (let j = 0; j < B[0].length; j++) {
                for (let k = 0; k < B.length; k++) {
                    result[i][j] += A[i][k] * B[k][j];
                }
            }
        }
        return result;
    }

    /**
     * 高斯消元法求解线性方程组
     * @private
     */
    _gaussianElimination(A, b) {
        const n = A.length;
        const matrix = A.map((row, i) => [...row, b[i]]);

        for (let i = 0; i < n; i++) {
            // 选择主元
            let maxRow = i;
            for (let k = i + 1; k < n; k++) {
                if (Math.abs(matrix[k][i]) > Math.abs(matrix[maxRow][i])) {
                    maxRow = k;
                }
            }
            [matrix[i], matrix[maxRow]] = [matrix[maxRow], matrix[i]];

            // 检查奇异矩阵
            if (Math.abs(matrix[i][i]) < 1e-10) {
                console.warn('Matrix is singular');
                return [];
            }

            // 消元
            for (let k = i + 1; k < n; k++) {
                const factor = matrix[k][i] / matrix[i][i];
                for (let j = i; j <= n; j++) {
                    matrix[k][j] -= factor * matrix[i][j];
                }
            }
        }

        // 回代求解
        const solution = Array(n).fill(0);
        for (let i = n - 1; i >= 0; i--) {
            solution[i] = matrix[i][n];
            for (let j = i + 1; j < n; j++) {
                solution[i] -= matrix[i][j] * solution[j];
            }
            solution[i] /= matrix[i][i];
        }

        return solution;
    }

    /**
     * 计算 R² 系数
     * @private
     */
    _calculateR2(actual, predicted) {
        const meanActual = actual.reduce((a, b) => a + b, 0) / actual.length;
        const ssRes = actual.reduce((sum, a, i) => sum + Math.pow(a - predicted[i], 2), 0);
        const ssTot = actual.reduce((sum, a) => sum + Math.pow(a - meanActual, 2), 0);
        return ssTot === 0 ? 0 : 1 - (ssRes / ssTot);
    }

    /**
     * 数据平滑（中值滤波）
     */
    medianFilter(data, window = 5) {
        if (window % 2 === 0) window += 1;
        const halfWindow = Math.floor(window / 2);
        const result = [];

        for (let i = 0; i < data.length; i++) {
            const values = [];
            for (let j = -halfWindow; j <= halfWindow; j++) {
                const idx = i + j;
                if (idx >= 0 && idx < data.length) {
                    values.push(data[idx]);
                }
            }
            values.sort((a, b) => a - b);
            result.push(values[Math.floor(values.length / 2)]);
        }

        return result;
    }

    /**
     * 智能峰值分类
     * @param {Array} peaks - 峰值数组 [{index, voltage, current, height}, ...]
     * @param {Object} context - 实验上下文 {mode, voltageRange, etc}
     * @returns {Array} 分类后的峰值
     */
    classifyPeaks(peaks, context = {}) {
        if (!Array.isArray(peaks) || peaks.length === 0) {
            return [];
        }

        return peaks.map(peak => ({
            ...peak,
            type: this._classifyPeakType(peak, context),
            confidence: this._calculatePeakConfidence(peak),
            quality: this._assessPeakQuality(peak)
        }));
    }

    /**
     * 分类峰值类型
     * @private
     */
    _classifyPeakType(peak, context) {
        const { voltage, current, height } = peak;
        const mode = context.mode || 'CV';

        // 基于电压范围和电流方向分类
        if (voltage > 0.5) {
            if (height > 0) return 'oxidation_high_voltage';
            if (height < 0) return 'reduction_high_voltage';
        } else if (voltage < -0.5) {
            if (height > 0) return 'oxidation_low_voltage';
            if (height < 0) return 'reduction_low_voltage';
        } else {
            // 中间电压范围
            if (Math.abs(height) > Math.abs(current) * 0.1) {
                return height > 0 ? 'major_oxidation' : 'major_reduction';
            } else {
                return height > 0 ? 'minor_oxidation' : 'minor_reduction';
            }
        }

        return 'unknown';
    }

    /**
     * 计算峰值置信度
     * @private
     */
    _calculatePeakConfidence(peak) {
        const { height, voltage, current } = peak;

        // 基于峰高、信噪比等计算置信度
        let confidence = 0.5; // 基础置信度

        // 峰高越大，置信度越高
        if (Math.abs(height) > Math.abs(current) * 0.05) confidence += 0.2;

        // 峰值相对背景噪声的比值
        const signalToNoise = Math.abs(height) / (Math.abs(current) * 0.01 + 0.001);
        if (signalToNoise > 5) confidence += 0.3;

        return Math.min(confidence, 1.0);
    }

    /**
     * 评估峰值质量
     * @private
     */
    _assessPeakQuality(peak) {
        const { height, voltage, current } = peak;

        if (Math.abs(height) < Math.abs(current) * 0.02) return 'poor';
        if (Math.abs(height) < Math.abs(current) * 0.05) return 'fair';
        if (Math.abs(height) < Math.abs(current) * 0.1) return 'good';
        return 'excellent';
    }

    /**
     * 实时数据质量评估
     * @param {Array} voltage - 电压数据
     * @param {Array} current - 电流数据
     * @param {Object} context - 实验上下文
     * @returns {Object} 质量评估结果
     */
    assessDataQuality(voltage, current, context = {}) {
        const metrics = {
            signalToNoise: this._calculateSNR(current),
            baselineStability: this._assessBaselineStability(current),
            peakClarity: this._evaluatePeakClarity(voltage, current),
            dataCompleteness: this._checkDataCompleteness(voltage, current),
            noiseLevel: this._estimateNoiseLevel(current)
        };

        const overallScore = this._computeOverallQualityScore(metrics);

        return {
            score: overallScore,
            grade: this._getQualityGrade(overallScore),
            metrics,
            recommendations: this._generateQualityRecommendations(metrics, context)
        };
    }

    /**
     * 计算信噪比
     * @private
     */
    _calculateSNR(data) {
        if (data.length < 10) return 0;

        const mean = data.reduce((a, b) => a + b, 0) / data.length;
        const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length;
        const std = Math.sqrt(variance);

        // 估算信号幅度（使用数据范围的10%作为信号估计）
        const signalAmplitude = (Math.max(...data) - Math.min(...data)) * 0.1;

        return signalAmplitude / (std + 0.001); // 避免除零
    }

    /**
     * 评估基线稳定性
     * @private
     */
    _assessBaselineStability(data) {
        if (data.length < 20) return 0;

        // 计算数据的趋势（线性拟合斜率）
        const n = data.length;
        const x = Array.from({length: n}, (_, i) => i);
        const slope = this._calculateLinearSlope(x, data);

        // 归一化斜率（相对于数据范围）
        const dataRange = Math.max(...data) - Math.min(...data);
        const normalizedSlope = Math.abs(slope) / (dataRange + 0.001);

        // 稳定性评分：斜率越小越稳定
        return Math.max(0, 1 - normalizedSlope * 100);
    }

    /**
     * 计算线性斜率
     * @private
     */
    _calculateLinearSlope(x, y) {
        const n = x.length;
        const sumX = x.reduce((a, b) => a + b, 0);
        const sumY = y.reduce((a, b) => a + b, 0);
        const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
        const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);

        return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    }

    /**
     * 评估峰值清晰度
     * @private
     */
    _evaluatePeakClarity(voltage, current) {
        const peaks = this.detectPeaks(voltage, current);
        if (peaks.indices.length === 0) return 0;

        // 计算峰值的平均信噪比
        const avgSNR = peaks.heights.reduce((sum, height, i) => {
            const baseCurrent = current[peaks.indices[i]];
            const snr = Math.abs(height) / (Math.abs(baseCurrent) * 0.01 + 0.001);
            return sum + snr;
        }, 0) / peaks.indices.length;

        // 归一化到0-1范围
        return Math.min(avgSNR / 10, 1);
    }

    /**
     * 检查数据完整性
     * @private
     */
    _checkDataCompleteness(voltage, current) {
        if (!Array.isArray(voltage) || !Array.isArray(current)) return 0;
        if (voltage.length !== current.length) return 0;

        const expectedLength = Math.max(voltage.length, current.length);
        const actualLength = Math.min(voltage.length, current.length);

        return actualLength / expectedLength;
    }

    /**
     * 估算噪声水平
     * @private
     */
    _estimateNoiseLevel(data) {
        if (data.length < 10) return 1;

        // 使用相邻点差分估算噪声
        const diffs = [];
        for (let i = 1; i < data.length; i++) {
            diffs.push(Math.abs(data[i] - data[i-1]));
        }

        const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
        const dataRange = Math.max(...data) - Math.min(...data);

        // 噪声水平：差分平均值相对于数据范围的比例
        return avgDiff / (dataRange + 0.001);
    }

    /**
     * 计算总体质量评分
     * @private
     */
    _computeOverallQualityScore(metrics) {
        const weights = {
            signalToNoise: 0.3,
            baselineStability: 0.2,
            peakClarity: 0.25,
            dataCompleteness: 0.15,
            noiseLevel: 0.1
        };

        let score = 0;
        score += metrics.signalToNoise * weights.signalToNoise;
        score += metrics.baselineStability * weights.baselineStability;
        score += metrics.peakClarity * weights.peakClarity;
        score += metrics.dataCompleteness * weights.dataCompleteness;
        score += (1 - metrics.noiseLevel) * weights.noiseLevel; // 噪声水平越低越好

        return Math.max(0, Math.min(1, score));
    }

    /**
     * 获取质量等级
     * @private
     */
    _getQualityGrade(score) {
        if (score >= 0.9) return 'excellent';
        if (score >= 0.8) return 'good';
        if (score >= 0.7) return 'fair';
        if (score >= 0.6) return 'poor';
        return 'very_poor';
    }

    /**
     * 生成质量改进建议
     * @private
     */
    _generateQualityRecommendations(metrics, context) {
        const recommendations = [];

        if (metrics.signalToNoise < 2) {
            recommendations.push({
                type: 'signal_improvement',
                priority: 'high',
                message: '检测到信噪比低。考虑增加采样时间或降低扫描速率。',
                action: '增加采样时间或降低扫描速率'
            });
        }

        if (metrics.baselineStability < 0.8) {
            recommendations.push({
                type: 'baseline_correction',
                priority: 'high',
                message: '检测到不稳定的基线。可能存在环境干扰或电极污染。',
                action: '清洁电极并检查连接'
            });
        }

        if (metrics.peakClarity < 0.5) {
            recommendations.push({
                type: 'peak_enhancement',
                priority: 'medium',
                message: '峰值清晰度低。考虑调整扫描参数或使用更灵敏的检测方法。',
                action: '调整扫描参数以获得更好的峰值分辨率'
            });
        }

        if (metrics.noiseLevel > 0.1) {
            recommendations.push({
                type: 'noise_reduction',
                priority: 'medium',
                message: '检测到高噪声水平。考虑使用滤波或屏蔽措施。',
                action: '应用滤波或改善屏蔽'
            });
        }

        if (metrics.dataCompleteness < 0.95) {
            recommendations.push({
                type: 'data_integrity',
                priority: 'high',
                message: '数据完整性低。可能存在数据传输或采集问题。',
                action: '检查数据采集系统和连接'
            });
        }

        return recommendations;
    }

    /**
     * 智能峰值分析（综合方法）
     * @param {Array} voltage - 电压数据
     * @param {Array} current - 电流数据
     * @param {Object} context - 实验上下文
     * @returns {Object} 智能分析结果
     */
    smartPeakAnalysis(voltage, current, context = {}) {
        // 第一步：优先检测固定电阻模式
        const resistorResult = this._detectFixedResistorPattern(voltage, current);

        // 第二步：如果是电阻，完全跳过寻峰逻辑，返回特殊对象
        if (resistorResult.isResistor) {
            // 数据质量评估
            const qualityAssessment = this.assessDataQuality(voltage, current, context);

            // 生成针对电阻的建议
            const suggestions = this._generateAnalysisSuggestions([], qualityAssessment, context, resistorResult);

            return {
                type: 'resistor',
                quality: qualityAssessment,
                summary: {
                    status: 'success',
                    message: '检测到线性阻性负载',
                    resistance: resistorResult.resistance, // 欧姆
                    linearity: resistorResult.r2
                },
                suggestions: suggestions
            };
        }

        // 第三步：如果不是电阻，执行常规电化学分析逻辑
        const rawPeaks = this.detectPeaks(voltage, current);

        // 转换为对象数组格式
        const peaks = (rawPeaks.indices || []).map((idx, i) => ({
            index: idx,
            voltage: rawPeaks.voltages[i],
            current: rawPeaks.currents[i],
            height: rawPeaks.heights[i]
        }));

        // 智能分类
        const classifiedPeaks = this.classifyPeaks(peaks, context);

        // 数据质量评估
        const qualityAssessment = this.assessDataQuality(voltage, current, context);

        // 生成综合建议
        const suggestions = this._generateAnalysisSuggestions(classifiedPeaks, qualityAssessment, context, resistorResult);

        // 生成分析摘要
        const summary = this._generateAnalysisSummary(classifiedPeaks, qualityAssessment, resistorResult);

        return {
            peaks: classifiedPeaks,
            quality: qualityAssessment,
            suggestions,
            summary,
            isFixedResistor: false,
            resistorAnalysis: null
        };
    }

    /**
     * 生成分析建议
     * @private
     */
    _generateAnalysisSuggestions(peaks, quality, context, resistorResult = null) {
        const suggestions = [];
        const isResistor = resistorResult && resistorResult.isResistor;

        // 处理固定电阻情况
        if (isResistor) {
            const { resistance, r2 } = resistorResult;
            
            // 评估线性度
            let linearityGrade = '极佳';
            if (r2 < 0.999) linearityGrade = '良好';
            if (r2 < 0.995) linearityGrade = '一般';

            // 格式化电阻值显示
            let resistanceText = '';
            if (resistance >= 1000) {
                resistanceText = `${(resistance / 1000).toFixed(2)} kΩ`;
            } else {
                resistanceText = `${resistance.toFixed(2)} Ω`;
            }

            // 生成专业建议
            suggestions.push({
                type: 'resistor_detected',
                message: `检测到标准线性负载，阻值约为 ${resistanceText} (${resistance.toFixed(2)} Ω)`,
                actions: ['验证连接', '检查电路完整性', '与预期值比较']
            });

            suggestions.push({
                type: 'linearity_assessment',
                message: `线性度 R² = ${r2.toFixed(4)}，系统线性度${linearityGrade}`,
                actions: []
            });

            // 根据线性度给出额外建议
            if (r2 < 0.995) {
                suggestions.push({
                    type: 'linearity_warning',
                    message: `线性度略低，可能存在接触不良、温度漂移或非线性元件。建议检查连接和测量条件。`,
                    actions: ['检查连接', '稳定温度', '验证测量条件']
                });
            }
        } else {
            // 基于峰值数量的建议（仅对非固定电阻情况）
            if (peaks.length === 0) {
                suggestions.push({
                    type: 'no_peaks_detected',
                    message: '未检测到显著峰值。可能需要调整扫描参数或检查电极状态。',
                    actions: ['调整电压范围', '检查电极', '增加灵敏度']
                });
            } else if (peaks.length > 10) {
                suggestions.push({
                    type: 'too_many_peaks',
                    message: '检测到太多峰值。可能存在噪声干扰。',
                    actions: ['应用平滑', '降低扫描速率', '清洁溶液']
                });
            }
        }

        // 基于质量评估的建议
        if (quality.grade === 'poor' || quality.grade === 'very_poor') {
            suggestions.push({
                type: 'quality_improvement',
                message: '数据质量较差。考虑优化实验条件。',
                actions: quality.recommendations.map(r => r.action)
            });
        }

        // 基于峰值类型的建议（仅对非固定电阻情况）
        if (!isResistor) {
            const peakTypes = peaks.map(p => p.type);
            const hasOxidation = peakTypes.some(t => t.includes('oxidation'));
            const hasReduction = peakTypes.some(t => t.includes('reduction'));

            if (hasOxidation && !hasReduction) {
                suggestions.push({
                    type: 'scan_direction',
                    message: '仅检测到氧化峰。考虑使用双向扫描以获取完整信息。',
                    actions: ['使用双向扫描']
                });
            }
        }

        return suggestions;
    }

    /**
     * 生成分析摘要
     * @private
     */
    _generateAnalysisSummary(peaks, quality, resistorResult = null) {
        const isResistor = resistorResult && resistorResult.isResistor;
        
        const summary = {
            totalPeaks: peaks.length,
            qualityGrade: quality.grade,
            qualityScore: quality.score,
            peakTypes: {},
            confidence: 0,
            isFixedResistor: isResistor
        };

        // 如果是固定电阻，添加电阻相关信息
        if (isResistor) {
            const { resistance, r2, slope } = resistorResult;
            summary.resistance = resistance; // 单位：Ω
            summary.conductance = Math.abs(slope); // 单位：mS (毫西门子)
            summary.linearity = r2; // R² 值
            summary.slope = slope; // 斜率 (µA/mV = mS)
        } else {
            // 统计峰值类型（仅对非电阻情况）
            peaks.forEach(peak => {
                summary.peakTypes[peak.type] = (summary.peakTypes[peak.type] || 0) + 1;
                summary.confidence += peak.confidence;
            });

            summary.confidence = peaks.length > 0 ? summary.confidence / peaks.length : 0;
        }

        return summary;
    }

    /**
     * 检测固定电阻模式（Dummy Cell）
     * @param {Array} voltage - 电压数据 (单位: mV)
     * @param {Array} current - 电流数据 (单位: µA)
     * @returns {Object} { isResistor: boolean, resistance: number, r2: number, slope: number }
     * @private
     */
    _detectFixedResistorPattern(voltage, current) {
        // 默认返回值（非电阻）
        const defaultResult = {
            isResistor: false,
            resistance: null,
            r2: 0,
            slope: 0
        };

        if (voltage.length < 5 || current.length < 5) {
            return defaultResult;
        }

        // 使用线性拟合 (I = slope * V + intercept)
        const linearFit = this.polynomialFit(voltage, current, 1);

        // 检查拟合结果有效性
        if (!linearFit.coefficients || linearFit.coefficients.length < 2) {
            return defaultResult;
        }

        const slope = linearFit.coefficients[1]; // dI/dV (单位: µA/mV = mS)
        const r2 = linearFit.r2 || 0;

        // 判定标准：R² > 0.99 且 abs(slope) > 1e-10
        if (r2 <= 0.99 || Math.abs(slope) <= 1e-10 || !isFinite(slope)) {
            return defaultResult;
        }

        // 计算电阻值
        // 斜率 k = dI/dV (单位: µA/mV = mS)
        // 电导 G = k (mS)
        // 电阻 R = 1000 / k (单位: Ω)
        const resistance = 1000 / Math.abs(slope);

        // 判定为固定电阻
        return {
            isResistor: true,
            resistance: resistance, // 单位：Ω
            r2: r2, // R² 值
            slope: slope // 斜率 (µA/mV = mS)
        };
    }

    /**
     * 计算基线
     * @param {Array} x - X轴数据（电压）
     * @param {Array} y - Y轴数据（电流）
     * @param {Object} options - 选项 {mode: 'linear'|'polynomial', degree: 2}
     * @returns {Array} 基线数据
     */
    calculateBaseline(x, y, options = {}) {
        const mode = options.mode || 'linear';
        const degree = options.degree || 2;

        if (x.length !== y.length || x.length < 2) {
            return [];
        }

        if (mode === 'linear') {
            // 线性基线：首尾相连
            const firstY = y[0];
            const lastY = y[y.length - 1];
            const baseline = [];
            
            for (let i = 0; i < x.length; i++) {
                const t = i / (x.length - 1); // 归一化位置 (0 到 1)
                baseline.push(firstY + (lastY - firstY) * t);
            }
            
            return baseline;
        } else if (mode === 'polynomial') {
            // 多项式拟合基线
            const fit = this.polynomialFit(x, y, degree);
            return fit.fittedY || [];
        }

        return [];
    }

    /**
     * 计算一阶导数 (dI/dV)
     * @param {Array} x - X轴数据（电压）
     * @param {Array} y - Y轴数据（电流）
     * @returns {Array} 导数数据
     */
    calculateDerivative(x, y) {
        if (x.length !== y.length || x.length < 2) {
            return [];
        }

        const derivative = [];
        
        // 第一个点：前向差分
        if (x.length > 1) {
            derivative.push((y[1] - y[0]) / (x[1] - x[0]));
        }

        // 中间点：中心差分
        for (let i = 1; i < x.length - 1; i++) {
            const dx = x[i + 1] - x[i - 1];
            const dy = y[i + 1] - y[i - 1];
            derivative.push(dy / dx);
        }

        // 最后一个点：后向差分
        if (x.length > 1) {
            const lastIdx = x.length - 1;
            derivative.push((y[lastIdx] - y[lastIdx - 1]) / (x[lastIdx] - x[lastIdx - 1]));
        }

        return derivative;
    }

    /**
     * 计算 Tafel 数据 (log10(|Current|) vs Voltage)
     * @param {Array} x - X轴数据（电压）
     * @param {Array} y - Y轴数据（电流）
     * @returns {Object} {voltage, logCurrent} - 过滤后的数据
     */
    calculateTafel(x, y) {
        if (x.length !== y.length) {
            return { voltage: [], logCurrent: [] };
        }

        const voltage = [];
        const logCurrent = [];

        for (let i = 0; i < y.length; i++) {
            const absCurrent = Math.abs(y[i]);
            // 过滤掉0或负值（实际上绝对值已经处理，但确保不为0）
            if (absCurrent > 0 && !isNaN(absCurrent) && isFinite(absCurrent)) {
                voltage.push(x[i]);
                logCurrent.push(Math.log10(absCurrent));
            }
        }

        return { voltage, logCurrent };
    }

    /**
     * 使用梯形法则计算曲线下的面积（电荷量）
     * @param {Array} x - X轴数据（电压）
     * @param {Array} y - Y轴数据（电流）
     * @returns {number} 积分值（面积）
     */
    calculateIntegration(x, y) {
        if (x.length !== y.length || x.length < 2) {
            return 0;
        }

        let area = 0;

        for (let i = 0; i < x.length - 1; i++) {
            const dx = x[i + 1] - x[i];
            const avgY = (y[i] + y[i + 1]) / 2;
            area += avgY * dx;
        }

        return area;
    }
}

// 创建全局分析器实例
const analyzer = new ElectrochemicalAnalyzer();
// 暴露到 window 对象，供其他脚本使用
window.ElectrochemicalAnalyzer = ElectrochemicalAnalyzer;
window.analyzer = analyzer;