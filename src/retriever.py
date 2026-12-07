
import math


def cosine_similarity(vector_a, vector_b):
    """
    Calculate cosine similarity between two vectors.
    """

    dot_product = sum(
        a * b for a, b in zip(vector_a, vector_b)
    )

    magnitude_a = math.sqrt(sum(a * a for a in vector_a))
    magnitude_b = math.sqrt(sum(b * b for b in vector_b))

    if magnitude_a == 0 or magnitude_b == 0:
        return 0.0

    return dot_product / (magnitude_a * magnitude_b)


def retrieve_relevant_chunks(
    question_embedding,
    stored_data,
    top_k=3,
    selected_document=None
):
    """
    Retrieve relevant chunks using cosine similarity.

    If a document is selected, search only that document.
    Otherwise, search all documents.
    """

    results = []

    for record in stored_data:

        # Filter records before calculating similarity.
        if (
            selected_document is not None
            and selected_document != "All Documents"
            and record["document_name"] != selected_document
        ):
            continue

        similarity = cosine_similarity(
            question_embedding,
            record["embedding"]
        )

        results.append({
            "document_name": record["document_name"],
            "chunk_index": record["chunk_index"],
            "page_number": record["page_number"],
            "content": record["content"],
            "similarity": similarity
        })

    results.sort(
        key=lambda item: item["similarity"],
        reverse=True
    )

    return results[:top_k]
