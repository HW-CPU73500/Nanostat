/**
 * NanoStat 高级数据可视化模块
 * 使用 Plotly 提供专业级的图表
 */

class AdvancedVisualizer {
    constructor() {
        this.currentLayout = null;
        this.plotColors = {
            voltage: '#3498db',    // 蓝色
            current: '#e74c3c',    // 红色
            peaks: '#2ecc71',      // 绿色
            fit: '#f39c12'         // 橙色
        };
    }

    /**
     * 创建增强的 I-V 曲线图
     */
    plotEnhancedIV(voltage, current, peaks = null) {
        const traces = [];

        // 主曲线
        traces.push({
            x: voltage,
            y: current,
            name: '电压-电流曲线',
            mode: 'lines+markers',
            type: 'scatter',
            line: { color: this.plotColors.current, width: 2 },
            marker: { size: 4, opacity: 0.6 }
        });

        // 添加峰值标注（支持两种峰值格式：{indices,voltages,currents} 或 [{index,voltage,current}, ...]）
        if (peaks) {
            let peakIndices = [];
            let peakVoltages = [];
            let peakCurrents = [];

            if (Array.isArray(peaks)) {
                peakIndices = peaks.map(p => p.index);
                peakVoltages = peaks.map(p => p.voltage);
                peakCurrents = peaks.map(p => p.current);
            } else if (typeof peaks === 'object' && peaks !== null) {
                peakIndices = peaks.indices || [];
                peakVoltages = peaks.voltages || [];
                peakCurrents = peaks.currents || [];
            }

            if (peakIndices.length > 0) {
                traces.push({
                    x: peakVoltages,
                    y: peakCurrents,
                    name: '检测到的峰值',
                    mode: 'markers+text',
                    type: 'scatter',
                    marker: { size: 10, color: this.plotColors.peaks, symbol: 'star' },
                    text: peakIndices.map((_, idx) => `P${idx + 1}`),
                    textposition: 'top center',
                    textfont: { size: 12, color: this.plotColors.peaks }
                });
            }
        }

        const layout = {
            title: {
                text: '循环伏安法 - 电流 vs 电压',
                font: { size: 16, color: '#2c3e50' }
            },
            xaxis: {
                title: '电位 (mV)',
                gridwidth: 1,
                showgrid: true
            },
            yaxis: {
                title: '电流 (µA)',
                gridwidth: 1,
                showgrid: true
            },
            hovermode: 'closest',
            margin: { l: 70, r: 50, b: 70, t: 80, pad: 10 },
            plot_bgcolor: '#f8f9fa',
            paper_bgcolor: 'white',
            font: { family: 'Arial, sans-serif', size: 12 }
        };

        Plotly.newPlot('plotly-IV', traces, layout, { responsive: true, scrollZoom: true });
    }

    /**
     * 创建 I-t 曲线（含电压双轴）
     */
    plotIVersusTime(time, current, voltage) {
        const traces = [
            {
                x: time,
                y: current,
                name: '电流',
                yaxis: 'y1',
                mode: 'lines',
                type: 'scatter',
                line: { color: this.plotColors.current, width: 2 },
                fill: 'tozeroy',
                fillcolor: 'rgba(231, 76, 60, 0.2)'
            },
            {
                x: time,
                y: voltage,
                name: '电压',
                yaxis: 'y2',
                mode: 'lines',
                type: 'scatter',
                line: { color: this.plotColors.voltage, width: 2, dash: 'dash' }
            }
        ];

        const layout = {
            title: {
                text: '电流 & 电压 vs 时间',
                font: { size: 16, color: '#2c3e50' }
            },
            xaxis: {
                title: '时间 (ms)',
                gridwidth: 1,
                showgrid: true
            },
            yaxis: {
                title: '电流 (µA)',
                titlefont: { color: this.plotColors.current },
                tickfont: { color: this.plotColors.current }
            },
            yaxis2: {
                title: '电压 (mV)',
                titlefont: { color: this.plotColors.voltage },
                tickfont: { color: this.plotColors.voltage },
                overlaying: 'y',
                side: 'right'
            },
            hovermode: 'x unified',
            margin: { l: 70, r: 70, b: 70, t: 80, pad: 10 },
            plot_bgcolor: '#f8f9fa',
            paper_bgcolor: 'white',
            font: { family: 'Arial, sans-serif', size: 12 }
        };

        Plotly.newPlot('plotly-IvsTime', traces, layout, { responsive: true, scrollZoom: true });
    }

