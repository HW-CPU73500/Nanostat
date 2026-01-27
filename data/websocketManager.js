/**
 * NanoStat WebSocket 管理器
 * 统一管理WebSocket连接和数据处理
 */
class WebSocketManager {
    constructor(url) {
        this.url = url;
        this.ws = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 2000;
        this.messageHandlers = new Map();
        this.isConnected = false;
        this.dataBuffers = {
            amps: [],
            volts: [],
            time: []
        };
        this.expectingBinaryData = false;
        this.binaryDataStage = 0; // 0: amps, 1: volts, 2: time

        this.setupDefaultHandlers();
        // ✅ 修复：延迟连接，确保其他模块已加载
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.connect());
        } else {
            // 延迟100ms确保 appManager 已初始化
            setTimeout(() => this.connect(), 100);
        }
    }

    connect() {
        try {
            this.ws = new WebSocket(this.url);
            this.ws.onopen = this.onOpen.bind(this);
            this.ws.onmessage = this.onMessage.bind(this);
            this.ws.onclose = this.onClose.bind(this);
            this.ws.onerror = this.onError.bind(this);
        } catch (error) {
            console.error('WebSocket connection failed:', error);
            this.scheduleReconnect();
        }
    }

    onOpen(event) {
        console.log('WebSocket connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        window.nanoStatApp.setWebSocketConnection(this.ws, true);

        // 发送初始化消息
        this.send({ type: 'init', timestamp: Date.now() });
    }

    onMessage(event) {
        try {
            if (typeof event.data === 'object') {
                this.handleBinaryData(event.data);
            } else {
                const message = JSON.parse(event.data);
                this.handleJSONMessage(message);
            }
        } catch (error) {
            console.error('Failed to process WebSocket message:', error);
        }
    }

    onClose(event) {
        console.log('WebSocket disconnected:', event.code, event.reason);
        this.isConnected = false;
        window.nanoStatApp.setWebSocketConnection(null, false);

        if (!event.wasClean) {
            this.scheduleReconnect();
        }
    }

    onError(error) {
        console.error('WebSocket error:', error);
    }

    scheduleReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

            console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

            setTimeout(() => {
                this.connect();
            }, delay);
        } else {
            console.error('Max reconnection attempts reached');
            window.nanoStatApp.showNotification('Connection lost. Please refresh the page.', 'danger', 0);
        }
    }

    handleBinaryData(arrayBuffer) {
        // ✅ 修复：验证数据包大小合理性
        if (arrayBuffer.byteLength === 0) {
            console.warn('Received empty binary data packet');
            return;
        }
        
        const view = new DataView(arrayBuffer);
        
        // ✅ 修复：验证数据长度一致性
        let expectedLength = 0;
        switch (this.binaryDataStage) {
            case 0: // Amps - 第一个包，无法验证
                expectedLength = 0;
                break;
            case 1: // Volts - 应该与 Amps 长度一致
                expectedLength = this.dataBuffers.amps.length || 0;
                break;
            case 2: // Time - 应该与 Amps 长度一致
                expectedLength = this.dataBuffers.amps.length || 0;
                break;
        }

        switch (this.binaryDataStage) {
            case 0: // Amps array
                this.dataBuffers.amps = this.parseFloat32Array(view);
                this.binaryDataStage = 1;
                break;
            case 1: // Volts array
                this.dataBuffers.volts = this.parseInt16Array(view);
                // ✅ 验证长度一致性
                if (expectedLength > 0 && this.dataBuffers.volts.length !== expectedLength) {
                    console.warn('Volts array length mismatch:', 
                        this.dataBuffers.volts.length, 'vs', expectedLength);
                }
                this.binaryDataStage = 2;
                break;
            case 2: // Time array
                this.dataBuffers.time = this.parseFloat32Array(view);
                // ✅ 验证长度一致性
                if (expectedLength > 0 && this.dataBuffers.time.length !== expectedLength) {
                    console.warn('Time array length mismatch:', 
                        this.dataBuffers.time.length, 'vs', expectedLength);
                }
                this.binaryDataStage = 0;
                this.onDataComplete();
                break;
        }
    }

    parseFloat32Array(view) {
        const length = view.byteLength / 4;
        const array = [];
        for (let i = 0; i < length; i++) {
            array.push(view.getFloat32(i * 4, true));
        }
        return array;
    }

    parseInt16Array(view) {
        const length = view.byteLength / 2;
        const array = [];
        for (let i = 0; i < length; i++) {
            array.push(view.getInt16(i * 2, true));
        }
        return array;
    }

    onDataComplete() {
        // 触发数据完成事件
        const event = new CustomEvent('scanDataComplete', {
            detail: {
                voltage: this.dataBuffers.volts,
                current: this.dataBuffers.amps,
                time: this.dataBuffers.time,
                scanMode: window.nanoStatApp.getState().currentScanMode
            }
        });
        document.dispatchEvent(event);

        // 重置缓冲区
        this.dataBuffers = { amps: [], volts: [], time: [] };
    }

    handleJSONMessage(message) {
        // ✅ 修复：处理 expect_binary_data 消息
        if (message.expect_binary_data === true) {
            this.expectingBinaryData = true;
            this.binaryDataStage = 0; // 重置状态机
            this.dataBuffers = { amps: [], volts: [], time: [] }; // 清空缓冲区
            console.log('Expecting binary data, resetting state');
        } else if (message.expect_binary_data === false) {
            this.expectingBinaryData = false;
        }
        
        // 处理状态消息
        if (message.is_sweeping !== undefined) {
            window.nanoStatApp.setState({ isScanning: message.is_sweeping });
        }

        // 调用注册的处理器
        const handler = this.messageHandlers.get(message.type);
        if (handler) {
            handler(message);
        }

        // 触发通用消息事件
        const event = new CustomEvent('websocketMessage', { detail: message });
        document.dispatchEvent(event);
    }

    setupDefaultHandlers() {
        // 默认处理器
        this.on('status', (message) => {
            console.log('Device status:', message);
        });

        this.on('error', (message) => {
            console.error('Device error:', message);
            window.nanoStatApp.showNotification(`Device error: ${message.message}`, 'danger');
        });
    }

    // 公共API
    send(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            const data = typeof message === 'string' ? message : JSON.stringify(message);
            this.ws.send(data);
        } else {
            console.warn('WebSocket not connected, message not sent:', message);
        }
    }

    on(type, handler) {
        this.messageHandlers.set(type, handler);
    }

    off(type) {
        this.messageHandlers.delete(type);
    }

    disconnect() {
        if (this.ws) {
            this.ws.close(1000, 'Client disconnect');
        }
    }

    isReady() {
        return this.ws && this.ws.readyState === WebSocket.OPEN;
    }
}

// 创建全局WebSocket管理器实例
window.webSocketManager = new WebSocketManager("ws://" + window.location.hostname + ":81/");