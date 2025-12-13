# 🎙️ Voice-Controlled Browser Extension

A browser extension that allows users to **control web pages using voice commands**.  
Users can speak commands like *“scroll down”*, *“click this”*, or *“fill username as Rohith”*, and the extension performs the action automatically.

This project uses the **Gemini API** to intelligently interpret voice commands and map them to browser actions.

---

## 🚀 Features

- 🎤 Voice-based browser control
- 🔽 Scroll up / down using speech
- 🖱️ Click page elements via voice
- 📝 Fill form fields (username, password, etc.)
- 🧠 AI-powered command understanding (Gemini API)
- ⚡ Hands-free browsing experience

---

## 🛠️ Tech Stack

- JavaScript
- Browser Extension APIs
- Gemini API (Google AI Studio)
- Web Speech API

---

## 🗣️ Supported Voice Commands

| Voice Command Example | Action Performed |
|----------------------|------------------|
| Scroll down | Scrolls the page down |
| Scroll up | Scrolls the page up |
| Click this | Clicks the targeted element |
| Fill username as Rohith | Fills username input |
| Fill password as 1234 | Fills password input |

---

## ⚙️ How It Works

1. User speaks a voice command
2. Speech is converted to text using Web Speech API
3. Text is sent to the Gemini API
4. Gemini interprets intent and parameters
5. Browser extension executes the corresponding DOM action

---

## 🔐 API Setup

1. Generate an API key from **Google AI Studio**
2. Add the key to your configuration file: