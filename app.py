
import os
import re
import tempfile
import logging
import smtplib
import ssl

from io import BytesIO
from email.message import EmailMessage

from flask import (
    Flask,
    jsonify,
    render_template,
    request,
    send_file
)

from werkzeug.utils import secure_filename
from dotenv import load_dotenv
from google.genai import types

from src.chatbot import generate_answer
from src.embeddings import client, generate_embeddings
from src.pdf_reader import extract_pages
from src.retriever import retrieve_relevant_chunks
from src.summary import generate_summary
from src.text_splitter import split_text
from src.vector_store import get_all_chunks, store_chunks
from src.conversation_export import generate_conversation_pdf


# ==================================================
# LOAD ENVIRONMENT VARIABLES
# ==================================================

load_dotenv()


# ==================================================
# FLASK CONFIGURATION
# ==================================================

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 100 * 1024 * 1024

MAX_FILE_SIZE = 50 * 1024 * 1024

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "error": "Upload limit exceeded. Maximum total upload size is 100 MB."
    }), 413


@app.get("/")
def index():
    return render_template("index.html")


# ==================================================
# GET UPLOADED DOCUMENTS
# ==================================================

@app.get("/api/documents")
def documents():

    stored_data = get_all_chunks()
    document_chunks = {}

    for chunk in stored_data:
        name = chunk["document_name"]

        document_chunks[name] = (
            document_chunks.get(name, 0) + 1
        )

    return jsonify([
        {"name": name, "chunks": count}
        for name, count in sorted(document_chunks.items())
    ])


# ==================================================
# UPLOAD AND PROCESS PDF DOCUMENTS
# ==================================================

@app.post("/api/documents")
def upload_documents():

    uploads = request.files.getlist("files")

    if not uploads or all(not file.filename for file in uploads):
        return jsonify({
            "error": "Choose at least one PDF to upload."
        }), 400

    processed = []
    errors = []

    for uploaded_file in uploads:

        original_name = uploaded_file.filename or ""

        if not original_name:
            continue

        if not original_name.lower().endswith(".pdf"):
            errors.append({
                "name": original_name,
                "error": "Only PDF files are supported."
            })
            continue

        temp_path = None

        try:

            safe_name = secure_filename(original_name)

            if not safe_name:
                raise ValueError("Invalid file name.")

            # Check individual file size.

            uploaded_file.stream.seek(0, os.SEEK_END)
            file_size = uploaded_file.stream.tell()
            uploaded_file.stream.seek(0)

            if file_size == 0:
                raise ValueError("The uploaded PDF is empty.")

            if file_size > MAX_FILE_SIZE:
                raise ValueError(
                    "File size exceeds the 50 MB limit."
                )

            # Save temporarily.

            with tempfile.NamedTemporaryFile(
                delete=False,
                suffix=".pdf"
            ) as temp_file:

                temp_path = temp_file.name
                uploaded_file.save(temp_file)

            # Extract PDF text.

            pages = extract_pages(temp_path)

            if not pages:
                raise ValueError(
                    "No readable text was found in this PDF."
                )

            # Split extracted text into chunks.

            chunks = split_text(
                pages,
                chunk_size=100,
                overlap=20
            )

            if not chunks:
                raise ValueError(
                    "Could not generate text chunks from this PDF."
                )

            # Generate embeddings.

            embeddings = generate_embeddings(chunks)

            if not embeddings or len(embeddings) != len(chunks):
                raise ValueError(
                    "Embedding generation was incomplete."
                )

            # Store chunks and embeddings.

            store_chunks(
                chunks,
                embeddings,
                original_name
            )

            processed.append(original_name)

            logger.info("Successfully processed: %s", original_name)

        except Exception as error:

            logger.exception(
                "PDF processing failed: %s",
                original_name
            )

            errors.append({
                "name": original_name,
                "error": str(error)
            })

        finally:

            if temp_path and os.path.exists(temp_path):
                os.remove(temp_path)

    return jsonify({
        "processed": processed,
        "errors": errors
    })


# ==================================================
# CHAT WITH DOCUMENTS
# ==================================================

@app.post("/api/chat")
def chat():

    payload = request.get_json(silent=True) or {}

    question = payload.get("question", "")

    selected_document = payload.get(
        "document",
        "All Documents"
    )

    if not isinstance(question, str):
        return jsonify({
            "error": "Question must be valid text."
        }), 400

    question = question.strip()

    if not question:
        return jsonify({
            "error": "Enter a question to get started."
        }), 400

    if not isinstance(selected_document, str):
        return jsonify({
            "error": "Invalid document selection."
        }), 400

    stored_data = get_all_chunks()

    if not stored_data:
        return jsonify({
            "error": "Upload and process a PDF before chatting."
        }), 400

    available_documents = {
        chunk["document_name"]
        for chunk in stored_data
    }

    if (
        selected_document != "All Documents"
        and selected_document not in available_documents
    ):
        return jsonify({
            "error": "The selected document does not exist."
        }), 404

    try:

        query_embedding = client.models.embed_content(
            model="gemini-embedding-001",
            contents=question,
            config=types.EmbedContentConfig(
                task_type="RETRIEVAL_QUERY"
            )
        )

        query_vector = query_embedding.embeddings[0].values

        results = retrieve_relevant_chunks(
            query_vector,
            stored_data,
            top_k=3,
            selected_document=selected_document
        )

        answer = (
            "I could not find relevant information in the selected document."
            if not results
            else generate_answer(question, results)
        )

        sources = [
            {
                "document_name": result.get("document_name"),
                "page_number": result.get("page_number"),
                "similarity": result.get("similarity")
            }
            for result in results
        ]

        return jsonify({
            "answer": answer,
            "sources": sources
        })

    except Exception:

        logger.exception("Chat generation failed.")

        return jsonify({
            "error": "Unable to answer your question. Please try again."
        }), 500


