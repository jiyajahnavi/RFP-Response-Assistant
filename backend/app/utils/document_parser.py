import io
import json
import logging
import re
from typing import List, Dict, Any, Optional
from pypdf import PdfReader
from docx import Document
import openpyxl
from app.utils.classifier import classify_question

logger = logging.getLogger("rfp_assistant.utils.document_parser")

# Pre-compiled regex patterns
_QUESTION_START_PATTERN = re.compile(
    r"^((q(uestion)?\s*\d+[\.:\)]?)|(\d+(\.\d+)*[\.\)\:]))\s+",
    re.IGNORECASE,
)
_EXPLICIT_Q_LABEL_PATTERN = re.compile(r"^q(uestion)?\s*\d+[\.:\)]\s+", re.IGNORECASE)
_BULLET_START_PATTERN = re.compile(r"^[■•▪□●◆▸►\-\*]+\s+")
_COLON_PREFIX_STRIP_PATTERN = re.compile(
    r"^(?:.{0,140}?\b(?:clarification\s+questions?|questions?|requirements?|prompt)\s*:\s*)+",
    re.IGNORECASE,
)
_SECTION_HEADING_PATTERN = re.compile(
    r"^(\d+(\.\d+)*\.?\s+)?(introduction|overview|background|about\s+(the\s+)?company|executive\s+summary|"
    r"table\s+of\s+contents|appendix|business\s+context|scope\s+of\s+work|document\s+control|glossary|"
    r"clarification\s+questions|bidder\s+clarification\s+questions|confidential|page\s+\d+)",
    re.IGNORECASE,
)
_INTERROGATIVE_OR_PROMPT_PATTERN = re.compile(
    r"^(how|what|why|when|where|which|who|does|do|did|is|are|can|could|will|would|should|has|have|"
    r"describe|explain|provide|list|specify|detail|outline|confirm|demonstrate|state|identify|please)\b",
    re.IGNORECASE,
)
_REQUIREMENT_MODAL_PATTERN = re.compile(
    r"\b(shall|must|required\s+to|needs?\s+to|should\s+support|support\s+for|must\s+be\s+able\s+to|"
    r"minimum\s+of|sla|compliance|guarantee|integrate\s+with)\b",
    re.IGNORECASE,
)
_DOCX_TABLE_PREFIX_PATTERN = re.compile(r"^(\d+|Q\d+)[\.\)]", re.IGNORECASE)
_SENTENCE_SPLIT_PATTERN = re.compile(r"(?<=[\?\.\!])\s+")


def _clean_extracted_question(text: str) -> str:
    """Remove numbering, bullet glyphs, and inline 'Clarification questions:' header prefixes."""
    clean = re.sub(r"\s+", " ", text or "").strip()
    clean = _QUESTION_START_PATTERN.sub("", clean).strip()
    clean = _COLON_PREFIX_STRIP_PATTERN.sub("", clean).strip()
    clean = _BULLET_START_PATTERN.sub("", clean).strip()
    return clean


def _is_non_question_heading(text: str) -> bool:
    clean = text.strip()
    if not clean or len(clean) < 10:
        return True
    if clean.endswith("?"):
        return False
    if clean.endswith(":") and len(clean.split()) <= 10:
        return True
    if _SECTION_HEADING_PATTERN.match(clean) and len(clean.split()) <= 12:
        return True
    words = clean.split()
    # Short title-like heading without verb/question indicators
    if len(words) <= 6 and not _INTERROGATIVE_OR_PROMPT_PATTERN.match(clean) and not _REQUIREMENT_MODAL_PATTERN.search(clean):
        return True
    return False


def _looks_like_question_or_requirement(text: str) -> bool:
    clean = text.strip()
    if len(clean) < 12 or _is_non_question_heading(clean):
        return False
    if clean.endswith("?"):
        return True
    if _INTERROGATIVE_OR_PROMPT_PATTERN.match(clean):
        return True
    if _REQUIREMENT_MODAL_PATTERN.search(clean) and len(clean.split()) >= 5:
        return True
    return False