    /**
     * 绘制平滑对比图
     */
    plotSmoothingComparison(voltage, currentRaw, currentSmoothed) {
        const traces = [
            {
                x: voltage,
                y: currentRaw,
                name: '原始数据',
                mode: 'markers',
                type: 'scatter',
                marker: { size: 4, color: '#95a5a6', opacity: 0.5 },
                hovertemplate: '<b>原始</b><br>V: %{x:.2f} mV<br>I: %{y:.4f} µA<extra></extra>'
            },
            {
                x: voltage,
                y: currentSmoothed,
                name: '平滑数据 (Savitzky-Golay)',
                mode: 'lines',
                type: 'scatter',
                line: { color: this.plotColors.current, width: 2 },
                hovertemplate: '<b>平滑</b><br>V: %{x:.2f} mV<br>I: %{y:.4f} µA<extra></extra>'
            }
        ];

        const layout = {
            title: '数据平滑对比',
            xaxis: { title: '电压 (mV)' },
            yaxis: { title: '电流 (µA)' },
            hovermode: 'closest',
            margin: { l: 60, r: 50, b: 60, t: 70, pad: 10 }
        };

        Plotly.newPlot('plotly-smooth', traces, layout, { responsive: true });
    }

    /**
     * 绘制拟合曲线
     */
    plotPolynomialFit(voltage, current, fitData) {
        const traces = [
            {
                x: voltage,
                y: current,
                name: '实验数据',
                mode: 'markers',
                type: 'scatter',
                marker: { size: 6, color: '#3498db', opacity: 0.7 }
            },
            {
                x: voltage,
                y: fitData.fittedY,
                name: `多项式拟合 (R² = ${fitData.r2.toFixed(4)})`,
                mode: 'lines',
                type: 'scatter',
                line: { color: this.plotColors.fit, width: 3, dash: 'dash' }
            }
        ];

        const layout = {
            title: '多项式曲线拟合',
            xaxis: { title: '电压 (mV)' },
            yaxis: { title: '电流 (µA)' },
            hovermode: 'closest',
            margin: { l: 60, r: 50, b: 60, t: 70, pad: 10 },
            annotations: [
                {
                    text: `R² = ${fitData.r2.toFixed(4)}<br>拟合质量: ${this._getFitQuality(fitData.r2)}`,
                    xref: 'paper', yref: 'paper',
                    x: 0.02, y: 0.98,
                    showarrow: false,
                    bgcolor: 'rgba(255, 255, 255, 0.8)',
                    bordercolor: this.plotColors.fit,
                    borderwidth: 2,
                    borderpad: 10,
                    font: { size: 12 }
                }
            ]
        };

        Plotly.newPlot('plotly-fit', traces, layout, { responsive: true });
    }

    /**
     * 绘制峰值分析图
     */
    plotPeakAnalysis(voltage, current, peakData) {
        // 规范化峰数据，支持两种输入形式：
        // 1) {indices:[], voltages:[], currents:[]}  2) [{index, voltage, current}, ...]
        let indices = [];
        let voltages = [];
        let currents = [];

        if (Array.isArray(peakData)) {
            indices = peakData.map(p => p.index);
            voltages = peakData.map(p => p.voltage);
            currents = peakData.map(p => p.current);
        } else if (peakData && typeof peakData === 'object') {
            indices = peakData.indices || [];
            voltages = peakData.voltages || [];
            currents = peakData.currents || [];
        }

        const traces = [
            {
                x: voltage,
                y: current,
                name: '曲线',
                fill: 'tozeroy',
                fillcolor: 'rgba(52, 152, 219, 0.2)',
                line: { color: this.plotColors.current, width: 2 },
                type: 'scatter'
            }
        ];

        if (indices.length > 0) {
            traces.push({
                x: voltages,
                y: currents,
                name: '检测到的峰值',
                mode: 'markers+text',
                type: 'scatter',
                marker: {
                    size: 12,
                    color: this.plotColors.peaks,
                    symbol: 'diamond',
                    line: { color: 'white', width: 2 }
                },
                text: indices.map((_, i) => `P${i + 1}`),
                textposition: 'top center',
                textfont: { size: 11, color: this.plotColors.peaks }
            });
        }

        const layout = {
            title: `峰值检测分析 (检测到 ${indices.length} 个峰值)`,
            xaxis: { title: '电压 (mV)' },
            yaxis: { title: '电流 (µA)' },
            hovermode: 'closest',
            margin: { l: 60, r: 50, b: 60, t: 70, pad: 10 },
            plot_bgcolor: '#f8f9fa'
        };

        Plotly.newPlot('plotly-peaks', traces, layout, { responsive: true });
    }

