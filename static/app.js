const fileInput = document.querySelector("#file-input");
const uploadDrop = document.querySelector("#upload-drop");
const uploadSelection = document.querySelector("#upload-selection");
const selectedFilesLabel = document.querySelector("#selected-files");
const uploadProgress = document.querySelector("#upload-progress");
const uploadNotice = document.querySelector("#upload-notice");
const documentList = document.querySelector("#document-list");
const documentCount = document.querySelector("#document-count");
const chatDocument = document.querySelector("#chat-document");
const summaryDocument = document.querySelector("#summary-document");
const conversation = document.querySelector("#conversation");
const messages = document.querySelector("#messages");
const welcomeMessage = document.querySelector("#welcome-message");
const questionInput = document.querySelector("#question-input");
const sendButton = document.querySelector("#send-button");
const summaryResult = document.querySelector("#summary-result");
const summaryText = document.querySelector("#summary-text");
const summaryHeading = document.querySelector("#summary-heading");
const summaryPlaceholder = document.querySelector("#summary-placeholder");
const summaryNotice = document.querySelector("#summary-notice");
const themeToggle = document.querySelector("#theme-toggle");
const themeIcon = document.querySelector("#theme-icon");
const themeLabel = document.querySelector("#theme-label");

let selectedFiles = [];
let latestSummary = "";

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.dataset.theme = isDark ? "dark" : "light";
  themeIcon.textContent = isDark ? "☀" : "☾";
  themeLabel.textContent = isDark ? "Light" : "Dark";
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
}

function appendInlineMarkdown(container, text) {
  const tokenPattern = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|`[^`]+`|\*\*.+?\*\*|__.+?__|\*[^*\n]+\*|_[^_\n]+_)/g;
  let cursor = 0;

  for (const match of text.matchAll(tokenPattern)) {
    const token = match[0];
    if (match.index > cursor) {
      container.append(document.createTextNode(text.slice(cursor, match.index)));
    }

    if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        const link = document.createElement("a");
        link.href = linkMatch[2];
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = linkMatch[1];
        container.append(link);
      }
    } else {
      const isCode = token.startsWith("`");
      const isBold = token.startsWith("**") || token.startsWith("__");
      const element = document.createElement(isCode ? "code" : isBold ? "strong" : "em");
      const markerLength = isCode || !isBold ? 1 : 2;
      element.textContent = token.slice(markerLength, -markerLength);
      container.append(element);
    }
    cursor = match.index + token.length;
  }

  if (cursor < text.length) {
    container.append(document.createTextNode(text.slice(cursor)));
  }
}

function renderMarkdown(container, markdown) {
  container.replaceChildren();
  const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
  let paragraph = [];
  let list = null;
  let codeLines = null;

  function flushParagraph() {
    if (!paragraph.length) return;
    const element = document.createElement("p");
    appendInlineMarkdown(element, paragraph.join(" "));
    container.append(element);
    paragraph = [];
  }

  function flushList() {
    list = null;
  }

  function appendCodeBlock() {
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = codeLines.join("\n");
    pre.append(code);
    container.append(pre);
    codeLines = null;
  }

  for (const line of lines) {
    if (codeLines) {
      if (/^\s*```/.test(line)) {
        appendCodeBlock();
      } else {
        codeLines.push(line);
      }
      continue;
    }
    if (/^\s*```/.test(line)) {
      flushParagraph();
      flushList();
      codeLines = [];
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const element = document.createElement(`h${heading[1].length}`);
      appendInlineMarkdown(element, heading[2]);
      container.append(element);
      continue;
    }

    const listItem = line.match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.+)$/);
    if (listItem) {
      flushParagraph();
      const tagName = listItem[2] ? "ol" : "ul";
      if (!list || list.tagName.toLowerCase() !== tagName) {
        flushList();
        list = document.createElement(tagName);
        container.append(list);
      }
      const item = document.createElement("li");
      appendInlineMarkdown(item, listItem[3]);
      list.append(item);
      continue;
    }

    const quote = line.match(/^\s*&gt;\s?(.*)$/) || line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      flushList();
      const element = document.createElement("blockquote");
      appendInlineMarkdown(element, quote[1]);
      container.append(element);
      continue;
    }

    if (/^\s*(?:-{3,}|_{3,}|\*{3,})\s*$/.test(line)) {
      flushParagraph();
      flushList();
      container.append(document.createElement("hr"));
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  flushParagraph();
  flushList();
  if (codeLines) appendCodeBlock();
}

