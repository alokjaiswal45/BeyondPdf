
from google.genai import types
from src.embeddings import client


def generate_answer(question, retrieved_chunks):

    context = ""

    for index, chunk in enumerate(retrieved_chunks, start=1):

        context += f"""
        Source {index}:
        Document: {chunk["document_name"]}
        Page: {chunk["page_number"]}

        Content:
        {chunk["content"]}

        """

    prompt = f"""
    You are a helpful document-based AI assistant.

    Answer the user's question using only the
    information provided in the context.

    Instructions:
    1. Give clear and accurate answers.
    2. Do not invent information.
    3. If the answer is unavailable, say so.
    4. Mention the source document and page number
       used for your answer.

    Context:
    {context}

    Question:
    {question}

    Answer:
    """

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.2
        )
    )

    return response.text
