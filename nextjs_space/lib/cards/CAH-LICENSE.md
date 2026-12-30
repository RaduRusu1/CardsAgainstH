# Licence for the CAH card text

`cah.json` in this folder is **not** covered by the terms of the rest of this project.

- **Work:** the card text of Cards Against Humanity, as collected in "Pretend You're Xyzzy cards" by Andy Janata.
- **Source:** https://github.com/ajanata/PretendYoureXyzzy/blob/10525012c69c76d902148828ff946545563faf80/cah_cards.sql
- **Based on a work at:** https://www.cardsagainsthumanity.com
- **Licence:** Creative Commons Attribution-NonCommercial-ShareAlike 3.0, https://creativecommons.org/licenses/by-nc-sa/3.0/

## Changes made

- Converted from SQL to JSON by `scripts/import-cah-cards.mjs`.
- HTML entities became characters, line-break tags became line breaks, and italic tags were removed.
- The watermark, description and active columns were left out.
- No card wording was changed.

## What this means

- Keep the credit and the licence link wherever the cards are used.
- No commercial use. That includes charging for access and running adverts beside the game.
- Anything adapted from `cah.json` must be shared under the same licence.

This project is not affiliated with or endorsed by Cards Against Humanity LLC or Pretend You're Xyzzy. "Cards Against Humanity" is a trademark of Cards Against Humanity LLC. The licence covers the card text, not the name or logo.
