
from io import BytesIO
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch

from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    HRFlowable,
    PageBreak
)


# ==================================================
# PDF PAGE NUMBER
# ==================================================

def add_page_number(canvas, document):

    canvas.saveState()

    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(colors.grey)

    page_number = f"Page {document.page}"

    canvas.drawCentredString(
        A4[0] / 2,
        0.35 * inch,
        page_number
    )

    canvas.restoreState()


# ==================================================
# GENERATE CONVERSATION PDF
# ==================================================

def generate_conversation_pdf(messages):

    # Validate input.

    if not isinstance(messages, list):
        raise ValueError("Messages must be provided as a list.")

    buffer = BytesIO()

    # Configure PDF document.

    pdf = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=0.7 * inch,
        leftMargin=0.7 * inch,
        topMargin=0.7 * inch,
        bottomMargin=0.7 * inch
    )

    # ==================================================
    # PDF STYLES
    # ==================================================

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "PDFTitle",
        parent=styles["Title"],
        fontSize=22,
        alignment=TA_CENTER,
        textColor=colors.HexColor("#244A73"),
        spaceAfter=10
    )

    subtitle_style = ParagraphStyle(
        "PDFSubtitle",
        parent=styles["Normal"],
        fontSize=12,
        alignment=TA_CENTER,
        textColor=colors.HexColor("#666666"),
        spaceAfter=15
    )

    question_style = ParagraphStyle(
        "Question",
        parent=styles["Normal"],
        fontSize=11,
        leading=16,
        textColor=colors.HexColor("#244A73"),
        spaceBefore=8,
        spaceAfter=6
    )

    answer_style = ParagraphStyle(
        "Answer",
        parent=styles["Normal"],
        fontSize=10,
        leading=15,
        textColor=colors.HexColor("#333333"),
        spaceAfter=10,
        splitLongWords=True
    )

    source_heading_style = ParagraphStyle(
        "SourceHeading",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#444444"),
        spaceBefore=4,
        spaceAfter=3
    )

    source_style = ParagraphStyle(
        "Source",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        leftIndent=12,
        textColor=colors.HexColor("#666666"),
        spaceAfter=4,
        splitLongWords=True
    )

    # ==================================================
    # BUILD PDF CONTENT
    # ==================================================

    story = []

    # Title.

    story.append(
        Paragraph("Beyond PDF", title_style)
    )

    story.append(
        Paragraph(
            "Conversation History",
            subtitle_style
        )
    )

    # Generation date and time.

    generated_time = datetime.now().strftime(
        "%d-%m-%Y %I:%M %p"
    )

    story.append(
        Paragraph(
            f"<b>Generated on:</b> {generated_time}",
            styles["Normal"]
        )
    )

    story.append(Spacer(1, 20))

    # Handle empty conversation.

    if not messages:

        story.append(
            Paragraph(
                "No conversation available.",
                answer_style
            )
        )

    # Process every conversation message.

    for message in messages:

        if not isinstance(message, dict):
            continue

        role = message.get("role")
        content = message.get("content", "")

        if not isinstance(content, str):
            content = str(content)

        if not content.strip():
            continue

        # Escape special characters for ReportLab.

        safe_content = escape(content).replace(
            "\n",
            "<br/>"
        )

        # --------------------------------------------------
        # USER MESSAGE
        # --------------------------------------------------

        if role == "user":

            story.append(
                Paragraph(
                    "<b>User Question</b>",
                    question_style
                )
            )

            story.append(
                Paragraph(
                    safe_content,
                    answer_style
                )
            )

        # --------------------------------------------------
        # ASSISTANT MESSAGE
        # --------------------------------------------------

        elif role == "assistant":

            story.append(
                Paragraph(
                    "<b>AI Answer</b>",
                    question_style
                )
            )

            story.append(
                Paragraph(
                    safe_content,
                    answer_style
                )
            )

            # Include source references.

            sources = message.get("sources", [])

            if isinstance(sources, list) and sources:

                story.append(
                    Paragraph(
                        "<b>Sources:</b>",
                        source_heading_style
                    )
                )

                for source in sources:

                    if not isinstance(source, dict):
                        continue

                    document = escape(
                        str(
                            source.get(
                                "document_name",
                                "Unknown document"
                            )
                        )
                    )

                    page = escape(
                        str(
                            source.get(
                                "page_number",
                                "Unknown"
                            )
                        )
                    )

                    story.append(
                        Paragraph(
                            f"{document} - Page {page}",
                            source_style
                        )
                    )

            # Separator between AI responses.

            story.append(
                HRFlowable(
                    width="100%",
                    thickness=0.5,
                    color=colors.lightgrey,
                    spaceBefore=8,
                    spaceAfter=12
                )
            )

    # ==================================================
    # GENERATE PDF
    # ==================================================

    pdf.build(
        story,
        onFirstPage=add_page_number,
        onLaterPages=add_page_number
    )

    buffer.seek(0)

    return buffer.getvalue()
