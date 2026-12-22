# Decisions where the brief was silent

| Question | Decision |
|---|---|
| "PRD" is used as the platform's name | Treated as a placeholder; the store is called Pressworks |
| Currency | Pounds: the brief mentions VAT and Xero |
| Who makes proof v1? | The server, straight after payment. Staff step in when changes are requested |
| What moves the pipeline? | Payment and proof decisions move it automatically. Staff record offline payments, complete, reopen and archive |
| Does a reorder need a new approval? | No. The artwork is identical to a version the customer approved; the log names that version. It is charged at today's price |
| "Score / configuration of saved designs" | A print-readiness score out of 100: print area, text fit, colours, image resolution, contrast |
| "Unprintable artwork cannot be created" | The studio holds items inside the print area, and the server refuses anything that is not |
| Basket | One configured job per order, matching one proof thread. The schema already allows several items |
| CSV size | 500 rows per order, to stay inside a serverless time limit. Larger events need a background queue |
| Colour | Files are RGB, with the cutting line as a spot colour. Conversion to CMYK is left to the printer's RIP, which knows its inks |
| Xero lines | Exported as line totals, because Xero rounds unit price × quantity itself and can drift by a penny |
| Artwork at the wrong proportions | Centred, never stretched or cropped, with a warning on the proof |
| Look and feel | Bricolage Grotesque headings with Nunito Sans text, a centred opening, soft rounded cards of equal size and, in the light theme, ocean-mint colours. Colours are named once in `globals.css`; red is only used for errors and print limits |
| Dark theme | See-through cards over near-black navy with soft green glows. A header switch, remembered in a cookie so the server draws the right theme first time. Artwork and print files keep their own colours |
