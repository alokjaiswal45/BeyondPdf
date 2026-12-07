
import os
import time
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from .env")

client = genai.Client(api_key=api_key)


def generate_embeddings(
    text_chunks,
    batch_size=10,
    requests_per_minute=60,
    max_retries=3
):
    """
    Generate embeddings with quota-aware rate limiting.

    Preserves the original order of chunks.
    """

    if not isinstance(text_chunks, list):
        raise TypeError("text_chunks must be a list.")

    if not text_chunks:
        return []

    if batch_size <= 0 or requests_per_minute <= 0:
        raise ValueError("Batch size and rate must be positive.")

    # Validate input
    texts = []

    for index, chunk in enumerate(text_chunks):

        if not isinstance(chunk, dict):
            raise TypeError(f"Invalid chunk at index {index}")

        content = chunk.get("content")

        if not isinstance(content, str) or not content.strip():
            raise ValueError(f"Invalid content at chunk {index}")

        texts.append(content.strip())

    all_embeddings = []

    # Process smaller batches
    for start in range(0, len(texts), batch_size):

        batch = texts[start:start + batch_size]

        print(
            f"Processing chunks {start + 1} "
            f"to {start + len(batch)} of {len(texts)}"
        )

        for attempt in range(max_retries):

            try:

                response = client.models.embed_content(
                    model="gemini-embedding-001",
                    contents=batch,
                    config=types.EmbedContentConfig(
                        task_type="RETRIEVAL_DOCUMENT"
                    )
                )

                if (
                    not response.embeddings
                    or len(response.embeddings) != len(batch)
                ):
                    raise ValueError(
                        "Unexpected number of embeddings returned."
                    )

                batch_embeddings = [
                    item.values
                    for item in response.embeddings
                ]

                all_embeddings.extend(batch_embeddings)

                break

            except Exception as error:

                if attempt == max_retries - 1:
                    raise RuntimeError(
                        f"Failed to generate embeddings "
                        f"for chunks {start + 1} "
                        f"to {start + len(batch)}: {error}"
                    ) from error

                wait_time = 60

                print(
                    f"API request failed: {error}"
                )

                print(
                    f"Waiting {wait_time} seconds before retry..."
                )

                time.sleep(wait_time)

        # Pace requests according to individual text count.
        # 10 texts at 60 texts/minute = 10 seconds.
        if start + batch_size < len(texts):
            delay = (len(batch) / requests_per_minute) * 60

            print(f"Rate-limit pause: {delay:.1f} seconds")
            time.sleep(delay)

    print(
        f"Successfully generated {len(all_embeddings)} embeddings."
    )

    return all_embeddings
