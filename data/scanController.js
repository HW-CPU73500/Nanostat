/**
 * NanoStat 扫描控制器
 * 统一管理扫描操作和数据保存
 */
class ScanController {
    constructor() {
        this.isInitialized = false;
        this.init();
    }

    init() {
        if (this.isInitialized) return;

        // 监听扫描数据完成事件
        document.addEventListener('scanDataComplete', this.onScanDataComplete.bind(this));

        // 监听WebSocket消息
        document.addEventListener('websocketMessage', this.onWebSocketMessage.bind(this));

        this.isInitialized = true;
        console.log('ScanController initialized');
    }

    // 扫描模式设置
    setScanMode(mode) {
        window.nanoStatApp.setScanMode(mode);
        console.log('Scan mode set to:', mode);
    }

    // 执行扫描
    async executeScan(mode) {
        if (!window.webSocketManager.isReady()) {
            throw new Error('Device not connected');
        }

        this.setScanMode(mode);

        // 发送扫描命令到设备
        const endpoint = this.getScanEndpoint(mode);
        if (!endpoint) {
            throw new Error(`Unknown scan mode: ${mode}`);
        }

        try {
            const response = await fetch(`/${endpoint}`, {
                method: 'PUT',
                body: JSON.stringify({ on: true }),
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            window.nanoStatApp.showNotification(`Starting ${mode} scan...`, 'info');
        } catch (error) {
            console.error('Failed to start scan:', error);
            throw error;
        }
    }

    getScanEndpoint(mode) {
        const endpoints = {
            'CV': 'button1pressed',
            'NPV': 'button2pressed',
            'DPV': 'button11pressed',
            'SWV': 'button3pressed',
            'CA': 'button4pressed',
            'DC': 'button5pressed',
            'IV': 'button6pressed',
            'Cal': 'button7pressed',
            'Misc': 'button8pressed'
        };
        return endpoints[mode];
    }

    // 处理扫描数据完成
    async onScanDataComplete(event) {
        const { voltage, current, time, scanMode } = event.detail;

        console.log('Scan data received:', {
            points: voltage.length,
            mode: scanMode,
            duration: time.length > 0 ? time[time.length - 1] - time[0] : 0
        });

        // 自动保存数据
        await this.saveScanData(voltage, current, time, scanMode);
    }

    // 保存扫描数据
    async saveScanData(voltage, current, time, scanMode) {
        if (!window.dataManager) {
            console.warn('DataManager not available, skipping auto-save');
            return;
        }

        try {
            await window.nanoStatApp.asyncOperation(async () => {
                // 获取用户输入的实验名称
                const experimentName = await this.promptExperimentName(scanMode);

                // 创建实验记录
                const experiment = window.dataManager.createExperiment(experimentName, scanMode);

                // ✅ 优化：使用数组方式添加数据（更高效）
                window.dataManager.addArrayData(voltage, current, time);

                // 更新应用状态
                window.nanoStatApp.addExperiment(experiment);

                console.log('Scan data saved successfully:', experiment.id);
                return experiment;
            }, {
                loadingMessage: 'Saving scan data...',
                successMessage: 'Scan data saved successfully!',
                errorMessage: 'Failed to save scan data'
            });
        } catch (error) {
            if (error.message !== 'User cancelled') {
                console.error('Error saving scan data:', error);
            }
        }
    }

    // 提示用户输入实验名称
    async promptExperimentName(scanMode) {
        return new Promise((resolve, reject) => {
            const defaultName = `${scanMode}_Scan_${new Date().toLocaleString()}`;

            // 创建自定义弹窗而不是使用浏览器原生prompt
            const modal = this.createNamePromptModal(scanMode, defaultName, resolve, reject);
            document.body.appendChild(modal);

            // 显示模态框
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();

            // 清理函数
            modal.addEventListener('hidden.bs.modal', () => {
                modal.remove();
            });
        });
    }

    createNamePromptModal(scanMode, defaultName, resolve, reject) {
        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.innerHTML = `
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Save Scan Data</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <p>Scan completed: <strong>${scanMode}</strong></p>
                        <div class="mb-3">
                            <label for="experimentName" class="form-label">Experiment Name:</label>
                            <input type="text" class="form-control" id="experimentName" value="${defaultName}">
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary">Save</button>
                    </div>
                </div>
            </div>
        `;

        // 绑定事件
        const input = modal.querySelector('#experimentName');
        const saveBtn = modal.querySelector('.btn-primary');
        const cancelBtn = modal.querySelector('.btn-secondary');

        saveBtn.onclick = () => {
            const name = input.value.trim() || defaultName;
            const modalInstance = bootstrap.Modal.getInstance(modal);
            if (modalInstance) {
                modalInstance.hide();
            }
            resolve(name);
        };

        cancelBtn.onclick = () => {
            const modalInstance = bootstrap.Modal.getInstance(modal);
            if (modalInstance) {
                modalInstance.hide();
            }
            reject(new Error('User cancelled'));
        };

        // 回车键保存
        input.onkeypress = (e) => {
            if (e.key === 'Enter') {
                saveBtn.click();
            }
        };

        return modal;
    }

    // 处理WebSocket消息
    onWebSocketMessage(event) {
        const message = event.detail;

        // 更新扫描状态
        if (message.is_sweeping !== undefined) {
            window.nanoStatApp.setState({ isScanning: message.is_sweeping });
        }
    }

    // 获取扫描状态
    getScanStatus() {
        const state = window.nanoStatApp.getState();
        return {
            mode: state.currentScanMode,
            isScanning: state.isScanning,
            isConnected: state.isConnected
        };
    }
}

// 创建全局扫描控制器实例
window.scanController = new ScanController();