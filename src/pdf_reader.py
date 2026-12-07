
import pymupdf


def extract_pages(pdf_path):
    """
    Extract text from a PDF while preserving page numbers.
    """

    document = pymupdf.open(pdf_path)

    pages = []

    for page_number, page in enumerate(document, start=1):

        page_text = page.get_text()

        if page_text.strip():
            pages.append({
                "page_number": page_number,
                "text": page_text
            })

    document.close()

    return pages