def extract_questions_from_text(raw_text: str) -> List[Dict[str, Any]]:
    """
    Extracts distinct questions and actionable RFP requirements from raw multiline text.
    Filters out narrative company overview prose and bare section headings.
    """
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    candidates: List[str] = []
    current_question: List[str] = []
    current_is_explicit_q = False

    def _flush_current() -> None:
        nonlocal current_question, current_is_explicit_q
        if not current_question:
            return
        q_text = " ".join(current_question).strip()
        if current_is_explicit_q or _looks_like_question_or_requirement(q_text):
            candidates.append(q_text)
        current_question = []
        current_is_explicit_q = False

    for line in lines:
        if _BULLET_START_PATTERN.match(line):
            _flush_current()
            cleaned = _BULLET_START_PATTERN.sub("", line).strip()
            if cleaned:
                if cleaned.endswith("?"):
                    candidates.append(_clean_extracted_question(cleaned))
                elif not _is_non_question_heading(cleaned):
                    current_question = [cleaned]
                    current_is_explicit_q = False
        elif _EXPLICIT_Q_LABEL_PATTERN.match(line):
            _flush_current()
            cleaned = _QUESTION_START_PATTERN.sub("", line).strip()
            if cleaned:
                current_question = [cleaned]
                current_is_explicit_q = True
        elif _QUESTION_START_PATTERN.match(line):
            _flush_current()
            cleaned = _QUESTION_START_PATTERN.sub("", line).strip()
            # Only start accumulating if it isn't obviously a section header like "1. Introduction"
            if cleaned and not _is_non_question_heading(cleaned):
                current_question = [cleaned]
                current_is_explicit_q = False
        elif line.endswith("?"):
            if current_question and not " ".join(current_question).endswith("?"):
                current_question.append(line)
                _flush_current()
            else:
                _flush_current()
                candidates.append(_clean_extracted_question(line))
        else:
            if current_question:
                # Stop absorbing if the line is a new heading or too long prose
                if _is_non_question_heading(line) or len(" ".join(current_question)) > 350:
                    _flush_current()
                else:
                    current_question.append(line)

    _flush_current()

    # Extract any individual sentences ending with '?' from raw text if candidates look thin
    explicit_question_sentences: List[str] = []
    for sent in _SENTENCE_SPLIT_PATTERN.split(raw_text):
        # Split inline bullets if a heading + bullet appeared without sentence punctuation
        for sub in re.split(r"[■•▪□●◆]\s*", sent):
            s_clean = _clean_extracted_question(sub)
            if s_clean.endswith("?") and len(s_clean) > 12 and not _is_non_question_heading(s_clean):
                explicit_question_sentences.append(s_clean)

    # Prefer crisp '?' sentences when multiple exist and numbered parsing grabbed prose
    final_questions: List[str] = []
    seen = set()
    source_list = explicit_question_sentences if len(explicit_question_sentences) >= 2 and len(candidates) < len(explicit_question_sentences) else candidates
    for q in source_list:
        norm = _clean_extracted_question(q)
        if len(norm) > 10 and norm.lower() not in seen and not _is_non_question_heading(norm):
            seen.add(norm.lower())
            final_questions.append(norm)

    if not final_questions:
        for q in explicit_question_sentences:
            norm = _clean_extracted_question(q)
            if norm.lower() not in seen:
                seen.add(norm.lower())
                final_questions.append(norm)

    return [{"QuestionText": q, "Category": classify_question(q)} for q in final_questions]


def _extract_questions_with_gemini(raw_text: str) -> List[Dict[str, Any]]:
    """
    Use Gemini 2.5 Flash to distill real vendor-facing RFP questions from prose/structured RFP documents,
    ignoring company intro boilerplate and bare section titles.
    """
    try:
        from app.core.config import settings
        from app.services.gemini_service import client

        if not settings.GEMINI_API_KEY:
            return []

        prompt = (
            "You are an expert Enterprise RFP Analyst. "
            "Extract every actionable vendor question or compliance/technical requirement that the vendor must answer "
            "from the following RFP document text.\n"
            "RULES:\n"
            "1. Ignore company background/overview paragraphs, table of contents, headers, footers, and bare section titles.\n"
            "2. Format each item as a clear, concise, standalone question ending with '?' (or a direct prompt like 'Describe how your solution...').\n"
            "3. Keep each question focused on one topic (1-2 sentences max).\n"
            "4. Return ONLY a valid JSON array of strings, e.g. [\"How does your platform support MFA?\", ...].\n\n"
            f"=== RFP DOCUMENT TEXT ===\n{raw_text[:24000]}"
        )
        res = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=[prompt],
            config={
                "response_mime_type": "application/json",
                "temperature": 0.1,
            },
        )
        if res and res.text:
            items = json.loads(res.text)
            if isinstance(items, list):
                cleaned: List[Dict[str, Any]] = []
                seen = set()
                for q in items:
                    if isinstance(q, str):
                        qt = re.sub(r"\s+", " ", q).strip()
                        if len(qt) > 10 and qt.lower() not in seen:
                            seen.add(qt.lower())
                            cleaned.append({"QuestionText": qt, "Category": classify_question(qt)})
                return cleaned
    except Exception as exc:
        logger.debug("Gemini question distillation skipped/failed: %s", exc)
    return []


def _needs_llm_distillation(extracted: List[Dict[str, Any]], full_text: str) -> bool:
    """Detect whether deterministic extraction yielded headings/prose rather than real questions."""
    if not full_text or len(full_text.strip()) < 80:
        return False
    if not extracted:
        return True
    question_mark_ratio = sum(1 for item in extracted if item["QuestionText"].strip().endswith("?")) / len(extracted)
    if question_mark_ratio < 0.35:
        return True
    return False


