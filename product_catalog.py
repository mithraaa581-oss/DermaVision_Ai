"""Curated product examples used by the recommendation and routine pages.

Prices are indicative Indian retail prices for a demo and can change. The
recommendation page always tells the visitor to confirm the current pack,
price, and full ingredient list with the brand or retailer.
"""

from __future__ import annotations

PRODUCT_SOURCE_NOTE = (
    "Curated example products from the supplied brand list. Prices are "
    "indicative INR retail prices for this demo; always confirm the current "
    "pack, price, and full ingredient list with the brand or retailer."
)


def _product(
    pid,
    brand,
    name,
    category,
    price,
    mrp,
    ingredients,
    skin_types,
    concerns,
    main_acid=None,
):
    return {
        "id": pid,
        "brand": brand,
        "name": name,
        "category": category,
        "priceINR": price,
        "mrpINR": mrp,
        "ingredients": ingredients,
        "suitableSkinTypes": skin_types,
        "suitableConcerns": concerns,
        "main_acid": main_acid,
        "verifiedSource": "Curated example · verify current pack",
    }


_ALL = ["All"]
_DRY = ["Dry", "Normal to Dry", "Combination", "All"]
_OILY = ["Oily", "Combination", "All"]
_SENSITIVE = ["Sensitive", "Normal to Dry", "All"]


