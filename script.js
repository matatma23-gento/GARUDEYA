// Konfigurasi MQTT (Ganti dengan kredensial Anda)
const MQTT_CONFIG = {
    broker: '9de6f1c9134b47a6bad09116087fba1b.s1.eu.hivemq.cloud',  // Ganti dengan broker MQTT Anda
    port: 8884,                     // Port WebSocket
    username: 'telepati',      // Ganti dengan username Anda
    password: 'Mateus23',      // Ganti dengan password Anda
    topicPrefix: 'kompos'          // Prefix untuk semua topic
};

let client;
let logs = [];

// Auto-connect saat halaman dimuat
window.addEventListener('load', function() {
    setTimeout(connectMQTT, 1000);
    
    // Event listener untuk toggle kontrol
    document.getElementById('fanToggle').addEventListener('change', function() {
        controlDevice('fan', this.checked);
    });
    
    document.getElementById('pumpToggle').addEventListener('change', function() {
        controlDevice('pump', this.checked);
    });
});

function updateConnectionStatus(status) {
    const statusElement = document.getElementById('connectionStatus');
    const statusText = document.getElementById('statusText');
    
    statusElement.className = 'connection-status ' + status;
    
    if (status === 'connected') {
        statusText.textContent = 'Terhubung';
    } else if (status === 'disconnected') {
        statusText.textContent = 'Terputus';
    } else {
        statusText.textContent = 'Menghubungkan...';
    }
}

function connectMQTT() {
    updateConnectionStatus('connecting');
    addLog('Menghubungkan....');

    const clientId = 'web_client_' + Math.random().toString(16).substr(2, 8);
    
    client = new Paho.MQTT.Client(MQTT_CONFIG.broker, MQTT_CONFIG.port, '/mqtt', clientId);

    client.onConnectionLost = onConnectionLost;
    client.onMessageArrived = onMessageArrived;

    const connectOptions = {
        onSuccess: onConnect,
        onFailure: onFailure,
        useSSL: MQTT_CONFIG.port === 8884,
        timeout: 10
    };

    if (MQTT_CONFIG.username && MQTT_CONFIG.username !== 'your_username') {
        connectOptions.userName = MQTT_CONFIG.username;
        connectOptions.password = MQTT_CONFIG.password;
    }

    try {
        client.connect(connectOptions);
    } catch (error) {
        addLog('Error koneksi: ' + error.message);
        updateConnectionStatus('disconnected');
    }
}

function onConnect() {
    updateConnectionStatus('connected');
    addLog('Berhasil terhubung ke broker MQTT');
    
    client.subscribe(MQTT_CONFIG.topicPrefix + '/sensor/#');
    client.subscribe(MQTT_CONFIG.topicPrefix + '/status/#');
    addLog('Subscribe ke topik: ' + MQTT_CONFIG.topicPrefix + '/sensor/# dan ' + MQTT_CONFIG.topicPrefix + '/status/#');
}

function onFailure(error) {
    updateConnectionStatus('disconnected');
    addLog('Gagal terhubung: ' + error.errorMessage);
}

function onConnectionLost(responseObject) {
    updateConnectionStatus('disconnected');
    if (responseObject.errorCode !== 0) {
        addLog('Koneksi terputus: ' + responseObject.errorMessage);
    }
}

function onMessageArrived(message) {
    const topic = message.destinationName;
    const payload = message.payloadString;
    
    console.log('Pesan diterima - Topic: ' + topic + ', Payload: ' + payload);

    if (topic.includes('/sensor/temperature')) {
        document.getElementById('temperature').textContent = payload;
        addLog('Suhu update: ' + payload + '°C');
    } else if (topic.includes('/sensor/humidity')) {
        document.getElementById('humidity').textContent = payload;
        addLog('Kelembaban update: ' + payload + '%');
    } else if (topic.includes('/sensor/phase')) {
        updatePhase(payload);
        addLog('Fase berubah menjadi: ' + payload);
    } else if (topic.includes('/sensor/dryweight')) {
        document.getElementById('dryWeight').textContent = payload;
        addLog('Berat Kering update: ' + payload + ' gr');
    } else if (topic.includes('/sensor/wetweight')) {
        document.getElementById('wetWeight').textContent = payload;
        addLog('Berat Basah update: ' + payload + ' gr');
    } else if (topic.includes('/status/fan')) {
        document.getElementById('fanToggle').checked = payload === '1' || payload === 'ON';
    } else if (topic.includes('/status/pump')) {
        document.getElementById('pumpToggle').checked = payload === '1' || payload === 'ON';
    }
}

function updatePhase(phase) {
    const phaseCard = document.getElementById('phaseCard');
    const phaseName = document.getElementById('phaseName');
    const phaseDesc = document.getElementById('phaseDesc');
    
    const phases = {
        'MESOFILIK': {
            desc: 'Fase awal dekomposisi. Mikroorganisme mulai bekerja (20-30°C)',
            active: true
        },
        'TERMOFILIK': {
            desc: 'Proses dekomposisi aktif. Suhu tinggi sedang tumbuh pesat! (30-40°C)',
            active: true
        },
        'PENDINGINAN': {
            desc: 'Suhu menurun. Kompos hampir matang (40-50°C)',
            active: true
        },
        'PEMATANGAN': {
            desc: 'Fase akhir. Kompos siap digunakan (25-35°C)',
            active: true
        }
    };

    const phaseUpper = phase.toUpperCase();
    phaseName.textContent = phaseUpper;
    
    if (phases[phaseUpper]) {
        phaseDesc.textContent = phases[phaseUpper].desc;
        if (phases[phaseUpper].active) {
            phaseCard.classList.remove('inactive');
        } else {
            phaseCard.classList.add('inactive');
        }
    } else {
        phaseDesc.textContent = phase;
    }
}

function controlDevice(device, state) {
    if (!client || !client.isConnected()) {
        alert('Tidak terhubung ke broker MQTT');
        return;
    }

    const topic = MQTT_CONFIG.topicPrefix + '/control/' + device;
    const message = state ? '1' : '0';
    
    const mqttMessage = new Paho.MQTT.Message(message);
    mqttMessage.destinationName = topic;
    mqttMessage.retained = true;
    
    client.send(mqttMessage);
    
    const deviceName = device === 'fan' ? 'Kipas Aerasi' : 'Pompa Air';
    const action = state ? 'NYALA' : 'MATI';
    addLog(deviceName + ' diubah menjadi ' + action);
}

function addLog(message) {
    const now = new Date();
    const timeString = now.getHours().toString().padStart(2, '0') + ':' + 
                     now.getMinutes().toString().padStart(2, '0');
    
    logs.unshift({
        message: message,
        time: timeString
    });
    
    if (logs.length > 50) {
        logs = logs.slice(0, 50);
    }
    
    updateLogDisplay();
}

function updateLogDisplay() {
    const logContainer = document.getElementById('logContainer');
    logContainer.innerHTML = logs.map(log => `
        <div class="log-item">
            <div>${log.message}</div>
            <div class="log-time">${log.time}</div>
        </div>
    `).join('');
}

updateConnectionStatus('disconnected');