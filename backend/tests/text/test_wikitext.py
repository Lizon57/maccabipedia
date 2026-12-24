"""The song pages' wikitext reader (T49): what it keeps, what it drops, and that it warns."""

import pytest

from maccabipedia.text import wikitext
from maccabipedia.text.wikitext import Run


def _parse(text: str) -> tuple[list[Run], list[str]]:
    warnings: list[str] = []
    return wikitext.parse_inline(text, warnings.append), warnings


def test_plain_text_is_one_run() -> None:
    assert _parse("שלום עולם") == ([Run("שלום עולם")], [])


def test_bold_toggles_and_neighbours_with_one_look_are_joined() -> None:
    runs, warnings = _parse("א '''ב ג''' ד")
    assert runs == [Run("א "), Run("ב ג", bold=True), Run(" ד")]
    assert warnings == []


def test_a_wiki_link_keeps_its_title_and_shows_its_label() -> None:
    assert _parse("[[עונת 1976/77|העונה]]")[0] == [Run("העונה", link="עונת 1976/77")]
    assert _parse("[[חלוץ]]")[0] == [Run("חלוץ", link="חלוץ")]
    assert _parse("[[:שיר:שם_עם_קו]]")[0] == [Run("שיר:שם עם קו", link="שיר:שם עם קו")]


def test_outside_links_in_both_bracket_forms_keep_the_address() -> None:
    assert _parse("[https://example.org/a טקסט]")[0] == [Run("טקסט", url="https://example.org/a")]
    assert _parse("[[https://example.org/b טקסט]]")[0] == [Run("טקסט", url="https://example.org/b")]
    assert _parse("[https://example.org/c]")[0] == [
        Run("https://example.org/c", url="https://example.org/c")
    ]


def test_only_http_addresses_become_links() -> None:
    runs, _ = _parse("[ftp://example.org/a טקסט]")
    assert all(run.url is None for run in runs)


def test_categories_are_dropped_silently_and_pictures_with_a_warning() -> None:
    assert _parse("א[[קטגוריה:ב]]")[0] == [Run("א")]
    runs, warnings = _parse("א[[קובץ:ב.jpg]]")
    assert runs == [Run("א")]
    assert len(warnings) == 1


@pytest.mark.parametrize("markup", ["<b>א</b>", "{{x|א}}", "''א''"])
def test_unknown_markup_keeps_its_text_only_and_warns_without_the_text(markup: str) -> None:
    runs, warnings = _parse(markup)
    assert "<" not in "".join(run.text for run in runs)
    assert len(warnings) >= 1
    assert all("א" not in warning for warning in warnings)


def test_paragraphs_break_at_the_paragraph_template_and_at_newlines() -> None:
    assert wikitext.split_paragraphs("א{{ש}}ב\nג\n\n ד ") == ["א", "ב", "ג", "ד"]


def test_comments_are_dropped() -> None:
    assert wikitext.strip_comments("א<!-- ב\nג -->ד") == "אד"


def test_a_footnote_becomes_a_source_run_and_a_numbered_source() -> None:
    paragraphs, sources = wikitext.parse_text("א<ref>[https://example.org/s מקור]</ref> ב", print)
    assert paragraphs == [[Run("א"), Run("", source=1), Run(" ב")]]
    assert sources == [[Run("מקור", url="https://example.org/s")]]


def test_a_self_closing_footnote_repeats_its_source_and_swallows_nothing() -> None:
    text = 'א<ref name="x">מקור</ref> ב<ref name="x"/> ג<ref name="y"/> ד'
    warnings: list[str] = []
    paragraphs, sources = wikitext.parse_text(text, warnings.append)
    assert [r.source for r in paragraphs[0]] == [None, 1, None, 1, None]
    assert "".join(r.text for r in paragraphs[0]) == "א ב ג ד"
    assert [[r.text for r in s] for s in sources] == [["מקור"]]
    assert warnings == ["a footnote that points to no source, dropped"]


def test_templates_are_read_with_their_named_and_positional_arguments() -> None:
    text = "לפני {{שם|א=1|ב=[[x|y]]|גלוי|ג={{פנימי|1|2}}}} אחרי"
    [found] = wikitext.templates(text)
    assert found.name == "שם"
    assert found.named == {"א": "1", "ב": "[[x|y]]", "ג": "{{פנימי|1|2}}"}
    assert found.positional == ("גלוי",)
    assert text[found.start : found.end].startswith("{{שם") and text[found.end :] == " אחרי"


def test_an_equals_sign_inside_an_address_does_not_make_a_key() -> None:
    [found] = wikitext.templates("{{x|https://example.org/?a=b}}")
    assert found.named == {}
    assert found.positional == ("https://example.org/?a=b",)


def test_an_unclosed_template_ends_the_list() -> None:
    assert [t.name for t in wikitext.templates("{{א|ב}} {{ג|ד")] == ["א"]


def test_plain_text_drops_the_markup() -> None:
    assert wikitext.plain_text("[[א|ב]] '''ג'''") == "ב ג"


def test_quotes_in_words_are_not_folded() -> None:
    runs, _ = _parse("א''ב")  # two apostrophes are italics markup, never a double quote
    assert '"' not in "".join(run.text for run in runs)
