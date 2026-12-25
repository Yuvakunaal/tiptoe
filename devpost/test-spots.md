# Test spots

Each spot is x, height above the floor, z, in cm. Set the preview camera before a run
(Lens Studio preview: reset, then look at the point given).

| Room | Camera looks at | Climb (criteria 2, 4, 5) | Age (criterion 3) | Nothing reaches (criterion 5) |
|---|---|---|---|---|
| Colorful Home | (-50, -80, -300) | (-67, 73, -359), table | (2, 103, -618), wall | (0, 155, -621), wall |
| Sunlit Room | (0, -80, -300) | (0, 123, -500), wall above sideboard | (-271, 103, -280), side wall; camera looks at (-250, -90, -200) | (0, 172, -503), wall |

## Out-of-view arrow (criterion 4)

Colorful Home uses its climb spot: moving the first chair leaves a climb by another way.
Sunlit Room uses (25, 80, -500), on the wall above the sideboard. Added 2026-12-26: at the
climb spot, moving the sideboard leaves no route, so there was nothing for the arrow to point
at. At 80 cm the sideboard blocks the floor, and moving it leaves a walk along the floor. The
spot is 15 cm under the 18-month reach (95 cm).

## Changed spot: Colorful Home climb

- Old: (-50, 73, -350). New: (-67, 73, -359). Changed 2026-12-26.
- Why: the old spot was only 2 cm past the 30 cm sideways reach limit (nearest open floor
  32 cm from it in the scan), so a small gap in the scanned table top turned it into "Within
  reach from the floor". The new spot has 12 cm to spare from the floor and 14 cm to spare
  in reach from the chair.
- Old spot results: failed on every run with the 40-ray scan; passed once, re-run after the
  scan was made denser (80 rays a frame).

## Margins under 10 cm that come from the rooms or the rules

- Colorful Home, climb route: the floor to chair step is 43 cm; the 18-month limit is 45.
- Sunlit Room, climb: the wall spot is 86 cm above the sideboard; 18-month reach is 95.
- Colorful Home and Sunlit Room, age spots: 103 cm up, 8 cm above the 18-month reach (95)
  and 9 cm below the 36-month reach (112). The two limits are 17 cm apart, so no spot can
  be 10 cm clear of both.