    /**
     * 获取拟合质量等级
     * @private
     */
    _getFitQuality(r2) {
        if (r2 > 0.99) return '极好';
        if (r2 > 0.95) return '优秀';
        if (r2 > 0.90) return '良好';
        if (r2 > 0.85) return '一般';
        return '较差';
    }

    /**
     * 绘制智能分析图表
     */
    plotSmartAnalysis(voltage, current, smartAnalysis) {
        const { peaks, quality } = smartAnalysis;
        
        // 创建综合图表，显示曲线、峰值和质量指标
        const traces = [
            {
                x: voltage,
                y: current,
                name: '实验数据',
                mode: 'lines+markers',
                type: 'scatter',
                line: { color: this.plotColors.current, width: 2 },
                marker: { size: 3, opacity: 0.5 }
            }
        ];

        // 添加智能峰值标注
        if (peaks && peaks.length > 0) {
            // 按峰值类型分组显示
            const peakGroups = {};
            peaks.forEach(peak => {
                const type = peak.type;
                if (!peakGroups[type]) {
                    peakGroups[type] = { voltages: [], currents: [], confidences: [] };
                }
                peakGroups[type].voltages.push(peak.voltage);
                peakGroups[type].currents.push(peak.current);
                peakGroups[type].confidences.push(peak.confidence);
            });

            // 为每种峰值类型创建不同的标记
            Object.entries(peakGroups).forEach(([type, data]) => {
                const color = this._getPeakTypeColor(type);
                const symbol = this._getPeakTypeSymbol(type);
                
                traces.push({
                    x: data.voltages,
                    y: data.currents,
                    name: this._getPeakTypeLabel(type),
                    mode: 'markers+text',
                    type: 'scatter',
                    marker: {
                        size: data.confidences.map(c => 8 + c * 6), // 置信度影响大小
                        color: color,
                        symbol: symbol,
                        line: { color: 'white', width: 1 }
                    },
                    text: data.voltages.map((v, i) => `${this._getPeakTypeShortLabel(type)}${i + 1}`),
                    textposition: 'top center',
                    textfont: { size: 10, color: color },
                    hovertemplate: 
                        '<b>%{text}</b><br>' +
                        '电压: %{x:.2f} mV<br>' +
                        '电流: %{y:.4f} μA<br>' +
                        '置信度: ${(data.confidences[traces.length - 1] * 100).toFixed(0)}%<extra></extra>'
                });
            });
        }

        // 创建布局
        const layout = {
            title: {
                text: `🤖 智能分析结果 (质量: ${this._getQualityGradeText(quality.grade)})`,
                font: { size: 16, color: '#2c3e50' }
            },
            xaxis: {
                title: '电位 (mV)',
                gridwidth: 1,
                showgrid: true
            },
            yaxis: {
                title: '电流 (µA)',
                gridwidth: 1,
                showgrid: true
            },
            hovermode: 'closest',
            margin: { l: 70, r: 50, b: 70, t: 80, pad: 10 },
            plot_bgcolor: '#f8f9fa',
            paper_bgcolor: 'white',
            font: { family: 'Arial, sans-serif', size: 12 },
            annotations: this._createQualityAnnotations(quality)
        };

        Plotly.newPlot('plotly-smart', traces, layout, { responsive: true, scrollZoom: true });
    }

    /**
     * 获取峰值类型的颜色
     * @private
     */
    _getPeakTypeColor(type) {
        if (type.includes('oxidation')) return '#e74c3c'; // 红色
        if (type.includes('reduction')) return '#3498db'; // 蓝色
        if (type.includes('major')) return '#2ecc71'; // 绿色
        if (type.includes('minor')) return '#f39c12'; // 橙色
        return '#95a5a6'; // 灰色
    }

    /**
     * 获取峰值类型的符号
     * @private
     */
    _getPeakTypeSymbol(type) {
        if (type.includes('oxidation')) return 'triangle-up';
        if (type.includes('reduction')) return 'triangle-down';
        if (type.includes('major')) return 'diamond';
        if (type.includes('minor')) return 'circle';
        return 'square';
    }

