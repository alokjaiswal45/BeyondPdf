
// ==================================================
// BEYOND PDF - FRONTEND JAVASCRIPT
// ==================================================


// ==================================================
// 1. DOM ELEMENTS
// ==================================================

const fileInput = document.querySelector("#file-input");
const uploadDrop = document.querySelector(".upload-drop");
const uploadSelection = document.querySelector(".upload-selection");
const selectedFilesLabel = document.querySelector("#selected-files");
const uploadProgress = document.querySelector(".upload-progress");
const uploadNotice = document.querySelector("#upload-notice");

const documentList = document.querySelector("#document-list");
const documentCount = document.querySelector("#document-count");

const chatDocument = document.querySelector("#chat-document");
const summaryDocument = document.querySelector("#summary-document");

const conversation = document.querySelector(".conversation");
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

const processButton = document.querySelector("#process-files");
const chatForm = document.querySelector("#chat-form");
const summaryButton = document.querySelector("#generate-summary");
const downloadButton = document.querySelector("#download-summary");

// Conversation PDF download
const downloadConversationButton =
    document.querySelector("#download-conversation");

// Email sharing elements
const shareConversationButton =
    document.querySelector("#share-conversation");

const emailDialog =
    document.querySelector("#email-dialog");

const emailForm =
    document.querySelector("#email-form");

const recipientEmail =
    document.querySelector("#recipient-email");

const emailNotice =
    document.querySelector("#email-notice");

const sendEmailButton =
    document.querySelector("#send-email");

const closeEmailDialog =
    document.querySelector("#close-email-dialog");

const cancelEmailButton =
    document.querySelector("#cancel-email");


// ==================================================
// 2. APPLICATION STATE
// ==================================================

let selectedFiles = [];
let latestSummary = "";

// Stores all user questions and AI answers.
let conversationHistory = [];


// Keep conversation action buttons disabled initially.
downloadConversationButton.disabled = true;
shareConversationButton.disabled = true;


// ==================================================
// 3. API RESPONSE HANDLING
// ==================================================

async function getResponseData(response) {

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {

        throw new Error(
            data.error || `Request failed (${response.status}).`
        );
    }

    return data;
}


// ==================================================
// 4. THEME MANAGEMENT
// ==================================================

function applyTheme(theme) {

    const isDark = theme === "dark";

    document.body.dataset.theme = isDark ? "dark" : "light";

    themeIcon.textContent = isDark ? "☀" : "☾";
    themeLabel.textContent = isDark ? "Light" : "Dark";

    themeToggle.setAttribute(
        "aria-label",
        `Switch to ${isDark ? "light" : "dark"} theme`
    );
}


function saveTheme(theme) {

    try {

        localStorage.setItem("beyond-pdf-theme", theme);

    } catch (error) {

        console.warn("Could not save theme preference.", error);
    }
}


function loadTheme() {

    try {

        return localStorage.getItem("beyond-pdf-theme") || "light";

    } catch (error) {

        return "light";
    }
}


themeToggle.addEventListener("click", () => {

    const nextTheme =
        document.body.dataset.theme === "dark" ? "light" : "dark";

    applyTheme(nextTheme);

    saveTheme(nextTheme);
});


applyTheme(loadTheme());


// ==================================================
// 5. MARKDOWN RENDERING
// ==================================================

