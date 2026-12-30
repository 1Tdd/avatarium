/** The GetAvatar plugin, an independent project. Checked in its source code, version 1.7.5.0. */
export const GETAVATAR = {
  site: 'https://github.com/cedev-1/jellyfin-plugin-GetAvatar',
  repository: 'https://raw.githubusercontent.com/cedev-1/Jellyfin-Plugin-GetAvatar/master/manifest.json',
  jellyfin: '10.11.5',
  /** Largest picture it accepts, in bytes. */
  limit: 5 * 1024 * 1024,
  /** How many pictures of this library are larger, and the packs they are in (tests/browse.test.mjs keeps this true). */
  tooLarge: 30,
  tooLargeIn: ['PS2 Classics', 'Pop Culture Animated'],
};
