# MediEat menu photos

The front end includes locally bundled, AI-generated illustrative food photography for every one of the 43 dishes, beverages and desserts seeded by `supabase/setup.sql`. These images are representative illustrations, not photographs taken at the university cafeteria.

- Files: `frontend/public/images/*.webp`
- Naming: `mealImages.ts` converts the Turkish dish name into a normalized Latin-character filename.
- Image paths use Vite's `BASE_URL`, so both GitHub Pages and local development work.
- Photos are lazily loaded; missing images use the existing category-specific fallback illustrations.
- The restaurant selection, categories, search, menu availability, price, allergens and cart integration stay connected to the existing Supabase data.
- No database migration, credentials or environment changes are required.

For new menu items, add a matching WebP file to `frontend/public/images`. Keep the same naming convention (e.g., `mercimek-corbasi-lentil-soup.webp`). Use an image with an approximately 16:10 aspect ratio.
