# Test spots

Each spot is x, height above the floor, z, in cm. Set the preview camera before a run
(Lens Studio preview: reset, then look at the point given).

| Room | Camera looks at | Climb (criteria 2, 4, 5) | Age (criterion 3) | Nothing reaches (criterion 5) |
|---|---|---|---|---|
| Colorful Home | (-50, -80, -300) | (-67, 73, -359), table | (2, 103, -618), wall | (0, 155, -621), wall |
| Sunlit Room | (0, -80, -300) | (0, 123, -500), wall above sideboard | (-271, 103, -280), side wall; camera looks at (-250, -90, -200) | (0, 172, -503), wall |

## Climb map tests

`m1` to `m4`, `m6` and the map screenshots use the "Camera looks at" pose above. `m5_check` in
Colorful Home looks at (-50, -38, -300), so that both its table spot and the lamp are in view.
Turning the camera from a test (tracking paused) does not work for a pinch: the scan then returns
no surface.

## Video spots: no route at 18 months, a climb at 36

Real scanned surfaces, no rule changes. Checked by the `video_spot` LEAF scenario.

| Room | Camera looks at | Pinch | 18 | 24 | 36 | Closest limit |
|---|---|---|---|---|---|---|
| Colorful Home | (-50, -38, -300) | (-54, 178, -346): the lamp over the dining table | no route | no route | 2 steps: chair (37 cm), table (72 cm) | about 5 cm (24 and 36) |
| Sunlit Room | (0, -48, -300) | (20, 140, -500): wall above the sideboard | no route | no route | 1 step: sideboard (37 cm) | about 3 cm (24); 8 cm or more for 18 and 36 |

The footprints wait until you look where the next one goes: in Colorful Home, pinch the lamp,
then tilt down to the floor.

Camera views changed on 2026-12-26 so the age control fits above the item, off the dotted line.
From a lower view the control sits under the item: in Sunlit Room on top of the floor
footprints, or, at 16 cm or less below, across the dotted line.

## Screenshot spots

`shot_18`, `shot_24`, `shot_36`, `shot_move_button`, `shot_moved_away`: Colorful Home
(-35, 73, -340) on the dining table, camera (-50, -80, -300). Sunlit Room (0, 123, -500), camera
(0, -64, -300). `video_18` and `video_24` use the video spots above.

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