function showNotice(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle("error", isError);
  element.hidden = false;
}

function setFiles(files) {
  selectedFiles = Array.from(files).filter((file) => file.name.toLowerCase().endsWith(".pdf"));
  uploadNotice.hidden = true;
  selectedFilesLabel.textContent = selectedFiles.length
    ? selectedFiles.map((file) => file.name).join(", ")
    : "No PDF files selected.";
  uploadSelection.hidden = selectedFiles.length === 0;
}

function addOption(select, value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  select.append(option);
}

async function loadDocuments() {
  const response = await fetch("/api/documents");
  if (!response.ok) throw new Error("Could not load your document library.");
  const documents = await response.json();
  const previousChatDocument = chatDocument.value;
  const previousSummaryDocument = summaryDocument.value;

  for (const select of [chatDocument, summaryDocument]) {
    select.replaceChildren();
    addOption(select, "All Documents", "All documents");
    for (const document of documents) addOption(select, document.name, document.name);
  }
  if (documents.some((document) => document.name === previousChatDocument)) chatDocument.value = previousChatDocument;
  if (documents.some((document) => document.name === previousSummaryDocument)) summaryDocument.value = previousSummaryDocument;

  documentCount.textContent = String(documents.length);
  documentList.replaceChildren();
  if (!documents.length) {
    const empty = document.createElement("p");
    empty.className = "empty-library";
    empty.textContent = "Your PDFs will show up here.";
    documentList.append(empty);
  } else {
    for (const doc of documents) {
      const item = document.createElement("div");
      item.className = "library-document";
      const icon = document.createElement("span");
      icon.className = "pdf-icon";
      icon.textContent = "PDF";
      const name = document.createElement("span");
      name.className = "library-document-name";
      name.title = `${doc.name} · ${doc.chunks} chunks`;
      name.textContent = doc.name;
      item.append(icon, name);
      documentList.append(item);
    }
  }
}

function appendMessage(role, text, sources = []) {
  const message = document.createElement("article");
  message.className = `message ${role}`;
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.textContent = role === "assistant" ? "✳" : "Y";
  const body = document.createElement("div");
  body.className = "message-body";
  const name = document.createElement("div");
  name.className = "message-name";
  name.textContent = role === "assistant" ? "Beyond PDF" : "You";
  const content = document.createElement("div");
  content.className = "message-text";
  if (role === "assistant") {
    renderMarkdown(content, text);
  } else {
    content.textContent = text;
  }
  body.append(name, content);

  if (sources.length) {
    const sourceList = document.createElement("div");
    sourceList.className = "source-list";
    for (const source of sources) {
      const item = document.createElement("div");
      item.className = "source-item";
      const title = document.createElement("strong");
      title.textContent = source.document_name;
      item.append(title, document.createTextNode(` · Page ${source.page_number} · Similarity ${Number(source.similarity).toFixed(3)}`));
      sourceList.append(item);
    }
    body.append(sourceList);
  }

  message.append(avatar, body);
  messages.append(message);
  welcomeMessage.hidden = true;
  conversation.scrollTop = conversation.scrollHeight;
}

function appendTyping() {
  const message = document.createElement("article");
  message.className = "message assistant";
  message.id = "typing-indicator";
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.textContent = "✳";
  const body = document.createElement("div");
  body.className = "message-body";
  const typing = document.createElement("span");
  typing.className = "typing";
  typing.innerHTML = "<i></i><i></i><i></i>";
  body.append(typing);
  message.append(avatar, body);
  messages.append(message);
  conversation.scrollTop = conversation.scrollHeight;
}

