/**
 * NanoStat 应用状态管理器
 * 统一管理应用状态，避免全局变量污染
 */
class NanoStatApp {
    constructor() {
        this.state = {
            currentScanMode: 'Unknown',
            isScanning: false,
            experiments: [],
            currentExperiment: null,
            websocket: null,
            isConnected: false
        };

        this.listeners = {};
        this.init();
    }

    init() {
        this.loadState();
        this.setupEventListeners();
    }

    // 状态管理
    setState(updates) {
        const prevState = { ...this.state };
        this.state = { ...this.state, ...updates };
        this.saveState();
        this.notifyListeners(prevState);
    }

    getState() {
        return { ...this.state };
    }

    subscribe(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    notifyListeners(prevState) {
        Object.keys(this.listeners).forEach(event => {
            if (prevState[event] !== this.state[event]) {
                this.listeners[event].forEach(callback => callback(this.state[event], prevState[event]));
            }
        });
    }

    // 持久化状态
    saveState() {
        try {
            localStorage.setItem('nanostat_app_state', JSON.stringify({
                currentScanMode: this.state.currentScanMode,
                experiments: this.state.experiments
            }));
        } catch (e) {
            console.warn('Failed to save app state:', e);
        }
    }

    loadState() {
        try {
            const saved = localStorage.getItem('nanostat_app_state');
            if (saved) {
                const parsed = JSON.parse(saved);
                this.state = { ...this.state, ...parsed };
            }
        } catch (e) {
            console.warn('Failed to load app state:', e);
        }
    }

    // 扫描模式管理
    setScanMode(mode) {
        this.setState({ currentScanMode: mode });
        this.updateScanModeDisplay();
    }

    updateScanModeDisplay() {
        const element = document.getElementById('sweep_mode_id');
        if (element) {
            const mode = this.state.currentScanMode;
            const status = this.state.isScanning ? 'SWEEPING' : 'IDLE';
            const color = this.state.isScanning ? 'red' : 'green';
            element.innerHTML = `<span style="color:${color}">${mode}: ${status}</span>`;
        }
    }

    // WebSocket 管理
    setWebSocketConnection(ws, connected) {
        this.state.websocket = ws;
        this.state.isConnected = connected;
        this.notifyListeners('websocket', { ws, connected });
    }

    // 实验数据管理
    addExperiment(experiment) {
        const experiments = [...this.state.experiments, experiment];
        this.setState({ experiments, currentExperiment: experiment });
    }

    // 事件监听器设置
    setupEventListeners() {
        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.setState({ isScanning: false });
            }
        });

        // 页面卸载前保存状态
        window.addEventListener('beforeunload', () => {
            this.saveState();
        });
    }

    // 工具方法
    showNotification(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `alert alert-${type} alert-dismissible fade show`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
            max-width: 400px;
        `;
        notification.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;

        document.body.appendChild(notification);

        if (duration > 0) {
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, duration);
        }

        return notification;
    }

    // 异步操作包装器
    async asyncOperation(operation, options = {}) {
        const {
            loadingMessage = 'Processing...',
            successMessage = 'Operation completed',
            errorMessage = 'Operation failed',
            showLoading = true,
            showSuccess = true,
            showError = true
        } = options;

        try {
            if (showLoading) {
                this.showNotification(loadingMessage, 'info', 0);
            }

            const result = await operation();

            if (showSuccess) {
                this.showNotification(successMessage, 'success');
            }

            return result;
        } catch (error) {
            console.error('Async operation failed:', error);

            if (showError) {
                this.showNotification(`${errorMessage}: ${error.message}`, 'danger');
            }

            throw error;
        }
    }
}

// 创建全局应用实例
window.nanoStatApp = new NanoStatApp();