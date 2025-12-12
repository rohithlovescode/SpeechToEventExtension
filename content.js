// Check if browser supports SpeechRecognition
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.continuous = true; // Keep listening
    recognition.lang = "en-US";

    recognition.onstart = () => {
        console.log("Voice Commander: Listening...");
    };

    recognition.onresult = (event) => {
        // Get the latest transcript
        const current = event.resultIndex;
        const transcript = event.results[current][0].transcript.trim().toLowerCase();
        console.log("Command heard:", transcript);

        executeCommand(transcript);
    };

    // Restart if it stops (optional, keeps it running)
    recognition.onend = () => {
        recognition.start();
    };

    // Start listening immediately
    recognition.start();

} else {
    alert("Voice control not supported in this browser.");
}

// --- COMMAND LOGIC ---

function executeCommand(command) {
    
    // 1. SCROLLING
    if (command.includes("scroll down")) {
        window.scrollBy({ top: 500, behavior: 'smooth' });
    } 
    else if (command.includes("scroll up")) {
        window.scrollBy({ top: -500, behavior: 'smooth' });
    }

    // 2. CLICKING (e.g., "Click Login")
    else if (command.startsWith("click")) {
        const targetText = command.replace("click", "").trim();
        clickElementByText(targetText);
    }

    // 3. FILLING FORMS (e.g., "Fill username as John")
    else if (command.startsWith("fill")) {
        // Regex to parse "Fill [Field] as [Value]"
        const regex = /fill (.+) as (.+)/;
        const match = command.match(regex);
        
        if (match) {
            const fieldName = match[1].trim();
            const valueText = match[2].trim();
            fillInput(fieldName, valueText);
        }
    }
}

// Helper: Find clickable elements by text content
function clickElementByText(text) {
    // Look for buttons, links, and inputs
    const elements = document.querySelectorAll('button, a, input[type="submit"], [role="button"]');
    
    for (let el of elements) {
        // Check if element text roughly matches command
        if (el.innerText.toLowerCase().includes(text) || el.value?.toLowerCase().includes(text)) {
            console.log("Clicking:", el);
            el.click();
            el.focus(); // Focus helps with navigation
            return;
        }
    }
    console.log(`Element with text "${text}" not found.`);
}

// Helper: Find input fields by placeholder, name, or label
function fillInput(identifier, value) {
    const inputs = document.querySelectorAll('input, textarea');
    
    for (let input of inputs) {
        const placeholder = input.placeholder?.toLowerCase() || "";
        const name = input.name?.toLowerCase() || "";
        const id = input.id?.toLowerCase() || "";

        // Check if the command matches the placeholder, name, or ID
        if (placeholder.includes(identifier) || name.includes(identifier) || id.includes(identifier)) {
            input.value = value;
            // Trigger input events so frameworks (React/Vue) detect the change
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            console.log(`Filled ${identifier} with ${value}`);
            return;
        }
    }
    console.log(`Input field "${identifier}" not found.`);
}