document.querySelector("#choose-files").addEventListener("click", () => fileInput.click());
document.querySelector("#browse-files").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => setFiles(fileInput.files));

for (const eventName of ["dragenter", "dragover"]) {
  uploadDrop.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadDrop.classList.add("drag-over");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  uploadDrop.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadDrop.classList.remove("drag-over");
  });
}
uploadDrop.addEventListener("drop", (event) => setFiles(event.dataTransfer.files));

document.querySelector("#process-files").addEventListener("click", async () => {
  if (!selectedFiles.length) return;
  const button = document.querySelector("#process-files");
  const formData = new FormData();
  for (const file of selectedFiles) formData.append("files", file);
  button.disabled = true;
  uploadSelection.hidden = true;
  uploadProgress.hidden = false;
  uploadNotice.hidden = true;
  try {
    const response = await fetch("/api/documents", { method: "POST", body: formData });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not process these PDFs.");
    const details = [
      ...result.processed.map((name) => `✓ ${name} processed successfully.`),
      ...result.errors.map((item) => `✕ ${item.name}: ${item.error}`)
    ];
    if (details.length) showNotice(uploadNotice, details.join("\n"), result.processed.length === 0);
    await loadDocuments();
    selectedFiles = [];
    fileInput.value = "";
    selectedFilesLabel.textContent = "";
    if (result.processed.length) {
      chatDocument.value = "All Documents";
      summaryDocument.value = "All Documents";
    }
  } catch (error) {
    showNotice(uploadNotice, error.message, true);
    uploadSelection.hidden = false;
  } finally {
    button.disabled = false;
    uploadProgress.hidden = true;
  }
});

document.querySelector("#chat-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question || sendButton.disabled) return;
  appendMessage("user", question);
  questionInput.value = "";
  questionInput.style.height = "auto";
  sendButton.disabled = true;
  appendTyping();

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, document: chatDocument.value })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not answer your question.");
    document.querySelector("#typing-indicator")?.remove();
    appendMessage("assistant", result.answer, result.sources);
  } catch (error) {
    document.querySelector("#typing-indicator")?.remove();
    appendMessage("assistant", error.message);
  } finally {
    sendButton.disabled = false;
    questionInput.focus();
  }
});

questionInput.addEventListener("input", () => {
  questionInput.style.height = "auto";
  questionInput.style.height = `${Math.min(questionInput.scrollHeight, 100)}px`;
});
questionInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    document.querySelector("#chat-form").requestSubmit();
  }
});
document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    questionInput.value = button.dataset.question;
    document.querySelector("#chat-form").requestSubmit();
  });
});

document.querySelector("#generate-summary").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  button.textContent = "Generating…";
  summaryNotice.hidden = true;
  try {
    const response = await fetch("/api/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document: summaryDocument.value })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not generate the summary.");
    latestSummary = result.summary;
    renderMarkdown(summaryText, result.summary);
    summaryHeading.textContent = result.document === "All Documents"
      ? "Summary of all documents"
      : `Summary · ${result.document}`;
    summaryPlaceholder.hidden = true;
    summaryResult.hidden = false;
  } catch (error) {
    showNotice(summaryNotice, error.message, true);
  } finally {
    button.disabled = false;
    button.innerHTML = "<span>✧</span> Generate summary";
  }
});

document.querySelector("#download-summary").addEventListener("click", () => {
  const blob = new Blob([latestSummary], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "document_summary.txt";
  link.click();
  URL.revokeObjectURL(url);
});

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    const view = button.dataset.view;
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item === button));
    document.querySelectorAll(".view-panel").forEach((panel) => panel.classList.toggle("active", panel.id === `${view}-view`));
    document.querySelector("#topbar-title").textContent = view === "chat" ? "Chat" : "Summary";
  });
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  localStorage.setItem("beyond-pdf-theme", nextTheme);
});
applyTheme(localStorage.getItem("beyond-pdf-theme") || "light");

loadDocuments().catch((error) => showNotice(uploadNotice, error.message, true));
