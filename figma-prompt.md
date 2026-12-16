# Prompt to paste in Figma Make (or Figma AI)

Design a mobile-first responsive website called **MediEat – Smart Campus Food Ordering** for Istanbul Medipol University.
Style: clean, modern, warm Turkish-restaurant feeling. Colours: deep red (#B91C1C) as main colour, warm cream background (#FFF8F0), dark text, small gold accents. Font: Inter or Poppins. Rounded cards, big touch-friendly buttons (minimum 44 px high). Mobile width 360 px first, then tablet and desktop versions. Include the Medipol / MediEat logo area in the header. Language: English (Turkish dish names kept in Turkish).

## Screens to create (8 + 2)
1. **Sign up** – fields: full name, e-mail, password (min. 8 characters), button "Sign up", link "Already registered? Log in". Show error states: empty field, invalid e-mail, short password, "E-mail already registered".
2. **Log in** – e-mail + password, button "Log in", link "No account? Sign up". Error states: "Wrong e-mail or password", "Account deactivated, contact the Administrator". ONE single sign-in form for everybody (student, staff, manager, administrator); each role is redirected to its own home page after login. Every e-mail can have only one account.
3. **Menu of the day** (public, no login needed) – top: search bar and category tabs: **Soups · Main dishes · Drinks · Desserts**. Each meal is a card with photo, name, price in ₺, calories, allergen tags (Gluten, Dairy, Egg, Nuts), status badge "Available" or "Sold out" (grey card, disabled "+ Add" button). Sticky bottom bar with cart total and "View cart".
4. **Cart** – list of items with quantity −/+ buttons, remove button, total price, "Checkout" button; empty state "Your cart is empty".
5. **Pickup time slot** – list of today's 15-minute slots (12:00, 12:15 … 13:30) with free places and a crowd badge **Low (green) / Medium (orange) / High (red)**; full slots greyed and not selectable; note "Your place is held for 5 minutes".
6. **Payment (simulated)** – order summary, 5:00 countdown, choice "Virtual card" or "Wallet", card fields, notice "Demo payment – no real money", buttons "Pay" and "Cancel", error state "Payment declined – retry or cancel".
7. **Order confirmation and tracking with QR code** – order number (e.g. ME-4F2A91), pickup slot, status stepper **Received → Preparing → Ready → Collected**, a **large high-contrast QR code** (contains only the order number) with text "Show this code at the counter". State "Collected": QR shown as "Used" and a "Rate your meal" button (1–5 stars per meal). Include a "My orders" list.
8. **Cafeteria staff dashboard (tablet)** – left: today's orders sorted by pickup slot with order number, items and colour-coded status, big buttons "Start preparing" / "Mark ready"; right: "Scan QR" camera area + field "Type order number", result cards: green "Valid – hand over" with meals and button "Confirm hand-over", red "Invalid code", "Already used", "Order not ready"; a Stock tab to set quantities and "Mark sold out".
9. **Manager statistics (desktop)** – period selector (default 7 days), KPI cards (orders, average rating, leftover food), bar chart orders per day and per time slot, table of meals with orders, rating and leftover.
10. **Administrator panel (desktop)** – tabs Menu / Time slots / Users; meal form (name, category, price, calories, allergens, daily quantity); slot form (start time, duration, max orders); users table with role and active/deactivate switch.

## Menu content (use these items, about 20 Turkish dishes + drinks + desserts)
**Soups:** Mercimek Çorbası 45 ₺ · Ezogelin Çorbası 45 ₺ · Tarhana Çorbası 45 ₺
**Main dishes (Turkish cuisine):** İskender Kebap 260 ₺ · Adana Kebap 230 ₺ · Tavuk Şiş 190 ₺ · İnegöl Köfte 200 ₺ · Et Döner Porsiyon 240 ₺ · Tavuk Döner Dürüm 150 ₺ · Lahmacun 90 ₺ · Kıymalı Pide 170 ₺ · Karışık Pide 190 ₺ · Kayseri Mantısı 160 ₺ · Karnıyarık 170 ₺ · İmam Bayıldı 150 ₺ · Kuru Fasulye & Pilav 140 ₺ · Pilav Üstü Tavuk 130 ₺ · Menemen 120 ₺ · Su Böreği 110 ₺ · Gözleme 100 ₺
**Drinks:** Çay (Turkish tea) 15 ₺ · Türk Kahvesi 55 ₺ · Filtre Kahve 50 ₺ · Latte 80 ₺ · Chocolate Milkshake 95 ₺ · Strawberry Milkshake 95 ₺ · Vanilla Milkshake 95 ₺ · Coca-Cola 40 ₺ · Fanta 40 ₺ · Sprite 40 ₺ · Ayran 30 ₺ · Fresh Lemonade 60 ₺ · Orange Juice 70 ₺ · Ice Tea 40 ₺ · Water 10 ₺
**Desserts (own section with a "Sweet corner" banner):** Fıstıklı Baklava 140 ₺ · Künefe 150 ₺ · Fırın Sütlaç 80 ₺ · Kazandibi 80 ₺ · Revani 70 ₺ · Tulumba 65 ₺ · Trileçe 90 ₺ · Profiterol 95 ₺

Make the components reusable (MealCard, CrowdBadge, StatusStepper, QRCard, Button, Input) and connect the screens in a clickable prototype: Sign up → Log in → Menu → Cart → Slot → Payment → Confirmation/QR → My orders.
