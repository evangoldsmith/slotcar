// Which version of the game this is. The deploy workflow works it out and
// passes it to the build (see docs/releasing.md); anywhere else it is "dev".

export const VERSION: string = import.meta.env.VITE_APP_VERSION || 'dev';