# ==================================================
# GENERATE DOCUMENT SUMMARY
# ==================================================

@app.post("/api/summary")
def summary():

    payload = request.get_json(silent=True) or {}

    selected_document = payload.get(
        "document",
        "All Documents"
    )

    if not isinstance(selected_document, str):
        return jsonify({
            "error": "Invalid document selection."
        }), 400

    stored_data = get_all_chunks()

    if not stored_data:
        return jsonify({
            "error": "Upload and process a PDF before generating a summary."
        }), 400

    available_documents = {
        chunk["document_name"]
        for chunk in stored_data
    }

    if (
        selected_document != "All Documents"
        and selected_document not in available_documents
    ):
        return jsonify({
            "error": "The selected document does not exist."
        }), 404

    selected_chunks = (
        stored_data
        if selected_document == "All Documents"
        else [
            chunk for chunk in stored_data
            if chunk.get("document_name") == selected_document
        ]
    )

    document_text = "\n\n".join(
        chunk["content"]
        for chunk in selected_chunks
        if chunk.get("content")
    )

    if not document_text.strip():
        return jsonify({
            "error": "No text was found in the selected document."
        }), 400

    try:

        generated_summary = generate_summary(document_text)

        return jsonify({
            "summary": generated_summary,
            "document": selected_document
        })

    except Exception:

        logger.exception("Summary generation failed.")

        return jsonify({
            "error": "Summary generation failed. Please try again."
        }), 500


# ==================================================
# DOWNLOAD COMPLETE CONVERSATION AS PDF
# ==================================================

@app.post("/api/export-conversation")
def export_conversation():

    payload = request.get_json(silent=True) or {}

    messages = payload.get("messages", [])

    if not isinstance(messages, list) or not messages:
        return jsonify({
            "error": "No conversation available to download."
        }), 400

    if len(messages) > 500:
        return jsonify({
            "error": "Conversation is too long to export."
        }), 400

    if not all(isinstance(message, dict) for message in messages):
        return jsonify({
            "error": "Invalid conversation format."
        }), 400

    try:

        pdf_data = generate_conversation_pdf(messages)

        return send_file(
            BytesIO(pdf_data),
            mimetype="application/pdf",
            as_attachment=True,
            download_name="Beyond_PDF_Conversation.pdf"
        )

    except Exception:

        logger.exception("Conversation PDF export failed.")

        return jsonify({
            "error": "Could not generate the conversation PDF."
        }), 500


# ==================================================
# SHARE CONVERSATION THROUGH EMAIL
# ==================================================

@app.post("/api/share-conversation")
def share_conversation():

    payload = request.get_json(silent=True) or {}

    recipient = payload.get("recipient", "")
    messages = payload.get("messages", [])

    # Validate recipient email.

    if not isinstance(recipient, str):
        return jsonify({
            "error": "Invalid email address."
        }), 400

    recipient = recipient.strip()

    email_pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

    if not re.fullmatch(email_pattern, recipient):
        return jsonify({
            "error": "Enter a valid recipient email address."
        }), 400

    # Validate conversation messages.

    if not isinstance(messages, list) or not messages:
        return jsonify({
            "error": "No conversation available to share."
        }), 400

    if len(messages) > 500:
        return jsonify({
            "error": "Conversation is too long to share."
        }), 400

    for message in messages:

        if not isinstance(message, dict):
            return jsonify({
                "error": "Invalid conversation format."
            }), 400

        if message.get("role") not in ("user", "assistant"):
            return jsonify({
                "error": "Invalid message role."
            }), 400

        if not isinstance(message.get("content"), str):
            return jsonify({
                "error": "Invalid message content."
            }), 400

    # Read Gmail credentials from environment variables.

    sender_email = os.getenv("GMAIL_ADDRESS")
    app_password = os.getenv("GMAIL_APP_PASSWORD")

    if not sender_email or not app_password:
        logger.error("Gmail credentials are missing.")

        return jsonify({
            "error": "Email service is not configured."
        }), 500

    try:

        # Generate conversation PDF.

        pdf_data = generate_conversation_pdf(messages)

        if not pdf_data:
            raise ValueError("Generated PDF is empty.")

        # Create email.

        email = EmailMessage()

        email["Subject"] = "Your Beyond PDF Conversation"
        email["From"] = sender_email
        email["To"] = recipient

        email.set_content(
            "Hello,\n\n"
            "Please find your Beyond PDF conversation attached "
            "as a PDF document.\n\n"
            "Regards,\n"
            "Beyond PDF"
        )

        # Attach generated PDF.

        email.add_attachment(
            pdf_data,
            maintype="application",
            subtype="pdf",
            filename="Beyond_PDF_Conversation.pdf"
        )

        # Connect to Gmail SMTP server and send email.

        ssl_context = ssl.create_default_context()

        with smtplib.SMTP_SSL(
            "smtp.gmail.com",
            465,
            context=ssl_context,
            timeout=30
        ) as smtp:

            smtp.login(
                sender_email,
                app_password
            )

            smtp.send_message(email)

        logger.info(
            "Conversation PDF sent to %s",
            recipient
        )

        return jsonify({
            "success": True,
            "message": "Conversation PDF sent successfully."
        })

    except smtplib.SMTPAuthenticationError:

        logger.exception("Gmail authentication failed.")

        return jsonify({
            "error": "Gmail authentication failed. Check your App Password."
        }), 500

    except Exception:

        logger.exception("Email sharing failed.")

        return jsonify({
            "error": "Unable to send the conversation. Please try again."
        }), 500


# ==================================================
# RUN FLASK APPLICATION
# ==================================================

if __name__ == "__main__":
    app.run(debug=True)
