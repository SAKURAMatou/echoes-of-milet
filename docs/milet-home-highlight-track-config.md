# milet home highlight track modal config

`/milet` home page can open the existing release track detail modal from a highlight item.
Configure the item under `homeV2.highlights`.

## Recommended config

Use `kind: "music"` and provide `trackShowId`. `trackShowId` must be the track `showId`
from the release module track data, not the work or album id.

```json
{
  "id": "final-call-highlight",
  "kind": "music",
  "variant": "softCard",
  "badge": {
    "zh": "music selected",
    "ja": "music selected"
  },
  "title": {
    "zh": "Final Call",
    "ja": "Final Call"
  },
  "description": {
    "zh": "把这首歌作为 highlight 入口展示。",
    "ja": "この曲を highlight の入口として表示します。"
  },
  "actionLabel": {
    "zh": "打开歌曲详情",
    "ja": "曲の詳細を見る"
  },
  "trackShowId": "TRACK_SHOW_ID_HERE",
  "trackTitle": {
    "zh": "Final Call",
    "ja": "Final Call"
  },
  "priority": 20
}
```

## Field behavior

- `kind`: set to `"music"` to make the card open the track detail modal.
- `trackShowId`: preferred. The page uses it to request the release track detail endpoint.
- `trackTitle`: optional but recommended. It is used as the initial title before detail data returns.
- `title`: still controls the highlight card title.
- `route` / `href`: not needed for music highlights. If no track can be found, `route` is only used as a fallback.

## Fallback matching

If `trackShowId` is missing, the page tries to match a track from the release list by
`trackTitle`, `title`, and title parts split by `/` or `|`. This is less stable because spacing
and punctuation differences can prevent a match.

Use `trackShowId` for production configuration.

## Hero carousel on `/milet`

Highlights with `kind: "music"` or `kind: "release"` also appear in the `/milet` hero
("album cover"). They become TRACK 01, TRACK 02, … in `priority` order, after the fixed
TRACK 00 (the site theme). No extra field is needed.

Fields used by the hero:

- `badge`: the track label, e.g. `TRACK 01 · MUSIC SELECTED`. Defaults to `music selected`.
- `trackTitle`, or `title` if it is empty: the track title and the text etched on the disc.
- `description`: shown under the title, up to 3 lines.
- `actionLabel`: the button label. The button does the same as the highlight card: it opens the
  track detail modal, and falls back to `route` when no track can be found.
- `id`: also the file name of the track's rhythm data.

Rhythm data: generate `<id>.json` in data-admin (特殊操作 → 首屏律动数据) and put it in
`src/assets/visual/hero/` of this project. Without the file the hero uses a placeholder rhythm.
If you change a highlight's `id`, rename its data file as well.

See `docs/public-ui-rebuild-two.md` section 8 for the hero design.
