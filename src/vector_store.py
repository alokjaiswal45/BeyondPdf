
import sqlite3
import json
import os


DATABASE_PATH = os.path.join(
    "database",
    "documents.db"
)


def initialize_db():

    os.makedirs("database", exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH)
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS document_chunks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            document_name TEXT NOT NULL,
            chunk_index INTEGER NOT NULL,
            page_number INTEGER NOT NULL,
            content TEXT NOT NULL,
            embedding TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(document_name, chunk_index)
        )
    """)

    connection.commit()
    connection.close()


def store_chunks(chunks, embeddings, document_name):

    if len(chunks) != len(embeddings):
        raise ValueError(
            "Number of chunks and embeddings must be equal."
        )

    initialize_db()

    connection = sqlite3.connect(DATABASE_PATH)
    cursor = connection.cursor()

    for index, (chunk, embedding) in enumerate(
        zip(chunks, embeddings), start=1
    ):

        embedding_json = json.dumps(embedding)

        cursor.execute("""
            INSERT INTO document_chunks
            (document_name, chunk_index, page_number, content, embedding)
            VALUES (?, ?, ?, ?, ?)

            ON CONFLICT(document_name, chunk_index)
            DO UPDATE SET
                page_number = excluded.page_number,
                content = excluded.content,
                embedding = excluded.embedding
        """, (
            document_name,
            index,
            chunk["page_number"],
            chunk["content"],
            embedding_json
        ))

    connection.commit()
    connection.close()


def get_all_chunks():

    initialize_db()

    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row

    cursor = connection.cursor()

    cursor.execute("""
        SELECT * FROM document_chunks
        ORDER BY document_name, chunk_index
    """)

    rows = cursor.fetchall()

    connection.close()

    results = []

    for row in rows:

        results.append({
            "id": row["id"],
            "document_name": row["document_name"],
            "chunk_index": row["chunk_index"],
            "page_number": row["page_number"],
            "content": row["content"],
            "embedding": json.loads(row["embedding"])
        })

    return results
