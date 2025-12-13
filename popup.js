// popup.js - Configuration and status management

document.addEventListener('DOMContentLoaded', async () => {
    const apiKeyInput = document.getElementById('apiKey');
    const saveBtn = document.getElementById('saveBtn');
    const statusDiv = document.getElementById('status');
    const voiceEnabledCheckbox = document.getElementById('voiceEnabled');

    // Load saved settings
    const result = await chrome.storage.sync.get(['geminiApiKey', 'voiceEnabled']);
    
    if (result.geminiApiKey) {
        apiKeyInput.value = result.geminiApiKey;
    }
    
    if (result.voiceEnabled !== undefined) {
        voiceEnabledCheckbox.checked = result.voiceEnabled;
    }

    // Save settings
    saveBtn.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        const voiceEnabled = voiceEnabledCheckbox.checked;

        if (!apiKey) {
            showStatus('Please enter a Gemini API key', 'error');
            return;
        }

        try {
            await chrome.storage.sync.set({
                geminiApiKey: apiKey,
                voiceEnabled: voiceEnabled
            });

            // Notify content script to reload settings
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab) {
                chrome.tabs.sendMessage(tab.id, {
                    action: 'reloadSettings',
                    apiKey: apiKey,
                    voiceEnabled: voiceEnabled
                });
            }

            showStatus('Settings saved successfully!', 'success');
            
            // Clear status after 2 seconds
            setTimeout(() => {
                statusDiv.textContent = '';
                statusDiv.className = '';
            }, 2000);
        } catch (error) {
            console.error('Error saving settings:', error);
            showStatus('Error saving settings: ' + error.message, 'error');
        }
    });

    // Check current status
    checkStatus();
});

function showStatus(message, type) {
    const statusDiv = document.getElementById('status');
    statusDiv.textContent = message;
    statusDiv.className = `status-${type}`;
}

async function checkStatus() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
        try {
            const response = await chrome.tabs.sendMessage(tab.id, { action: 'getStatus' });
            if (response && response.listening) {
                showStatus('✅ Listening for voice commands', 'success');
            } else {
                showStatus('⚠️ Voice recognition not active', 'info');
            }
        } catch (error) {
            // Content script might not be ready
            showStatus('Ready to configure', 'info');
        }
    }
}