    /**
     * 获取峰值类型的标签
     * @private
     */
    _getPeakTypeLabel(type) {
        const labelMap = {
            'oxidation_high_voltage': '高电压氧化峰',
            'reduction_high_voltage': '高电压还原峰',
            'oxidation_low_voltage': '低电压氧化峰',
            'reduction_low_voltage': '低电压还原峰',
            'major_oxidation': '主要氧化峰',
            'major_reduction': '主要还原峰',
            'minor_oxidation': '次要氧化峰',
            'minor_reduction': '次要还原峰'
        };
        return labelMap[type] || type;
    }

    /**
     * 获取峰值类型的短标签
     * @private
     */
    _getPeakTypeShortLabel(type) {
        if (type.includes('oxidation')) return 'O';
        if (type.includes('reduction')) return 'R';
        return 'P';
    }

    /**
     * 获取质量等级的文本
     * @private
     */
    _getQualityGradeText(grade) {
        const gradeMap = {
            'excellent': '优秀',
            'good': '良好',
            'fair': '一般',
            'poor': '较差',
            'very_poor': '很差'
        };
        return gradeMap[grade] || grade;
    }

    /**
     * 创建质量注解
     * @private
     */
    _createQualityAnnotations(quality) {
        const annotations = [];
        
        // 添加质量评分注解
        annotations.push({
            text: `质量评分: ${(quality.score * 100).toFixed(1)}%<br>信噪比: ${quality.metrics.signalToNoise.toFixed(2)}`,
            xref: 'paper', yref: 'paper',
            x: 0.02, y: 0.98,
            showarrow: false,
            bgcolor: 'rgba(255, 255, 255, 0.9)',
            bordercolor: this._getQualityColor(quality.grade),
            borderwidth: 2,
            borderpad: 10,
            font: { size: 11 }
        });

        return annotations;
    }

    /**
     * 获取质量等级的颜色
     * @private
     */
    _getQualityColor(grade) {
        switch (grade) {
            case 'excellent': return '#2ecc71';
            case 'good': return '#27ae60';
            case 'fair': return '#f39c12';
            case 'poor': return '#e74c3c';
            case 'very_poor': return '#c0392b';
            default: return '#95a5a6';
        }
    }

    /**
     * 绘制多实验对比图
     * @param {Array} experimentsList - 实验对象列表 [{voltage, current, label}, ...]
     */
    plotComparison(experimentsList) {
        if (!Array.isArray(experimentsList) || experimentsList.length === 0) {
            console.warn('实验列表为空');
            return;
        }

        const traces = [];
        const colors = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#34495e'];

        experimentsList.forEach((exp, idx) => {
            const voltage = exp.voltage || [];
            const current = exp.current || [];
            const label = exp.label || exp.mode || `实验 ${idx + 1}`;
            const color = colors[idx % colors.length];

            traces.push({
                x: voltage,
                y: current,
                name: label,
                mode: 'lines+markers',
                type: 'scatter',
                line: { color: color, width: 2 },
                marker: { size: 3, opacity: 0.6 }
            });
        });

        const layout = {
            title: {
                text: '多实验对比 - I-V 曲线',
                font: { size: 16, color: '#2c3e50' }
            },
            xaxis: {
                title: '电位 (mV)',
                gridwidth: 1,
                showgrid: true
            },
            yaxis: {
                title: '电流 (µA)',
                gridwidth: 1,
                showgrid: true
            },
            hovermode: 'closest',
            margin: { l: 70, r: 50, b: 70, t: 80, pad: 10 },
            plot_bgcolor: '#f8f9fa',
            paper_bgcolor: 'white',
            font: { family: 'Arial, sans-serif', size: 12 },
            legend: {
                x: 1.02,
                y: 1,
                xanchor: 'left',
                yanchor: 'top'
            }
        };

        Plotly.newPlot('plotly-comparison', traces, layout, { responsive: true, scrollZoom: true });
    }

    /**
     * 绘制 Tafel 曲线
     * @param {Array} voltage - 电压数据
     * @param {Array} logCurrent - log10(|电流|) 数据
     */
    plotTafel(voltage, logCurrent) {
        const traces = [{
            x: voltage,
            y: logCurrent,
            name: 'Tafel 曲线',
            mode: 'lines+markers',
            type: 'scatter',
            line: { color: this.plotColors.current, width: 2 },
            marker: { size: 4, opacity: 0.7 }
        }];

        const layout = {
            title: {
                text: 'Tafel 图 - log₁₀(|I|) vs 电压',
                font: { size: 16, color: '#2c3e50' }
            },
            xaxis: {
                title: '电位 (mV)',
                gridwidth: 1,
                showgrid: true
            },
            yaxis: {
                title: 'log₁₀(|电流|)',
                gridwidth: 1,
                showgrid: true
            },
            hovermode: 'closest',
            margin: { l: 70, r: 50, b: 70, t: 80, pad: 10 },
            plot_bgcolor: '#f8f9fa',
            paper_bgcolor: 'white',
            font: { family: 'Arial, sans-serif', size: 12 }
        };

        Plotly.newPlot('plotly-tafel', traces, layout, { responsive: true, scrollZoom: true });
    }

