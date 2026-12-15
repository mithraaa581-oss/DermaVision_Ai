"""Top 100 facial product brands shown in the supplied reference image.

Each brand is tagged with the three shelf categories used on the reference
image (Skincare, Face Care, Beauty) and with one of the three editorial
collections called out at the bottom of that image.

The data is intentionally descriptive rather than inferential: it stores the
brand name, its categories, and a short focus line. Prices and ingredient
lists live in ``product_catalog.py`` only for the curated product examples.
"""

from __future__ import annotations

COLLECTIONS = (
    "Natural & Herbal Leaders",
    "Science-Backed Brands",
    "Popular Consumer Favorites",
)

CATEGORIES = ("Skincare", "Face Care", "Beauty")

SHELF_TYPES = {
    "Skincare": ("Cleanser", "Serum", "Moisturiser", "Sunscreen"),
    "Face Care": ("Face Wash", "Toner", "Face Mask", "Night Cream"),
    "Beauty": ("Tinted Moisturiser", "Makeup Remover", "Beauty Balm"),
}

FOCUS_BY_COLLECTION = {
    "Natural & Herbal Leaders": "Botanical and herbal-led daily care.",
    "Science-Backed Brands": "Formulation-first care with named actives.",
    "Popular Consumer Favorites": "Everyday essentials with wide availability.",
}


def _slug(name: str) -> str:
    cleaned = "".join(ch.lower() if ch.isalnum() else "-" for ch in name)
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")


# (name, categories, collection). Order follows the supplied image.
_RAW_BRANDS = [
    ("Mamaearth", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Nivea", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Pond's", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Cetaphil", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Simple", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("L'Oreal Paris", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Lakme", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Garnier", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Himalaya", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Biotique", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Dove", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Patanjali", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Nivea Men", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("Clean & Clear", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("Fair & Lovely", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("VLCC", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Neutrogena", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Olay", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("The Face Shop", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Lotus Herbals", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Joy", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Santoor", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Godrej No.1", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Bajaj Almond Drops", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Khadi Essentials", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Re'equil", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Plum", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Fixderma", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("mCaffeine", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("WOW Skin Science", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Ayur Herbals", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Indulekha", ("Skincare", "Beauty"), "Natural & Herbal Leaders"),
    ("Vaseline", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Parachute Advanced", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Chant", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Ayush", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Lacto Calamine", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("Chandrika", ("Skincare", "Beauty"), "Natural & Herbal Leaders"),
    ("Vaadi Herbals", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Dabur Gulabari", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Emami Fair and Handsome", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Fiama", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Nyle Naturals", ("Skincare", "Beauty"), "Natural & Herbal Leaders"),
    ("Spinz BB", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Pears", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Dettol", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Himalaya Fresh Start", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Veet", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Cinthol Face", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("FairGlow", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Cheryl's Cosmeceuticals", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("O3+", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("La Shield", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Rivela", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("The Derma Co", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Suganda Skincare", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Minimalist", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Dot & Key", ("Skincare", "Face Care", "Beauty"), "Science-Backed Brands"),
    ("Blue Heaven", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Renee", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Just Herbs", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Kama Ayurveda", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Forest Essentials", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("St.Botanica", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("MyGlamm", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("SkinKraft", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Pilgrim", ("Skincare", "Face Care", "Beauty"), "Science-Backed Brands"),
    ("Bodywise", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Aqualogica", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Earth Rhythm", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Deconstruct", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Dr. Sheth's", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Foxtale", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("The Good Creator Co.", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Plum", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Ruby's Organics", ("Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Shesha Ayurveda", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("USTRAA", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Beardo", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Bombay Shaving Company", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Denya", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("Purederm", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("TNW The Natural Wash", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Aura Botanica", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Man Matters", ("Skincare", "Face Care", "Beauty"), "Science-Backed Brands"),
    ("LetsShave", ("Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("BBLUNT", ("Skincare", "Beauty"), "Popular Consumer Favorites"),
    ("Lakme 9to5", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Mama's Choice", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Skin Inspired", ("Skincare", "Face Care"), "Science-Backed Brands"),
    ("Aroma Magic", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Khadi Global", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Soulflower", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Juicy Chemistry", ("Skincare", "Face Care", "Beauty"), "Natural & Herbal Leaders"),
    ("Earth Science", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("Sundara Naturals", ("Skincare", "Face Care"), "Natural & Herbal Leaders"),
    ("MC Miracle Care", ("Skincare", "Face Care"), "Popular Consumer Favorites"),
    ("Nature's Essence", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Everyuth", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
    ("Colorbar Skin", ("Skincare", "Face Care", "Beauty"), "Popular Consumer Favorites"),
]


def _build_brands():
    brands = []
    slug_counts = {}
    name_counts = {}
    for name, categories, collection in _RAW_BRANDS:
        slug = _slug(name)
        slug_counts[slug] = slug_counts.get(slug, 0) + 1
        if slug_counts[slug] > 1:
            slug = f"{slug}-{slug_counts[slug]}"
        name_counts[name] = name_counts.get(name, 0) + 1
        brands.append(
            {
                "slug": slug,
                "name": name,
                "categories": list(categories),
                "collection": collection,
                "focus": FOCUS_BY_COLLECTION[collection],
                # The source image lists Plum twice; keep the second record
                # for fidelity but hide it from the searchable directory.
                "duplicate": name_counts[name] > 1,
            }
        )
    return brands


BRANDS = _build_brands()


def list_brands(category=None, query=None, include_duplicates=False):
    """Return the brand directory filtered by category and free-text query."""
    result = []
    query = (query or "").strip().lower()
    category = (category or "").strip()
    for brand in BRANDS:
        if brand["duplicate"] and not include_duplicates:
            continue
        if category and category not in ("all", "All") and category not in brand["categories"]:
            continue
        haystack = " ".join(
            [brand["name"], brand["collection"], brand["focus"], *brand["categories"]]
        ).lower()
        if query and query not in haystack:
            continue
        result.append(brand)
    return result


def brand_by_slug(slug):
    for brand in BRANDS:
        if brand["slug"] == slug:
            return brand
    return None


def brand_names():
    return [brand["name"] for brand in BRANDS if not brand["duplicate"]]
