# Beyond PDF 📚
### Your Documents, Understood.

Beyond PDF is an AI-powered document interaction platform that allows users to upload PDF documents, ask questions, generate summaries, and interact with their documents using Retrieval-Augmented Generation (RAG).

Instead of manually searching through lengthy PDFs, users can simply ask questions in natural language and receive relevant answers based on the uploaded documents.

---

## 🚀 Features

- **PDF Upload:** Upload and process multiple PDF documents.
- **Intelligent Document Processing:** Extract text from PDFs and divide it into smaller chunks.
- **Semantic Search:** Convert text and user questions into numerical embeddings to retrieve relevant information.
- **AI-Powered Question Answering:** Ask questions about uploaded documents and receive context-based answers using Google Gemini.
- **Source References:** View the document name and page number associated with retrieved information.
- **Document Summarization:** Generate summaries of uploaded documents.
- **Conversation History:** Maintain your question-and-answer conversation during a session.
- **Download Conversation:** Export the complete conversation as a PDF.
- **Email Sharing:** Share conversation PDFs through email.
- **Persistent Storage:** Store processed document chunks and embeddings for future retrieval.

---

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| Python | Core programming language |
| Flask | Backend web framework and API development |
| HTML | Frontend structure |
| CSS | Frontend styling |
| JavaScript | Frontend interactions and API communication |
| PyMuPDF | PDF text extraction |
| Google Gemini API | AI-generated answers and summaries |
| Gemini Embedding Model | Text and question embeddings |
| SQLite | Persistent document and embedding storage |
| ReportLab | PDF generation |
| Python-dotenv | Environment variable management |

---

## 🧠 How It Works

Beyond PDF uses Retrieval-Augmented Generation (RAG) to answer questions using information retrieved from uploaded documents.

### 1. Document Upload
Users upload PDF documents through the web interface.

### 2. Text Extraction
PyMuPDF extracts text from the uploaded PDF pages.

### 3. Text Chunking
The extracted text is divided into smaller chunks with overlapping content to preserve context.

### 4. Embedding Generation
The Gemini embedding model converts each text chunk into a numerical vector representation.

### 5. Persistent Storage
The generated embeddings and corresponding text chunks are stored in the database.

### 6. Question Processing
When a user asks a question, the question is converted into an embedding vector.

### 7. Similarity-Based Retrieval
The system compares the question embedding with stored document embeddings and retrieves the most relevant chunks.

### 8. AI Response Generation
The retrieved information is passed to Google Gemini, which generates an answer based on the available document context.

### 9. Additional Features
Users can also generate document summaries, download their conversation as a PDF, and share it through email.

---

## 🏗️ Project Structure

```text
BeyondPdf/
│
├── app.py
├── requirements.txt
├── .gitignore
├── .env
│
├── src/
│   ├── chatbot.py
│   ├── embeddings.py
│   ├── pdf_reader.py
│   ├── retriever.py
│   ├── summary.py
│   ├── text_splitter.py
│   ├── vector_store.py
│   └── conversation_export.py
│
├── templates/
│   └── index.html
│
├── static/
│   ├── app.js
│   └── styles.css
│
└── database/
    └── Local database files
```

*Note: `.env`, the virtual environment, and local database files are excluded from the GitHub repository.*

---

## ⚙️ Installation and Setup

### Prerequisites

- Python 3.10 or higher
- Git
- Google Gemini API key
- Gmail account (for email-sharing functionality)

### Step 1: Clone the Repository

```bash
git clone https://github.com/alokjaiswal45/BeyondPdf.git
```

### Step 2: Navigate to the Project Directory

```bash
cd BeyondPdf
```

### Step 3: Create a Virtual Environment

```bash
python -m venv venv
```

Activate it on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

### Step 4: Install Dependencies

```bash
python -m pip install -r requirements.txt
```

### Step 5: Configure Environment Variables

Create a `.env` file in the project root directory.

Add your credentials:

```env
GEMINI_API_KEY=your_gemini_api_key

GMAIL_ADDRESS=your_gmail_address@gmail.com
GMAIL_APP_PASSWORD=your_gmail_app_password
```

**Important:** Never upload your `.env` file or expose your API keys and Gmail App Password on GitHub.

For email functionality, use a Google App Password with 2-Step Verification enabled.

### Step 6: Run the Application

```bash
python app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000/
```

---

## 📌 Main Application Modules

| Module | Responsibility |
|---|---|
| `app.py` | Flask application and API routes |
| `pdf_reader.py` | Extracts text from PDF documents |
| `text_splitter.py` | Divides extracted text into chunks |
| `embeddings.py` | Generates document embeddings |
| `vector_store.py` | Stores and retrieves document data |
| `retriever.py` | Finds relevant document chunks |
| `chatbot.py` | Generates answers using Gemini |
| `summary.py` | Generates document summaries |
| `conversation_export.py` | Generates conversation PDFs |

---

## 🔮 Future Improvements

- User authentication and individual document libraries.
- Improved summarization for very large documents.
- Support for additional document formats.
- Advanced conversation management.
- Improved retrieval accuracy and ranking.
- Cloud-based document storage.

---

## 👨‍💻 Author

**Alok Kumar Jaiswal**

GitHub: [@alokjaiswal45](https://github.com/alokjaiswal45)

Project: [Beyond PDF](https://github.com/alokjaiswal45/BeyondPdf)

---

⭐ If you find this project interesting, consider giving the repository a star!
