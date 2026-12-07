
def split_text(pages, chunk_size=100, overlap=20):
    """
    Split PDF pages into chunks while preserving page numbers.
    """

    if chunk_size <= 0:
        raise ValueError("Chunk size must be greater than zero.")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError(
            "Overlap must be non-negative and smaller than chunk size."
        )

    chunks = []

    for page in pages:

        words = page["text"].split()

        start = 0

        while start < len(words):

            end = start + chunk_size

            chunk_text = " ".join(words[start:end])

            chunks.append({
                "page_number": page["page_number"],
                "content": chunk_text
            })

            start += chunk_size - overlap

    return chunks
