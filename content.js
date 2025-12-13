// Enhanced Voice Commander with Gemini AI Integration
// This extension can read browser data, click any visible item, and understand speech via Gemini

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

// Configuration
let recognition = null;
let isListening = false;
let geminiApiKey = null;

// Initialize extension
async function init() {
    // Load Gemini API key from storage
    const result = await chrome.storage.sync.get(['geminiApiKey', 'voiceEnabled']);
    geminiApiKey = result.geminiApiKey;
    const voiceEnabled = result.voiceEnabled !== false; // Default to true
    
    if (!geminiApiKey) {
        console.warn("Gemini API key not set. Please configure it in the extension popup.");
        showNotification("Please set your Gemini API key in the extension popup", "warning");
    }
    
    // Initialize speech recognition if enabled
    if (voiceEnabled && SpeechRecognition) {
        setupSpeechRecognition();
    } else if (!voiceEnabled) {
        console.log("Voice recognition is disabled");
    } else {
        showNotification("Voice control not supported in this browser.", "error");
    }
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'reloadSettings') {
        geminiApiKey = request.apiKey;
        const voiceEnabled = request.voiceEnabled !== false;
        
        if (voiceEnabled && !isListening && SpeechRecognition) {
            setupSpeechRecognition();
        } else if (!voiceEnabled && isListening && recognition) {
            recognition.stop();
            isListening = false;
        }
        
        sendResponse({ success: true });
    } else if (request.action === 'getStatus') {
        sendResponse({ 
            listening: isListening,
            hasApiKey: !!geminiApiKey
        });
    }
    
    return true; // Keep message channel open for async response
});

// Setup Speech Recognition
function setupSpeechRecognition() {
    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onstart = () => {
        isListening = true;
        console.log("Voice Commander: Listening...");
        showNotification("Listening...", "info");
    };

    recognition.onresult = async (event) => {
        const current = event.resultIndex;
        const transcript = event.results[current][0].transcript.trim();
        console.log("Command heard:", transcript);
        
        showNotification(`Heard: "${transcript}"`, "info");
        
        // Send to Gemini for intelligent understanding
        await processWithGemini(transcript);
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        if (event.error === 'no-speech') {
            // Restart if no speech detected
            setTimeout(() => {
                if (isListening) recognition.start();
            }, 1000);
        }
    };

    recognition.onend = () => {
        isListening = false;
        // Restart listening after a short delay
        setTimeout(() => {
            if (!isListening) {
                recognition.start();
            }
        }, 500);
    };

    // Start listening
    recognition.start();
}

// Collect browser data (DOM structure, visible elements, etc.)
function collectBrowserData() {
    const data = {
        url: window.location.href,
        title: document.title,
        visibleElements: [],
        clickableElements: [],
        inputElements: [],
        textContent: getVisibleText(),
        structure: getPageStructure()
    };

    // Get all visible clickable elements
    const clickableSelectors = [
        'button', 'a', 'input[type="button"]', 'input[type="submit"]',
        '[role="button"]', '[onclick]', '[data-testid]', 'select',
        'input[type="checkbox"]', 'input[type="radio"]'
    ];
    
    clickableSelectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(el => {
            if (isElementVisible(el)) {
                const rect = el.getBoundingClientRect();
                data.clickableElements.push({
                    text: getElementText(el),
                    tag: el.tagName.toLowerCase(),
                    id: el.id,
                    className: el.className,
                    type: el.type || null,
                    role: el.getAttribute('role'),
                    position: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
                    selector: generateSelector(el)
                });
            }
        });
    });

    // Get all input elements
    document.querySelectorAll('input, textarea, select').forEach(el => {
        if (isElementVisible(el)) {
            const rect = el.getBoundingClientRect();
            data.inputElements.push({
                type: el.type || el.tagName.toLowerCase(),
                name: el.name,
                id: el.id,
                placeholder: el.placeholder,
                label: getInputLabel(el),
                value: el.value,
                position: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
                selector: generateSelector(el)
            });
        }
    });

    return data;
}

// Get visible text from the page
function getVisibleText() {
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        {
            acceptNode: (node) => {
                const parent = node.parentElement;
                if (!parent) return NodeFilter.FILTER_REJECT;
                const style = window.getComputedStyle(parent);
                if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
                    return NodeFilter.FILTER_REJECT;
                }
                return node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
            }
        }
    );

    const texts = [];
    let node;
    while (node = walker.nextNode()) {
        const text = node.textContent.trim();
        if (text.length > 0 && text.length < 200) {
            texts.push(text);
        }
    }
    return texts.slice(0, 100); // Limit to first 100 text nodes
}

