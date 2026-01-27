{/* <button onclick= "window.location.href = '/wifi_manager.html'"> Wifi Setup </button> */ }

// 使用新的架构管理扫描模式
async function on_Button_1_pressed() {
  await executeScanCommand('CV', 'button1pressed');
}

async function on_Button_2_pressed() {
  await executeScanCommand('NPV', 'button2pressed');
}

async function on_Button_3_pressed() {
  await executeScanCommand('SWV', 'button3pressed');
}

async function on_Button_4_pressed() {
  await executeScanCommand('CA', 'button4pressed');
}

async function on_Button_5_pressed() {
  await executeScanCommand('DC', 'button5pressed');
}

async function on_Button_6_pressed() {
  await executeScanCommand('IV', 'button6pressed');
}

async function on_Button_7_pressed() {
  await executeScanCommand('Cal', 'button7pressed');
}

async function on_Button_8_pressed() {
  await executeScanCommand('Misc', 'button8pressed');
}

async function on_Button_11_pressed() {
  await executeScanCommand('DPV', 'button11pressed');
}

// 统一的扫描命令执行函数
async function executeScanCommand(mode, endpoint) {
  try {
    // 使用新的扫描控制器
    if (window.scanController) {
      await window.scanController.executeScan(mode);
    } else {
      // 降级到旧的实现
      console.warn('ScanController not available, using legacy implementation');
      await legacyExecuteScan(mode, endpoint);
    }
  } catch (error) {
    console.error(`Failed to execute ${mode} scan:`, error);
    if (window.nanoStatApp) {
      window.nanoStatApp.showNotification(`Failed to start ${mode} scan: ${error.message}`, 'danger');
    } else {
      alert(`Failed to start ${mode} scan: ${error.message}`);
    }
  }
}

// 遗留实现（向后兼容）
async function legacyExecuteScan(mode, endpoint) {
  // 设置扫描模式
  if (window.nanoStatApp) {
    window.nanoStatApp.setScanMode(mode);
  } else {
    window.currentScanMode = mode;
    document.getElementById('sweep_mode_id').innerHTML = `<span style="color:blue">${mode}</span>`;
  }

  // 发送HTTP请求
  const response = await fetch(`/${endpoint}`, {
    method: 'PUT',
    body: JSON.stringify({ on: true }),
    headers: { 'Content-Type': 'application/json' }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  console.log(`${mode} scan command sent successfully`);
}