    /**
     * 绘制一阶导数图
     * @param {Array} voltage - 电压数据
     * @param {Array} derivative - 导数数据 (dI/dV)
     */
    plotDerivative(voltage, derivative) {
        const traces = [{
            x: voltage,
            y: derivative,
            name: '一阶导数 (dI/dV)',
            mode: 'lines+markers',
            type: 'scatter',
            line: { color: this.plotColors.fit, width: 2 },
            marker: { size: 4, opacity: 0.7 },
            fill: 'tozeroy',
            fillcolor: 'rgba(243, 156, 18, 0.2)'
        }];

        const layout = {
            title: {
                text: '一阶导数分析 - dI/dV vs 电压',
                font: { size: 16, color: '#2c3e50' }
            },
            xaxis: {
                title: '电位 (mV)',
                gridwidth: 1,
                showgrid: true
            },
            yaxis: {
                title: 'dI/dV (µA/mV)',
                gridwidth: 1,
                showgrid: true
            },
            hovermode: 'closest',
            margin: { l: 70, r: 50, b: 70, t: 80, pad: 10 },
            plot_bgcolor: '#f8f9fa',
            paper_bgcolor: 'white',
            font: { family: 'Arial, sans-serif', size: 12 }
        };

        Plotly.newPlot('plotly-derivative', traces, layout, { responsive: true, scrollZoom: true });
    }

    /**
     * 绘制基线校正图
     * @param {Array} voltage - 电压数据
     * @param {Array} rawCurrent - 原始电流数据
     * @param {Array} baseline - 基线数据
     * @param {Array} correctedCurrent - 校正后的电流数据
     */
    plotBaselineCorrection(voltage, rawCurrent, baseline, correctedCurrent) {
        const traces = [
            {
                x: voltage,
                y: rawCurrent,
                name: '原始数据',
                mode: 'lines+markers',
                type: 'scatter',
                line: { color: '#95a5a6', width: 2, dash: 'dot' },
                marker: { size: 3, opacity: 0.5 }
            },
            {
                x: voltage,
                y: baseline,
                name: '基线',
                mode: 'lines',
                type: 'scatter',
                line: { color: this.plotColors.fit, width: 2, dash: 'dash' }
            },
            {
                x: voltage,
                y: correctedCurrent,
                name: '校正后数据',
                mode: 'lines+markers',
                type: 'scatter',
                line: { color: this.plotColors.current, width: 2 },
                marker: { size: 3, opacity: 0.6 }
            }
        ];

        const layout = {
            title: {
                text: '基线校正 - 原始数据 vs 基线 vs 校正后',
                font: { size: 16, color: '#2c3e50' }
            },
            xaxis: {
                title: '电位 (mV)',
                gridwidth: 1,
                showgrid: true
            },
            yaxis: {
                title: '电流 (µA)',
                gridwidth: 1,
                showgrid: true
            },
            hovermode: 'closest',
            margin: { l: 70, r: 50, b: 70, t: 80, pad: 10 },
            plot_bgcolor: '#f8f9fa',
            paper_bgcolor: 'white',
            font: { family: 'Arial, sans-serif', size: 12 },
            legend: {
                x: 1.02,
                y: 1,
                xanchor: 'left',
                yanchor: 'top'
            }
        };

        Plotly.newPlot('plotly-baseline', traces, layout, { responsive: true, scrollZoom: true });
    }

    /**
     * 清空图表
     */
    clearAll() {
        const containers = ['plotly-IV', 'plotly-IvsTime', 'plotly-smooth', 'plotly-fit', 'plotly-peaks', 'plotly-smart', 
                          'plotly-comparison', 'plotly-tafel', 'plotly-derivative', 'plotly-baseline'];
        containers.forEach(id => {
            const el = document.getElementById(id);
            if (el) Plotly.purge(id);
        });
    }
}

// 创建全局可视化实例
const visualizer = new AdvancedVisualizer();
// 暴露到 window 对象，供其他脚本使用
window.AdvancedVisualizer = AdvancedVisualizer;
window.visualizer = visualizer;