function appendInlineMarkdown(container, text) {

    const tokenPattern =
        /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|`[^`]+`|\*\*.+?\*\*|__.+?__|\*[^*\n]+\*|_[^_\n]+_)/g;

    let cursor = 0;

    for (const match of text.matchAll(tokenPattern)) {

        const token = match[0];

        if (match.index > cursor) {

            container.append(
                document.createTextNode(
                    text.slice(cursor, match.index)
                )
            );
        }

        if (token.startsWith("[")) {

            const linkMatch = token.match(
                /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/
            );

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

            const isBold =
                token.startsWith("**") || token.startsWith("__");

            const element = document.createElement(
                isCode ? "code" : isBold ? "strong" : "em"
            );

            const markerLength = isCode || !isBold ? 1 : 2;

            element.textContent = token.slice(
                markerLength,
                -markerLength
            );

            container.append(element);
        }

        cursor = match.index + token.length;
    }

    if (cursor < text.length) {

        container.append(
            document.createTextNode(text.slice(cursor))
        );
    }
}


function renderMarkdown(container, markdown) {

    container.replaceChildren();

    const lines = String(markdown || "")
        .replace(/\r\n?/g, "\n")
        .split("\n");

    let paragraph = [];
    let list = null;
    let codeLines = null;


    function flushParagraph() {

        if (!paragraph.length) return;

        const element = document.createElement("p");

        appendInlineMarkdown(
            element,
            paragraph.join(" ")
        );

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


        const heading = line.match(
            /^\s{0,3}(#{1,6})\s+(.+)$/
        );

        if (heading) {

            flushParagraph();
            flushList();

            const element = document.createElement(
                `h${heading[1].length}`
            );

            appendInlineMarkdown(element, heading[2]);

            container.append(element);

            continue;
        }


        const listItem = line.match(
            /^\s*(?:([-+*])|(\d+)[.)])\s+(.+)$/
        );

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


        const quote = line.match(/^\s*>\s?(.*)$/);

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

            container.append(
                document.createElement("hr")
            );

            continue;
        }


        flushList();

        paragraph.push(line.trim());
    }


    flushParagraph();
    flushList();

    if (codeLines) {

        appendCodeBlock();
    }
}


// ==================================================
// 6. NOTIFICATION MANAGEMENT
// ==================================================

function showNotice(element, text, isError = false) {

    element.textContent = text;

    element.classList.toggle("error", isError);

    element.hidden = false;
}


// ==================================================
// 7. PDF FILE SELECTION
// ==================================================

function setFiles(files) {

    const allFiles = Array.from(files);

    const validFiles = allFiles.filter(
        file => file.name.toLowerCase().endsWith(".pdf")
    );

    const invalidFiles = allFiles.filter(
        file => !file.name.toLowerCase().endsWith(".pdf")
    );

    selectedFiles = validFiles;

    if (invalidFiles.length) {

        showNotice(
            uploadNotice,
            "Only PDF files are allowed.",
            true
        );

    } else {

        uploadNotice.hidden = true;
    }


    selectedFilesLabel.textContent = selectedFiles.length
        ? selectedFiles.map(file => file.name).join(", ")
        : "No PDF files selected.";


    uploadSelection.hidden = selectedFiles.length === 0;
}


document.querySelector("#choose-files").addEventListener(
    "click",
    () => fileInput.click()
);


document.querySelector("#browse-files").addEventListener(
    "click",
    () => fileInput.click()
);


fileInput.addEventListener("change", () => {

    setFiles(fileInput.files);
});


// ==================================================
// 8. DRAG AND DROP
// ==================================================

for (const eventName of ["dragenter", "dragover"]) {

    uploadDrop.addEventListener(eventName, event => {

        event.preventDefault();

        uploadDrop.classList.add("drag-over");
    });
}


for (const eventName of ["dragleave", "drop"]) {

    uploadDrop.addEventListener(eventName, event => {

        event.preventDefault();

        uploadDrop.classList.remove("drag-over");
    });
}


uploadDrop.addEventListener("drop", event => {

    setFiles(event.dataTransfer.files);
});


// ==================================================
// 9. DOCUMENT LIBRARY
// ==================================================

function addOption(select, value, label) {

    const option = document.createElement("option");

    option.value = value;
    option.textContent = label;

    select.append(option);
}


async function loadDocuments() {

    const response = await fetch("/api/documents");

    const documents = await getResponseData(response);

    const previousChatDocument = chatDocument.value;
    const previousSummaryDocument = summaryDocument.value;


    for (const select of [chatDocument, summaryDocument]) {

        select.replaceChildren();

        addOption(select, "All Documents", "All documents");

        for (const doc of documents) {

            addOption(select, doc.name, doc.name);
        }
    }


    if (documents.some(doc => doc.name === previousChatDocument)) {

        chatDocument.value = previousChatDocument;
    }


    if (documents.some(doc => doc.name === previousSummaryDocument)) {

        summaryDocument.value = previousSummaryDocument;
    }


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


// ==================================================
// 10. CHAT MESSAGE DISPLAY
// ==================================================

function appendMessage(role, text, sources = []) {

    // Save the message for PDF export and email sharing.
    let exportContent = String(text || "");

    if (sources && sources.length) {

        exportContent += "\n\nSources:\n";

        for (const source of sources) {

            exportContent +=
                `- ${source.document_name || "Unknown document"}, ` +
                `Page ${source.page_number ?? "Unknown"}\n`;
        }
    }


    conversationHistory.push({

        role: role,

        content: exportContent
    });


    // Enable conversation actions when messages are available.
    const hasMessages = conversationHistory.length > 0;

    downloadConversationButton.disabled = !hasMessages;

    shareConversationButton.disabled = !hasMessages;


    const message = document.createElement("article");

    message.className = `message ${role}`;


    const avatar = document.createElement("span");

    avatar.className = "avatar";

    avatar.textContent = role === "assistant" ? "✳" : "Y";


    const body = document.createElement("div");

    body.className = "message-body";


    const name = document.createElement("div");

    name.className = "message-name";

    name.textContent = role === "assistant"
        ? "Beyond PDF"
        : "You";


    const content = document.createElement("div");

    content.className = "message-text";


    if (role === "assistant") {

        renderMarkdown(content, text);

    } else {

        content.textContent = text;
    }


    body.append(name, content);


    if (sources && sources.length) {

        const sourceList = document.createElement("div");

        sourceList.className = "source-list";


        for (const source of sources) {

            const item = document.createElement("div");

            item.className = "source-item";


            const title = document.createElement("strong");

            title.textContent = source.document_name || "Unknown document";


            item.append(
                title,
                document.createTextNode(
                    ` · Page ${source.page_number ?? "Unknown"} · Similarity ${
                        Number(source.similarity).toFixed(3)
                    }`
                )
            );

            sourceList.append(item);
        }

        body.append(sourceList);
    }


    message.append(avatar, body);

    messages.append(message);

    welcomeMessage.hidden = true;

    conversation.scrollTop = conversation.scrollHeight;
}


// ==================================================
// 11. TYPING INDICATOR
// ==================================================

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


    for (let i = 0; i < 3; i++) {

        typing.append(document.createElement("i"));
    }


    body.append(typing);

    message.append(avatar, body);

    messages.append(message);

    conversation.scrollTop = conversation.scrollHeight;
}


// ==================================================
// 12. PDF UPLOAD AND PROCESSING
// ==================================================

processButton.addEventListener("click", async () => {

    if (!selectedFiles.length) {

        showNotice(
            uploadNotice,
            "Please select at least one PDF.",
            true
        );

        return;
    }


    const formData = new FormData();


    for (const file of selectedFiles) {

        formData.append("files", file);
    }


    processButton.disabled = true;

    uploadSelection.hidden = true;

    uploadProgress.hidden = false;

    uploadNotice.hidden = true;


    try {

        const response = await fetch("/api/documents", {

            method: "POST",

            body: formData
        });


        const result = await getResponseData(response);


        const processed = result.processed || [];

        const errors = result.errors || [];


        const details = [

            ...processed.map(
                name => `✓ ${name} processed successfully.`
            ),

            ...errors.map(
                item => `✕ ${item.name}: ${item.error}`
            )
        ];


        if (details.length) {

            showNotice(
                uploadNotice,
                details.join("\n"),
                processed.length === 0
            );
        }


        await loadDocuments();


        selectedFiles = [];

        fileInput.value = "";

        selectedFilesLabel.textContent = "";


        if (processed.length) {

            chatDocument.value = "All Documents";

            summaryDocument.value = "All Documents";
        }

    } catch (error) {

        showNotice(
            uploadNotice,
            error.message,
            true
        );

        uploadSelection.hidden = false;

    } finally {

        processButton.disabled = false;

        uploadProgress.hidden = true;
    }
});


// ==================================================
// 13. CHAT WITH DOCUMENTS
// ==================================================

chatForm.addEventListener("submit", async event => {

    event.preventDefault();


    const question = questionInput.value.trim();


    if (!question || sendButton.disabled) {

        return;
    }


    if (chatDocument.options.length <= 1) {

        appendMessage(
            "assistant",
            "Please upload a PDF before asking questions."
        );

        return;
    }


    appendMessage("user", question);


    questionInput.value = "";

    questionInput.style.height = "auto";


    sendButton.disabled = true;

    appendTyping();


    try {

        const response = await fetch("/api/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                question: question,

                document: chatDocument.value
            })
        });


        const result = await getResponseData(response);


        document.querySelector("#typing-indicator")?.remove();


        appendMessage(
            "assistant",
            result.answer,
            result.sources || []
        );


    } catch (error) {

        document.querySelector("#typing-indicator")?.remove();

        appendMessage(
            "assistant",
            error.message
        );

    } finally {

        sendButton.disabled = false;

        questionInput.focus();
    }
});


// ==================================================
// 14. CHAT INPUT BEHAVIOUR
// ==================================================

questionInput.addEventListener("input", () => {

    questionInput.style.height = "auto";

    questionInput.style.height =
        `${Math.min(questionInput.scrollHeight, 100)}px`;
});


questionInput.addEventListener("keydown", event => {

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        chatForm.requestSubmit();
    }
});


// ==================================================
// 15. SUGGESTED QUESTIONS
// ==================================================

document.querySelectorAll(".suggestion").forEach(button => {

    button.addEventListener("click", () => {

        questionInput.value = button.dataset.question;

        chatForm.requestSubmit();
    });
});


// ==================================================
// 16. SUMMARY GENERATION
// ==================================================

summaryButton.addEventListener("click", async () => {

    if (summaryDocument.options.length <= 1) {

        showNotice(
            summaryNotice,
            "Please upload a PDF before generating a summary.",
            true
        );

        return;
    }


    summaryButton.disabled = true;

    summaryButton.textContent = "Generating…";

    summaryNotice.hidden = true;


    try {

        const response = await fetch("/api/summary", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                document: summaryDocument.value
            })
        });


        const result = await getResponseData(response);


        latestSummary = result.summary || "";


        if (!latestSummary.trim()) {

            throw new Error("The generated summary is empty.");
        }


        renderMarkdown(summaryText, latestSummary);


        summaryHeading.textContent =
            result.document === "All Documents"
                ? "Summary of all documents"
                : `Summary · ${result.document}`;


        summaryPlaceholder.hidden = true;

        summaryResult.hidden = false;


    } catch (error) {

        showNotice(
            summaryNotice,
            error.message,
            true
        );

    } finally {

        summaryButton.disabled = false;

        summaryButton.innerHTML =
            "<span>✧</span> Generate summary";
    }
});


// ==================================================
// 17. DOWNLOAD SUMMARY
// ==================================================

downloadButton.addEventListener("click", () => {

    if (!latestSummary.trim()) {

        return;
    }


    const blob = new Blob(
        [latestSummary],
        {
            type: "text/plain;charset=utf-8"
        }
    );


    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");


    link.href = url;

    link.download = "Beyond_PDF_Summary.txt";


    document.body.append(link);

    link.click();

    link.remove();


    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 1000);
});


// ==================================================
// 18. DOWNLOAD CONVERSATION AS PDF
// ==================================================

downloadConversationButton.addEventListener("click", async () => {

    if (conversationHistory.length === 0) {

        alert("There is no conversation to download.");

        return;
    }


    downloadConversationButton.disabled = true;

    const originalText = downloadConversationButton.innerHTML;

    downloadConversationButton.innerHTML =
        "<span>⏳</span><span>Generating PDF...</span>";


    try {

        const response = await fetch("/api/export-conversation", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                messages: conversationHistory
            })
        });


        if (!response.ok) {

            let errorMessage =
                "Unable to generate conversation PDF.";

            try {

                const errorData = await response.json();

                errorMessage = errorData.error || errorMessage;

            } catch (error) {

                // Response was not JSON.
            }

            throw new Error(errorMessage);
        }


        const blob = await response.blob();


        if (blob.size === 0) {

            throw new Error("The generated PDF is empty.");
        }


        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");


        link.href = url;

        link.download = "Beyond_PDF_Conversation.pdf";


        document.body.appendChild(link);

        link.click();

        link.remove();


        setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 1000);


    } catch (error) {

        console.error("PDF download error:", error);

        alert(error.message);

    } finally {

        downloadConversationButton.innerHTML = originalText;

        downloadConversationButton.disabled =
            conversationHistory.length === 0;
    }
});


// ==================================================
// 19. SHARE CONVERSATION THROUGH EMAIL
// ==================================================

// Open email dialog.
shareConversationButton.addEventListener("click", () => {

    if (conversationHistory.length === 0) {

        return;
    }


    emailNotice.hidden = true;

    emailNotice.classList.remove("error");

    recipientEmail.value = "";

    sendEmailButton.disabled = false;

    sendEmailButton.textContent = "Send PDF";


    emailDialog.showModal();

    recipientEmail.focus();
});


// Close email dialog.
closeEmailDialog.addEventListener("click", () => {

    emailDialog.close();
});


cancelEmailButton.addEventListener("click", () => {

    emailDialog.close();
});


// Send conversation PDF through email.
emailForm.addEventListener("submit", async event => {

    event.preventDefault();


    const recipient = recipientEmail.value.trim();


    if (!recipient) {

        showNotice(
            emailNotice,
            "Please enter a recipient email address.",
            true
        );

        return;
    }


    if (conversationHistory.length === 0) {

        showNotice(
            emailNotice,
            "There is no conversation to share.",
            true
        );

        return;
    }


    sendEmailButton.disabled = true;

    sendEmailButton.textContent = "Sending...";

    emailNotice.hidden = true;


    try {

        const response = await fetch("/api/share-conversation", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                recipient: recipient,

                messages: conversationHistory
            })
        });


        const result = await getResponseData(response);


        showNotice(
            emailNotice,
            result.message || "Email sent successfully.",
            false
        );


        sendEmailButton.textContent = "Sent successfully";


        // Close the dialog after successful sending.
        setTimeout(() => {

            emailDialog.close();

            sendEmailButton.textContent = "Send PDF";

            sendEmailButton.disabled = false;

        }, 1500);


    } catch (error) {

        console.error("Email sharing error:", error);


        showNotice(
            emailNotice,
            error.message,
            true
        );


        sendEmailButton.textContent = "Send PDF";

        sendEmailButton.disabled = false;
    }
});


// ==================================================
// 20. NAVIGATION BETWEEN VIEWS
// ==================================================

document.querySelectorAll(".nav-item").forEach(button => {

    button.addEventListener("click", () => {

        const view = button.dataset.view;


        document.querySelectorAll(".nav-item").forEach(item => {

            item.classList.toggle(
                "active",
                item === button
            );
        });


        document.querySelectorAll(".view-panel").forEach(panel => {

            panel.classList.toggle(
                "active",
                panel.id === `${view}-view`
            );
        });


        document.querySelector("#topbar-title").textContent =
            view === "chat" ? "Chat" : "Summary";
    });
});


// ==================================================
// 21. INITIALIZE APPLICATION
// ==================================================

async function initializeApp() {

    try {

        await loadDocuments();

    } catch (error) {

        showNotice(
            uploadNotice,
            error.message,
            true
        );
    }
}


initializeApp();
