import os
import tempfile

from flask import Flask, jsonify, render_template, request
from werkzeug.utils import secure_filename
from google.genai import types

from src.chatbot import generate_answer
from src.embeddings import client, generate_embeddings
from src.pdf_reader import extract_pages
from src.retriever import retrieve_relevant_chunks
from src.summary import generate_summary
from src.text_splitter import split_text
from src.vector_store import get_all_chunks, store_chunks


app = Flask(__name__)


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/documents")
def documents():
    stored_data = get_all_chunks()
    document_chunks = {}

    for chunk in stored_data:
        name = chunk["document_name"]
        document_chunks[name] = document_chunks.get(name, 0) + 1

    return jsonify([
        {"name": name, "chunks": count}
        for name, count in sorted(document_chunks.items())
    ])


@app.post("/api/documents")
def upload_documents():
    uploads = request.files.getlist("files")
    if not uploads or all(not file.filename for file in uploads):
        return jsonify({"error": "Choose at least one PDF to upload."}), 400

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
                raise ValueError("The file name is not valid.")

            with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as temp_file:
                temp_path = temp_file.name
                uploaded_file.save(temp_file)

            pages = extract_pages(temp_path)
            if not pages:
                raise ValueError("No readable text was found in this PDF.")

            chunks = split_text(pages, chunk_size=100, overlap=20)
            embeddings = generate_embeddings(chunks)
            store_chunks(chunks, embeddings, original_name)
            processed.append(original_name)
        except Exception as error:
            errors.append({"name": original_name, "error": str(error)})
        finally:
            if temp_path and os.path.exists(temp_path):
                os.remove(temp_path)

    return jsonify({"processed": processed, "errors": errors})


@app.post("/api/chat")
def chat():
    payload = request.get_json(silent=True) or {}
    question = payload.get("question", "").strip()
    selected_document = payload.get("document", "All Documents")

    if not question:
        return jsonify({"error": "Enter a question to get started."}), 400

    stored_data = get_all_chunks()
    if not stored_data:
        return jsonify({"error": "Upload and process a PDF before chatting."}), 400

    try:
        query_embedding = client.models.embed_content(
            model="gemini-embedding-001",
            contents=question,
            config=types.EmbedContentConfig(task_type="RETRIEVAL_QUERY")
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
        sources = [{
            "document_name": result.get("document_name"),
            "page_number": result.get("page_number"),
            "similarity": result.get("similarity")
        } for result in results]
        return jsonify({"answer": answer, "sources": sources})
    except Exception as error:
        return jsonify({"error": f"Unable to answer your question: {error}"}), 500


@app.post("/api/summary")
def summary():
    payload = request.get_json(silent=True) or {}
    selected_document = payload.get("document", "All Documents")
    stored_data = get_all_chunks()

    if not stored_data:
        return jsonify({"error": "Upload and process a PDF before generating a summary."}), 400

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
        return jsonify({"error": "No text was found in the selected document."}), 400

    try:
        return jsonify({
            "summary": generate_summary(document_text),
            "document": selected_document
        })
    except Exception as error:
        return jsonify({"error": f"Summary generation failed: {error}"}), 500


if __name__ == "__main__":
    app.run()
