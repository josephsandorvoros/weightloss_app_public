#!/usr/bin/env python3
"""One-time conversion: USDA FoodData Central "SR Legacy" CSV dump -> a small
flattened SQLite lookup DB (data/usda_food.db) used to ground AI ingredient
estimates in real per-100g nutrition values.

Usage:
    python3 scripts/build_usda_food_db.py /path/to/FoodData_Central_sr_legacy_food_csv_2018-04

The source CSVs are downloaded manually from:
    https://fdc.nal.usda.gov/download-datasets  (SR Legacy, CSV)
This script is not run automatically by the app — it's a build step, and its
output (data/usda_food.db) is what the server actually reads at runtime.
"""
import csv
import os
import sqlite3
import sys

# USDA nutrient ids for the four values we care about (see nutrient.csv).
NUTRIENT_ENERGY_KCAL = '1008'
NUTRIENT_PROTEIN_G = '1003'
NUTRIENT_FAT_G = '1004'
NUTRIENT_CARBS_G = '1005'

WANTED_NUTRIENTS = {NUTRIENT_ENERGY_KCAL, NUTRIENT_PROTEIN_G, NUTRIENT_FAT_G, NUTRIENT_CARBS_G}


def load_foods(src_dir):
    foods = {}
    with open(os.path.join(src_dir, 'food.csv'), encoding='utf-8') as f:
        for row in csv.DictReader(f):
            foods[row['fdc_id']] = {'description': row['description'], 'category_id': row['food_category_id']}
    return foods


def load_categories(src_dir):
    categories = {}
    with open(os.path.join(src_dir, 'food_category.csv'), encoding='utf-8') as f:
        for row in csv.DictReader(f):
            categories[row['id']] = row['description']
    return categories


def load_nutrients(src_dir):
    """fdc_id -> {nutrient_id: amount_per_100g}"""
    values = {}
    with open(os.path.join(src_dir, 'food_nutrient.csv'), encoding='utf-8') as f:
        for row in csv.DictReader(f):
            nutrient_id = row['nutrient_id']
            if nutrient_id not in WANTED_NUTRIENTS:
                continue
            fdc_id = row['fdc_id']
            amount = row['amount']
            if not amount:
                continue
            values.setdefault(fdc_id, {})[nutrient_id] = float(amount)
    return values


def build_db(src_dir, out_path):
    foods = load_foods(src_dir)
    categories = load_categories(src_dir)
    nutrients = load_nutrients(src_dir)

    if os.path.exists(out_path):
        os.remove(out_path)
    conn = sqlite3.connect(out_path)
    conn.execute('''
        CREATE TABLE foods (
            fdc_id TEXT PRIMARY KEY,
            description TEXT NOT NULL,
            category TEXT,
            kcal_100g REAL,
            protein_100g REAL,
            carbs_100g REAL,
            fat_100g REAL
        )
    ''')
    conn.execute('''
        CREATE VIRTUAL TABLE foods_fts USING fts5(
            description, content='foods', content_rowid='rowid', tokenize='porter unicode61'
        )
    ''')

    inserted = 0
    for fdc_id, food in foods.items():
        n = nutrients.get(fdc_id)
        if not n or NUTRIENT_ENERGY_KCAL not in n:
            continue  # skip entries with no usable energy value
        conn.execute(
            'INSERT INTO foods (fdc_id, description, category, kcal_100g, protein_100g, carbs_100g, fat_100g) '
            'VALUES (?, ?, ?, ?, ?, ?, ?)',
            (
                fdc_id,
                food['description'],
                categories.get(food['category_id']),
                n.get(NUTRIENT_ENERGY_KCAL),
                n.get(NUTRIENT_PROTEIN_G, 0.0),
                n.get(NUTRIENT_CARBS_G, 0.0),
                n.get(NUTRIENT_FAT_G, 0.0)
            )
        )
        inserted += 1

    conn.execute("INSERT INTO foods_fts(rowid, description) SELECT rowid, description FROM foods")
    conn.commit()
    conn.close()
    print(f'Wrote {inserted} foods to {out_path}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    src_dir = sys.argv[1]
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
    os.makedirs(out_dir, exist_ok=True)
    build_db(src_dir, os.path.join(out_dir, 'usda_food.db'))
