# Profile scene generator

Based on [YourTomo](https://github.com/knowprasad/YourTomo) by Shubham Prasad (MIT, see LICENSE). The scene art and animation in `src/scene.ts` and `src/art.json` are redrawn for this profile: a side-view cat with a walk cycle that faces the way it moves, grooming and stretching idles, a yarn ball that rolls and unwinds, and a campfire.

- `generate.ts` runs in the profile workflow every 6 hours and writes `dist/`.
- `preview.ts` renders every cat state locally without calling GitHub: `bun tools/yourtomo/preview.ts out`.
- `rebuild-pet.ts` re-renders `dist/pet*.svg` from the state already in `dist/pet.svg`.