def parse_pdf(file_bytes: bytes) -> List[Dict[str, Any]]:
    """
    Parses PDF questionnaire documents.
    1. Extracts text per page via pypdf.
    2. Distills clean RFP questions (using Gemini when text is prose/section-based, with deterministic fallback).
    3. Falls back to Gemini Multimodal OCR for scanned PDFs.
    """
    all_text = []
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        for page in reader.pages:
            text = page.extract_text()
            if text:
                all_text.append(text)
    except Exception:
        pass

    full_text = "\n".join(all_text).strip()

    if len(full_text) >= 40:
        extracted = extract_questions_from_text(full_text)
        if _needs_llm_distillation(extracted, full_text):
            distilled = _extract_questions_with_gemini(full_text)
            if distilled:
                return distilled
        if extracted:
            return extracted

    # OCR Fallback: Scanned PDF or Image-based PDF where pypdf returns empty or gibberish
    try:
        from google.genai import types
        from app.services.gemini_service import client
        from app.core.config import settings

        pdf_part = types.Part.from_bytes(data=file_bytes, mime_type="application/pdf")
        prompt = (
            "You are an expert RFP document shredder and OCR parser. "
            "Examine this document (including scanned pages, images, and tables). "
            "Extract every distinct vendor-facing question or requirement as a list of clear questions. "
            "Ignore background/overview prose and bare section titles. "
            "Return one question per line starting with '1. ', '2. '."
        )

        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=[pdf_part, prompt]
        )

        if response and response.text:
            ocr_text = response.text.strip()
            ocr_extracted = extract_questions_from_text(ocr_text)
            if ocr_extracted:
                return ocr_extracted
            lines = [l.strip() for l in ocr_text.splitlines() if len(l.strip()) > 10]
            return [{"QuestionText": l, "Category": classify_question(l)} for l in lines]
    except Exception:
        pass

    return extract_questions_from_text(full_text) if full_text else []


def parse_docx(file_bytes: bytes) -> List[Dict[str, Any]]:
    doc = Document(io.BytesIO(file_bytes))
    extracted = []

    # 1. Check tables first (very common in RFP questionnaires)
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            for cell in cells:
                if len(cell) > 10 and (cell.endswith("?") or _DOCX_TABLE_PREFIX_PATTERN.match(cell)):
                    extracted.append(cell)

    # 2. Extract from paragraphs
    para_text = "\n".join([p.text for p in doc.paragraphs if p.text.strip()])
    para_questions = extract_questions_from_text(para_text)

    combined_questions = []
    seen = set()

    for q in extracted:
        clean_q = _QUESTION_START_PATTERN.sub("", q).strip()
        if clean_q and not _is_non_question_heading(clean_q) and clean_q not in seen:
            seen.add(clean_q)
            combined_questions.append({
                "QuestionText": clean_q,
                "Category": classify_question(clean_q)
            })

    for item in para_questions:
        if item["QuestionText"] not in seen:
            seen.add(item["QuestionText"])
            combined_questions.append(item)

    if _needs_llm_distillation(combined_questions, para_text):
        distilled = _extract_questions_with_gemini(para_text)
        if distilled:
            return distilled

    return combined_questions


def parse_xlsx(file_bytes: bytes) -> List[Dict[str, Any]]:
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
    questions = []
    seen = set()

    for sheetname in wb.sheetnames:
        sheet = wb[sheetname]
        header_indices = {}
        for row_idx, row in enumerate(sheet.iter_rows(values_only=True), start=1):
            if row_idx == 1:
                for col_idx, cell_value in enumerate(row):
                    if cell_value and isinstance(cell_value, str):
                        val_lower = cell_value.strip().lower()
                        if "question" in val_lower or "requirement" in val_lower or "prompt" in val_lower:
                            header_indices["question"] = col_idx
                        elif "category" in val_lower or "section" in val_lower:
                            header_indices["category"] = col_idx
                continue

            q_text = None
            category = None

            if "question" in header_indices:
                val = row[header_indices["question"]]
                if val and isinstance(val, str) and len(val.strip()) > 5:
                    q_text = val.strip()
                if "category" in header_indices and header_indices["category"] < len(row):
                    cat_val = row[header_indices["category"]]
                    if cat_val and isinstance(cat_val, str):
                        category = cat_val.strip()
            else:
                for cell in row:
                    if cell and isinstance(cell, str) and (cell.strip().endswith("?") or len(cell.strip()) > 15):
                        q_text = cell.strip()
                        break

            if q_text and q_text not in seen:
                seen.add(q_text)
                if not category:
                    category = classify_question(q_text)
                questions.append({
                    "QuestionText": q_text,
                    "Category": category
                })

    return questions


def parse_document(filename: str, file_bytes: bytes) -> List[Dict[str, Any]]:
    """
    Parses PDF, DOCX, or XLSX questionnaire files and returns structured questions with categories.
    """
    lower_name = filename.lower()
    if lower_name.endswith(".pdf"):
        return parse_pdf(file_bytes)
    elif lower_name.endswith(".docx"):
        return parse_docx(file_bytes)
    elif lower_name.endswith(".xlsx"):
        return parse_xlsx(file_bytes)
    else:
        raise ValueError(f"Unsupported file format: {filename}. Supported formats: .pdf, .docx, .xlsx")
