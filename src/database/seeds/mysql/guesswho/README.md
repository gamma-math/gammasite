# Guess Who seed

Run `00_seed_all.sql` against the selected database after the three
`gw2026_*` tables have been created from `src/database/mysql/gam_ma_dk_db.sql`.
The seed is run separately from the site's ordinary test seed.

## Accounts

| Login | Code | Admin |
| --- | --- | --- |
| `admin` | `admin1!` | Yes |
| `investigator_1` | `password1!` | No |
| `investigator_2` | `password2!` | No |
| `investigator_3` | `password3!` | No |
| `investigator_4` | `password4!` | No |
| `investigator_5` | `password5!` | No |
| `investigator_6` | `password6!` | No |
| `investigator_7` | `password7!` | No |
| `investigator_8` | `password8!` | No |

Accounts use `gw2026_teams`, with `is_admin = 1` for the administrator.
Only missing account names are inserted. Existing codes, admin flags and
game progress are preserved when rerunning the seed.

## Questions

| Question | Test answer |
| --- | --- |
| Adgangsord (`door`) | Open |
| Gerningsperson | Alex Eksempel |
| Genstand | Lysestage |
| Gerningssted | Aarhus |

The `door` question represents the Alohomora gate and has sort order `0`.
It unlocks the desk; the other three questions belong to the final notepad.

These are fictional test answers. Set the intended answers before starting
the game. The seed only inserts missing question keys; rerunning it does not
replace existing questions, answers or progress. Edit the existing question
rows explicitly if their answers need to change before the game starts.

No submitted answers are seeded.