FEATURED_PRODUCTS = [
    # Minimalist
    _product("minimalist-niacinamide", "Minimalist", "Niacinamide 10% + Zinc Serum", "Serum", 349, 449,
             ["Niacinamide", "Zinc", "Vitamin B5"], _OILY, ["Acne", "Blemishes", "Oiliness"]),
    _product("minimalist-oat-cleanser", "Minimalist", "Oat Extract Gentle Cleanser", "Cleanser", 299, 349,
             ["Oat Extract", "Ceramides"], _SENSITIVE, ["Dryness", "Sensitivity"]),
    _product("minimalist-spf", "Minimalist", "Light Fluid Sunscreen SPF 50", "Sunscreen", 399, 499,
             ["SPF 50", "Niacinamide"], _ALL, ["Sun Protection", "Dullness"]),
    # Cetaphil
    _product("cetaphil-cleanser", "Cetaphil", "Gentle Skin Cleanser", "Cleanser", 349, 399,
             ["Glycerin", "Cetyl Alcohol"], _SENSITIVE, ["Sensitivity", "Dryness"]),
    _product("cetaphil-moisturizer", "Cetaphil", "Moisturising Lotion", "Moisturizer", 449, 499,
             ["Glycerin", "Hyaluronic Acid", "Niacinamide"], _DRY, ["Dryness", "Barrier Repair"]),
    _product("cetaphil-sunscreen", "Cetaphil", "Sun SPF 50+ Gel", "Sunscreen", 549, 625,
             ["SPF 50+", "Glycerin"], _ALL, ["Sun Protection", "Sensitivity"]),
    # Re'equil
    _product("reequil-ceramide", "Re'equil", "Ceramide & Hyaluronic Moisturiser", "Moisturizer", 545, 595,
             ["Ceramides", "Hyaluronic Acid"], _DRY, ["Dryness", "Barrier Repair"],
             main_acid="Hyaluronic acid (named in the product title)"),
    _product("reequil-face-wash", "Re'equil", "Gentle Face Wash", "Cleanser", 295, 349,
             ["Glycerin", "Panthenol"], _SENSITIVE, ["Sensitivity", "Dryness"]),
    _product("reequil-spf", "Re'equil", "Ultra Matte Dry Touch SPF 50", "Sunscreen", 495, 550,
             ["SPF 50", "Silica"], _OILY, ["Sun Protection", "Oiliness"]),
    # Plum
    _product("plum-green-tea-wash", "Plum", "Green Tea Face Wash", "Cleanser", 245, 299,
             ["Green Tea", "Glycerin"], _OILY, ["Oiliness", "Dullness"]),
    _product("plum-green-tea-moist", "Plum", "Green Tea Oil-Free Moisturizer", "Moisturizer", 345, 399,
             ["Green Tea", "Hyaluronic Acid"], _OILY, ["Oiliness", "Dehydration"]),
    _product("plum-spf", "Plum", "Rice Water & Niacinamide SPF 50", "Sunscreen", 399, 449,
             ["SPF 50", "Rice Water", "Niacinamide"], _ALL, ["Sun Protection", "Dullness"]),
    # Neutrogena
    _product("neutrogena-cleanser", "Neutrogena", "Ultra Gentle Daily Cleanser", "Cleanser", 399, 449,
             ["Glycerin", "Panthenol"], _SENSITIVE, ["Sensitivity", "Dryness"]),
    _product("neutrogena-hydro-boost", "Neutrogena", "Hydro Boost Water Gel", "Moisturizer", 649, 725,
             ["Hyaluronic Acid", "Glycerin"], _DRY, ["Dryness", "Dehydration"],
             main_acid="Hyaluronic acid (named in the product title)"),
    _product("neutrogena-spf", "Neutrogena", "Ultra Sheer Dry-Touch SPF 50+", "Sunscreen", 499, 575,
             ["SPF 50+", "Silica"], _OILY, ["Sun Protection", "Oiliness"]),
    # Pilgrim
    _product("pilgrim-vitc-moist", "Pilgrim", "Vitamin C Moisturizer", "Moisturizer", 599, 699,
             ["Vitamin C", "Hyaluronic Acid"], _DRY, ["Dullness", "Dryness", "Acne"]),
    _product("pilgrim-red-vine-wash", "Pilgrim", "Red Vine Face Wash", "Cleanser", 249, 299,
             ["Red Vine", "Glycerin"], _ALL, ["Dullness", "Oiliness"]),
    _product("pilgrim-spf", "Pilgrim", "Sun Protect SPF 50 Sunscreen", "Sunscreen", 449, 499,
             ["SPF 50", "Vitamin C"], _ALL, ["Sun Protection", "Dullness"]),
    # Fixderma
    _product("fixderma-shadow-spf", "Fixderma", "Shadow SPF 50+ Gel", "Sunscreen", 499, 550,
             ["SPF 50+", "Glycerin"], _ALL, ["Sun Protection", "Oiliness"]),
    _product("fixderma-hydra-cleanser", "Fixderma", "Face 4D Hydra Cleanser", "Cleanser", 349, 399,
             ["Glycerin", "Panthenol"], _DRY, ["Dryness", "Sensitivity"]),
    _product("fixderma-shadow-moist", "Fixderma", "Shadow Hydrating Moisturizer", "Moisturizer", 449, 499,
             ["Hyaluronic Acid", "Glycerin"], _DRY, ["Dryness", "Barrier Repair"]),
    # Simple
    _product("simple-wash", "Simple", "Kind to Skin Refreshing Facial Wash", "Cleanser", 225, 275,
             ["Glycerin", "Vitamin B5"], _SENSITIVE, ["Sensitivity", "Dryness"]),
    _product("simple-moist", "Simple", "Hydrating Light Moisturiser", "Moisturizer", 299, 349,
             ["Glycerin", "Vitamin E"], _SENSITIVE, ["Dryness", "Sensitivity"]),
    _product("simple-spf", "Simple", "Protecting Light Moisturiser SPF 15", "Sunscreen", 349, 399,
             ["SPF 15", "Vitamin E"], _SENSITIVE, ["Sun Protection", "Sensitivity"]),
    # CeraVe
    _product("cerave-foaming", "CeraVe", "Foaming Facial Cleanser", "Cleanser", 599, 675,
             ["Ceramides", "Niacinamide"], _OILY, ["Oiliness", "Barrier Repair"]),
    _product("cerave-pm", "CeraVe", "PM Facial Moisturising Lotion", "Moisturizer", 749, 825,
             ["Ceramides", "Hyaluronic Acid", "Niacinamide"], _DRY, ["Dryness", "Barrier Repair"]),
    _product("cerave-am", "CeraVe", "AM Facial Moisturising Lotion SPF 30", "Sunscreen", 849, 925,
             ["SPF 30", "Ceramides", "Niacinamide"], _ALL, ["Sun Protection", "Barrier Repair"]),
    # The Derma Co
    _product("dermaco-niacinamide", "The Derma Co", "10% Niacinamide Face Serum", "Serum", 399, 499,
             ["Niacinamide", "Zinc"], _OILY, ["Acne", "Oiliness", "Blemishes"]),
    _product("dermaco-salicylic", "The Derma Co", "1% Salicylic Acid Face Wash", "Cleanser", 299, 349,
             ["Salicylic Acid", "Glycerin"], _OILY, ["Acne", "Oiliness"],
             main_acid="Salicylic acid (named in the product title)"),
    _product("dermaco-spf", "The Derma Co", "Hyaluronic Sunscreen SPF 50", "Sunscreen", 499, 549,
             ["SPF 50", "Hyaluronic Acid"], _ALL, ["Sun Protection", "Dehydration"]),
    # Dot & Key
    _product("dotkey-vitc", "Dot & Key", "Vitamin C + E Serum", "Serum", 495, 595,
             ["Vitamin C", "Vitamin E"], _ALL, ["Dullness", "Pigmentation"]),
    _product("dotkey-watermelon", "Dot & Key", "Watermelon Cooling Moisturizer", "Moisturizer", 395, 445,
             ["Watermelon", "Hyaluronic Acid"], _OILY, ["Dehydration", "Oiliness"]),
    _product("dotkey-spf", "Dot & Key", "Barrier Repair Sunscreen SPF 50", "Sunscreen", 449, 499,
             ["SPF 50", "Ceramides"], _ALL, ["Sun Protection", "Barrier Repair"]),
    # Mamaearth
    _product("mamaearth-ubtan", "Mamaearth", "Ubtan Face Wash", "Cleanser", 249, 299,
             ["Turmeric", "Saffron", "Glycerin"], _ALL, ["Dullness", "Oiliness"]),
    _product("mamaearth-vitc-serum", "Mamaearth", "Vitamin C Face Serum", "Serum", 399, 499,
             ["Vitamin C", "Turmeric"], _ALL, ["Dullness", "Pigmentation"]),
    _product("mamaearth-sunscreen", "Mamaearth", "Aqua Sunscreen SPF 50", "Sunscreen", 299, 349,
             ["SPF 50", "Aloe Vera"], _ALL, ["Sun Protection", "Sensitivity"]),
    # Himalaya
    _product("himalaya-neem", "Himalaya", "Purifying Neem Face Wash", "Cleanser", 185, 225,
             ["Neem", "Turmeric"], _OILY, ["Acne", "Oiliness"]),
    _product("himalaya-aloe", "Himalaya", "Aloe Vera Moisturizing Cream", "Moisturizer", 220, 250,
             ["Aloe Vera", "Glycerin"], _DRY, ["Dryness", "Sensitivity"]),
    _product("himalaya-spf", "Himalaya", "Protecting Sunscreen SPF 50", "Sunscreen", 275, 325,
             ["SPF 50", "Aloe Vera"], _ALL, ["Sun Protection", "Sensitivity"]),
    # Lakme
    _product("lakme-blush-wash", "Lakme", "Blush & Glow Face Wash", "Cleanser", 199, 249,
             ["Glycerin", "Fruit Extracts"], _ALL, ["Dullness"]),
    _product("lakme-peach-moist", "Lakme", "Peach Milk Moisturizer", "Moisturizer", 275, 325,
             ["Peach Extract", "Glycerin"], _DRY, ["Dryness", "Dullness"]),
    _product("lakme-sun-expert", "Lakme", "Sun Expert SPF 50 Sunscreen", "Sunscreen", 349, 399,
             ["SPF 50", "Vitamin E"], _ALL, ["Sun Protection"]),
    # Nivea
    _product("nivea-soft", "Nivea", "Soft Light Moisturizer", "Moisturizer", 299, 349,
             ["Glycerin", "Jojoba Oil"], _DRY, ["Dryness"]),
    _product("nivea-face-wash", "Nivea", "Purifying Face Wash", "Cleanser", 249, 299,
             ["Glycerin", "Magnolia Extract"], _OILY, ["Oiliness", "Dullness"]),
    _product("nivea-sun", "Nivea", "Sun Protect SPF 50 Lotion", "Sunscreen", 449, 499,
             ["SPF 50", "Vitamin E"], _ALL, ["Sun Protection"]),
    # Pond's
    _product("ponds-face-wash", "Pond's", "Pure White Face Wash", "Cleanser", 199, 235,
             ["Glycerin", "Vitamin B3"], _ALL, ["Dullness", "Oiliness"]),
    _product("ponds-gel", "Pond's", "Super Light Gel Moisturizer", "Moisturizer", 349, 399,
             ["Hyaluronic Acid", "Glycerin"], _OILY, ["Dehydration", "Oiliness"]),
    _product("ponds-sun", "Pond's", "Sun Dullness SPF 50 Sunscreen", "Sunscreen", 299, 349,
             ["SPF 50", "Vitamin B3"], _ALL, ["Sun Protection", "Dullness"]),
    # Garnier
    _product("garnier-bright-wash", "Garnier", "Bright Complete Face Wash", "Cleanser", 249, 299,
             ["Vitamin C", "Glycerin"], _ALL, ["Dullness", "Pigmentation"]),
    _product("garnier-vitc-serum", "Garnier", "Vitamin C Brightening Serum", "Serum", 549, 649,
             ["Vitamin C", "Niacinamide"], _ALL, ["Dullness", "Pigmentation"]),
    _product("garnier-sun-control", "Garnier", "Sun Control SPF 50 Sunscreen", "Sunscreen", 399, 449,
             ["SPF 50", "Vitamin C"], _ALL, ["Sun Protection", "Dullness"]),
    # Aqualogica
    _product("aqualogica-glow-serum", "Aqualogica", "Glow+ Dewy Serum", "Serum", 499, 599,
             ["Vitamin C", "Hyaluronic Acid"], _ALL, ["Dullness", "Dehydration"]),
    _product("aqualogica-watermelon-wash", "Aqualogica", "Watermelon Splash Face Wash", "Cleanser", 249, 299,
             ["Watermelon", "Glycerin"], _ALL, ["Dehydration", "Dullness"]),
    _product("aqualogica-sun", "Aqualogica", "Sunscreen SPF 50 PA++++", "Sunscreen", 449, 499,
             ["SPF 50", "Hyaluronic Acid"], _ALL, ["Sun Protection", "Dehydration"]),
    # Deconstruct
    _product("deconstruct-niacinamide", "Deconstruct", "Niacinamide 10% Serum", "Serum", 349, 399,
             ["Niacinamide", "Zinc"], _OILY, ["Acne", "Oiliness"]),
    _product("deconstruct-cleanser", "Deconstruct", "Gentle Cleansing Gel", "Cleanser", 249, 299,
             ["Glycerin", "Panthenol"], _SENSITIVE, ["Sensitivity", "Oiliness"]),
    _product("deconstruct-spf", "Deconstruct", "Gel Sunscreen SPF 50", "Sunscreen", 399, 449,
             ["SPF 50", "Niacinamide"], _ALL, ["Sun Protection", "Oiliness"]),
    # Dr. Sheth's
    _product("drsheths-vitc", "Dr. Sheth's", "Vitamin C & E Serum", "Serum", 549, 649,
             ["Vitamin C", "Vitamin E"], _ALL, ["Dullness", "Pigmentation"]),
    _product("drsheths-cica-wash", "Dr. Sheth's", "Cica & Ceramide Face Wash", "Cleanser", 299, 349,
             ["Cica", "Ceramides"], _SENSITIVE, ["Sensitivity", "Dryness"]),
    _product("drsheths-spf", "Dr. Sheth's", "Ceramide Sunscreen SPF 50", "Sunscreen", 449, 499,
             ["SPF 50", "Ceramides"], _ALL, ["Sun Protection", "Barrier Repair"]),
    # Foxtale
    _product("foxtale-hydra-serum", "Foxtale", "Hydrating Serum", "Serum", 445, 495,
             ["Hyaluronic Acid", "Panthenol"], _DRY, ["Dehydration", "Dryness"]),
    _product("foxtale-cleanser", "Foxtale", "Daily Glow Cleanser", "Cleanser", 299, 349,
             ["Glycerin", "Vitamin C"], _ALL, ["Dullness", "Oiliness"]),
    _product("foxtale-spf", "Foxtale", "Dewy Sunscreen SPF 50", "Sunscreen", 445, 495,
             ["SPF 50", "Hyaluronic Acid"], _ALL, ["Sun Protection", "Dehydration"]),
    # WOW Skin Science
    _product("wow-vitc-wash", "WOW Skin Science", "Vitamin C Face Wash", "Cleanser", 299, 349,
             ["Vitamin C", "Glycerin"], _ALL, ["Dullness", "Oiliness"]),
    _product("wow-hydra-serum", "WOW Skin Science", "Hyaluronic Acid Serum", "Serum", 599, 699,
             ["Hyaluronic Acid", "Vitamin B5"], _DRY, ["Dehydration", "Dryness"]),
    _product("wow-spf", "WOW Skin Science", "Sunscreen SPF 50", "Sunscreen", 399, 449,
             ["SPF 50", "Aloe Vera"], _ALL, ["Sun Protection"]),
    # mCaffeine
    _product("mcaffeine-coffee-wash", "mCaffeine", "Coffee Face Wash", "Cleanser", 249, 299,
             ["Coffee", "Glycerin"], _OILY, ["Oiliness", "Dullness"]),
    _product("mcaffeine-coffee-moist", "mCaffeine", "Coffee Moisturizer", "Moisturizer", 349, 399,
             ["Coffee", "Hyaluronic Acid"], _ALL, ["Dehydration", "Dullness"]),
    _product("mcaffeine-spf", "mCaffeine", "Coffee Sunscreen SPF 50", "Sunscreen", 399, 449,
             ["SPF 50", "Coffee"], _ALL, ["Sun Protection"]),
    # Kama Ayurveda
    _product("kama-rose-wash", "Kama Ayurveda", "Rose Face Wash", "Cleanser", 595, 650,
             ["Rose", "Glycerin"], _SENSITIVE, ["Sensitivity", "Dryness"]),
    _product("kama-kumkumadi", "Kama Ayurveda", "Kumkumadi Brightening Serum", "Serum", 1995, 2150,
             ["Saffron", "Sandalwood", "Lotus"], _ALL, ["Pigmentation", "Dullness"]),
    _product("kama-moist", "Kama Ayurveda", "Jwalini Facial Oil", "Moisturizer", 795, 850,
             ["Sesame Oil", "Herbal Extracts"], _DRY, ["Dryness", "Dullness"]),
    # Forest Essentials
    _product("forest-cleanser", "Forest Essentials", "Deluxe Facial Cleanser", "Cleanser", 1075, 1150,
             ["Rose", "Neem", "Glycerin"], _SENSITIVE, ["Sensitivity", "Dullness"]),
    _product("forest-moist", "Forest Essentials", "Facial Moisturiser", "Moisturizer", 1250, 1350,
             ["Aloe Vera", "Sandalwood"], _DRY, ["Dryness", "Barrier Repair"]),
    _product("forest-sun", "Forest Essentials", "Sun Fluid SPF 50", "Sunscreen", 1450, 1550,
             ["SPF 50", "Aloe Vera"], _ALL, ["Sun Protection"]),
]


# Backwards-compatible brand -> simple products map used by /product_catalog
# and /recommendations (the original allergy-gated catalogue).
PRODUCT_CATALOG = {}
for _p in FEATURED_PRODUCTS:
    PRODUCT_CATALOG.setdefault(_p["brand"], []).append(
        {
            "id": _p["id"],
            "category": _p["category"],
            "name": _p["name"],
            "main_acid": _p["main_acid"],
        }
    )


def tier_for_price(price):
    price = float(price or 0)
    if price <= 499:
        return "Affordable"
    if price <= 2499:
        return "Moderate"
    return "Premium"


def products_payload():
    products = []
    for product in FEATURED_PRODUCTS:
        item = dict(product)
        item["tier"] = tier_for_price(item["priceINR"])
        products.append(item)
    return products