// Get page structure (headings, sections)
function getPageStructure() {
    const structure = {
        headings: [],
        sections: []
    };

    document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(h => {
        if (isElementVisible(h)) {
            structure.headings.push({
                level: h.tagName,
                text: h.textContent.trim()
            });
        }
    });

    return structure;
}

// Check if element is visible
function isElementVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    
    return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.opacity !== '0' &&
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= window.innerHeight &&
        rect.right <= window.innerWidth
    );
}

// Get text content of an element
function getElementText(element) {
    if (element.value) return element.value.trim();
    if (element.textContent) return element.textContent.trim().substring(0, 100);
    if (element.alt) return element.alt;
    if (element.title) return element.title;
    return '';
}

// Get label for input element
function getInputLabel(element) {
    if (element.labels && element.labels.length > 0) {
        return element.labels[0].textContent.trim();
    }
    
    // Try to find associated label
    if (element.id) {
        const label = document.querySelector(`label[for="${element.id}"]`);
        if (label) return label.textContent.trim();
    }
    
    // Try to find parent label
    const parentLabel = element.closest('label');
    if (parentLabel) return parentLabel.textContent.trim();
    
    return '';
}

// Generate a unique selector for an element
function generateSelector(element) {
    if (element.id) return `#${element.id}`;
    
    let path = [];
    while (element && element.nodeType === Node.ELEMENT_NODE) {
        let selector = element.nodeName.toLowerCase();
        if (element.className) {
            const classes = Array.from(element.classList).join('.');
            if (classes) selector += '.' + classes;
        }
        path.unshift(selector);
        element = element.parentElement;
        if (path.length > 5) break; // Limit depth
    }
    return path.join(' > ');
}

// Process speech with Gemini AI
async function processWithGemini(transcript) {
    if (!geminiApiKey) {
        showNotification("Gemini API key not configured", "error");
        return;
    }

    try {
        // Collect current browser state
        const browserData = collectBrowserData();
        
        // Prepare prompt for Gemini
        const prompt = `You are a browser automation assistant. The user said: "${transcript}"

Current page context:
- URL: ${browserData.url}
- Title: ${browserData.title}
- Visible clickable elements: ${JSON.stringify(browserData.clickableElements.slice(0, 20), null, 2)}
- Input fields: ${JSON.stringify(browserData.inputElements.slice(0, 10), null, 2)}
- Visible text snippets: ${browserData.textContent.slice(0, 30).join(', ')}

Based on the user's speech command and the page context, determine what action to take. Respond with a JSON object in this exact format:
{
  "action": "click" | "fill" | "scroll" | "navigate" | "read" | "wait" | "none",
  "target": "selector or description",
  "value": "value to fill (if action is fill)",
  "direction": "up" | "down" | "left" | "right" (if action is scroll),
  "description": "what you're doing"
}

Examples:
- User says "click login" → {"action": "click", "target": "button with text containing 'login'", "description": "Clicking the login button"}
- User says "fill email as test@example.com" → {"action": "fill", "target": "input field for email", "value": "test@example.com", "description": "Filling email field"}
- User says "scroll down" → {"action": "scroll", "direction": "down", "description": "Scrolling down"}
- User says "what's on this page" → {"action": "read", "description": "Reading page content"}

Respond ONLY with valid JSON, no other text.`;

        showNotification("Processing with Gemini...", "info");

        // Call Gemini API
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${geminiApiKey}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{
                            text: prompt
                        }]
                    }]
                })
            }
        );

        if (!response.ok) {
            throw new Error(`Gemini API error: ${response.statusText}`);
        }

        const data = await response.json();
        
        if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
            throw new Error("Invalid response from Gemini API");
        }

        const geminiResponse = data.candidates[0].content.parts[0].text.trim();
        
        // Extract JSON from response (in case there's extra text)
        let jsonMatch = geminiResponse.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error("No JSON found in Gemini response");
        }

        const action = JSON.parse(jsonMatch[0]);
        console.log("Gemini action:", action);

        // Execute the action
        await executeAction(action, browserData);
        
    } catch (error) {
        console.error("Error processing with Gemini:", error);
        showNotification(`Error: ${error.message}`, "error");
        
        // Fallback to basic command execution
        executeCommand(transcript);
    }
}

// Execute action determined by Gemini
async function executeAction(action, browserData) {
    showNotification(action.description || `Executing: ${action.action}`, "info");

    switch (action.action) {
        case 'click':
            await clickElement(action.target, browserData);
            break;
        case 'fill':
            await fillInput(action.target, action.value, browserData);
            break;
        case 'scroll':
            const amount = 500;
            const direction = action.direction === 'up' ? -amount : amount;
            window.scrollBy({ top: direction, behavior: 'smooth' });
            break;
        case 'read':
            readPageContent(browserData);
            break;
        case 'navigate':
            if (action.target) {
                window.location.href = action.target;
            }
            break;
        default:
            console.log("No action to execute");
    }
}

