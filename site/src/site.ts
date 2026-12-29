import cargo from '../../Cargo.toml?raw';

export const REPOSITORY = 'https://github.com/YounesAmalou/Portico';

/** The version this checkout builds, which is the one the release files are named after. */
export const VERSION = /^version = "(.+)"/m.exec(cargo)![1]!;

/** A path of this site, under whatever base it is served from. */
export const url = (path = '') => import.meta.env.BASE_URL.replace(/\/?$/, '/') + path;
