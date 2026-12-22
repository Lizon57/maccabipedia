"""A season's label and its URL slug: `1976/77` <-> `1976-77`."""


def season_slug(label: str) -> str:
    """`1976/77` -> `1976-77`; a single-year label (`1937`) is its own slug."""
    return label.replace("/", "-")


def season_label(slug: str) -> str:
    """The inverse of `season_slug`."""
    return slug.replace("-", "/")
