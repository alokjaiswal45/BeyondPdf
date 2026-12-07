
import time

from google.genai import types
from src.embeddings import client


MODEL_NAME = "gemini-3.5-flash-lite"


def generate_with_retry(prompt, max_retries=3):
    """
    Generate content with automatic retries
    when Gemini is temporarily unavailable.
    """

    for attempt in range(max_retries + 1):

        try:
            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.2
                )
            )

            if not response.text:
                raise ValueError("Gemini returned an empty response.")

            return response.text.strip()

        except Exception as error:

            error_message = str(error).upper()

            temporary_errors = [
                "503",
                "UNAVAILABLE",
                "429",
                "RESOURCE_EXHAUSTED",
                "500",
                "502",
                "504",
                "INTERNAL"
            ]

            is_temporary = any(
                code in error_message
                for code in temporary_errors
            )

            if not is_temporary or attempt == max_retries:
                raise

            wait_time = 2 ** (attempt + 1)

            print(
                f"Gemini temporarily unavailable. "
                f"Retrying in {wait_time} seconds..."
            )

            time.sleep(wait_time)


def generate_summary(document_text):

    if not document_text or not document_text.strip():
        raise ValueError("No document text available for summarization.")

    max_chars = 18000

    text_parts = [
        document_text[i:i + max_chars]
        for i in range(0, len(document_text), max_chars)
    ]

    partial_summaries = []

    # Summarize each section.
    for index, part in enumerate(text_parts):

        prompt = f"""
        You are an expert academic summarizer.

        Summarize the following document section.

        Instructions:
        1. Include only information present in the text.
        2. Identify the main concepts and important points.
        3. Use simple, clear language.
        4. Avoid unnecessary repetition.
        5. Preserve important technical terms.
        6. Do not invent facts.

        DOCUMENT SECTION:
        {part}

        Provide a concise summary.
        """

        summary = generate_with_retry(prompt)

        partial_summaries.append(summary)

    # Return directly if there is only one section.
    if len(partial_summaries) == 1:
        return partial_summaries[0]

    # Combine partial summaries.
    combined_text = "\n\n".join(partial_summaries)

    final_prompt = f"""
    You are an expert academic summarizer.

    Create one concise summary from the following
    partial summaries.

    Instructions:
    1. Remove repeated information.
    2. Retain all major concepts.
    3. Use clear headings and bullet points.
    4. Use simple language suitable for students.
    5. Keep the final summary short.
    6. Do not introduce information not present
       in the supplied summaries.

    PARTIAL SUMMARIES:
    {combined_text}
    """

    final_summary = generate_with_retry(final_prompt)

    return final_summary
