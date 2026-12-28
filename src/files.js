// The address of one of the game's files, from its path in this folder ('assets/audio/sfx/jump-1.ogg').
//
// On its own the game loads files from the folders beside the page, so the path is the address, as
// it always was. All the Spaces builds the game with Vite, which renames files as it bundles them;
// listing them here (`import.meta.glob` exists only in that build) puts them in the bundle and gives
// their new addresses. Models are found by models.js the same way, through `new URL(…)`.
const bundled = import.meta.env
  ? import.meta.glob(['../assets/audio/**/*.{ogg,mp3,json}', '../assets/hero-head*.png', '../assets/gingerbread*.webp'], {
      query: '?url',
      import: 'default',
      eager: true,
    })
  : null;

export const fileUrl = (path) => bundled?.[`../${path}`] ?? path;
