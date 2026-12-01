# Foodbank portal demo

A clickable Apex Insights mock-up of a referral portal, published with GitHub Pages.

- All data in this demo is fake.
- It does not send real texts or emails, or store anything. Reloading the page starts it again.
- Phone numbers use Ofcom's drama ranges, and postcodes use a made-up `DM0` area.
- The colours follow the foodbank's public website. The logo is a placeholder: replace `logo.svg`.

## Files

- `index.html`: the page.
- `styles.css`: the look, including the one-page print sheet.
- `app.js`: the fake data and everything you can click.

## Try it

1. Press **Sign in**.
2. Press **New referral**, then **Send the form link**.
3. Tap the link in the text on the recipient's phone, fill in the form and send it.
4. Back on the **Dashboard**, the booking is under **Booked**, and **Warehouse** has the one-page sheet. **Open the PDF** prints it.

## Three dashboard designs

The strip at the top switches between them, so they can be compared on the same data.

- **Board**: three columns, Waiting, Booked and No reply.
- **Today**: what needs you first, then collections grouped by day.
- **Table**: one row per referral, with filter tabs.