// Enhanced click function - can click any visible element
async function clickElement(target, browserData) {
    // Try to find element by selector if provided
    if (target.startsWith('#') || target.startsWith('.') || target.includes(' ')) {
        try {
            const element = document.querySelector(target);
            if (element && isElementVisible(element)) {
                element.click();
                showNotification(`Clicked: ${getElementText(element)}`, "success");
                return;
            }
        } catch (e) {
            console.log("Selector not valid, trying text matching");
        }
    }

    // Find by text matching in clickable elements
    const targetLower = target.toLowerCase();
    const matches = browserData.clickableElements.filter(el => {
        const text = el.text.toLowerCase();
        return text.includes(targetLower) || targetLower.includes(text);
    });

    if (matches.length > 0) {
        const bestMatch = matches[0];
        try {
            const element = document.querySelector(bestMatch.selector);
            if (element) {
                // Scroll element into view
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                await new Promise(resolve => setTimeout(resolve, 300));
                
                element.click();
                showNotification(`Clicked: ${bestMatch.text || bestMatch.tag}`, "success");
                return;
            }
        } catch (e) {
            console.error("Error clicking element:", e);
        }
    }

    // Fallback: try to find by any visible text
    const allElements = document.querySelectorAll('*');
    for (let el of allElements) {
        if (isElementVisible(el) && el.textContent) {
            const text = el.textContent.toLowerCase();
            if (text.includes(targetLower) && text.length < 200) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                await new Promise(resolve => setTimeout(resolve, 300));
                el.click();
                showNotification(`Clicked: ${el.textContent.substring(0, 50)}`, "success");
                return;
            }
        }
    }

    showNotification(`Could not find element: ${target}`, "error");
}

// Enhanced fill function
async function fillInput(target, value, browserData) {
    const targetLower = target.toLowerCase();
    
    // Find matching input
    const matches = browserData.inputElements.filter(el => {
        const searchText = [
            el.name, el.id, el.placeholder, el.label, el.type
        ].filter(Boolean).join(' ').toLowerCase();
        return searchText.includes(targetLower) || targetLower.includes(searchText);
    });

    if (matches.length > 0) {
        const match = matches[0];
        try {
            const element = document.querySelector(match.selector);
            if (element) {
                element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                await new Promise(resolve => setTimeout(resolve, 300));
                
                element.focus();
                element.value = value;
                
                // Trigger events for React/Vue/etc
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.dispatchEvent(new Event('change', { bubbles: true }));
                element.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
                
                showNotification(`Filled ${match.label || match.name || match.placeholder} with ${value}`, "success");
                return;
            }
        } catch (e) {
            console.error("Error filling input:", e);
        }
    }

    showNotification(`Could not find input: ${target}`, "error");
}

// Read page content
function readPageContent(browserData) {
    const summary = `
Page: ${browserData.title}
URL: ${browserData.url}

Clickable elements:
${browserData.clickableElements.slice(0, 10).map(el => `- ${el.text || el.tag}`).join('\n')}

Input fields:
${browserData.inputElements.map(el => `- ${el.label || el.name || el.placeholder || el.type}`).join('\n')}
    `.trim();
    
    console.log(summary);
    showNotification("Page content logged to console", "info");
    
    // Could also use text-to-speech here
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(
            `Page title: ${browserData.title}. Found ${browserData.clickableElements.length} clickable elements.`
        );
        window.speechSynthesis.speak(utterance);
    }
}

// Fallback command execution (if Gemini fails)
function executeCommand(command) {
    const cmd = command.toLowerCase();
    
    if (cmd.includes("scroll down")) {
        window.scrollBy({ top: 500, behavior: 'smooth' });
    } else if (cmd.includes("scroll up")) {
        window.scrollBy({ top: -500, behavior: 'smooth' });
    } else if (cmd.startsWith("click")) {
        const targetText = command.replace("click", "").trim();
        clickElement(targetText, collectBrowserData());
    } else if (cmd.startsWith("fill")) {
        const match = command.match(/fill (.+) as (.+)/);
        if (match) {
            fillInput(match[1].trim(), match[2].trim(), collectBrowserData());
        }
    }
}

// Show notification to user
function showNotification(message, type = "info") {
    // Remove existing notification
    const existing = document.getElementById('voice-commander-notification');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.id = 'voice-commander-notification';
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === 'error' ? '#f44336' : type === 'success' ? '#4caf50' : type === 'warning' ? '#ff9800' : '#2196f3'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        z-index: 10000;
        font-family: Arial, sans-serif;
        font-size: 14px;
        max-width: 300px;
        word-wrap: break-word;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add CSS for animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Initialize when page loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
