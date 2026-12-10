// Production. `ng build` uses this file directly (the production
// configuration has no fileReplacements), so whatever is here ships.
//
// TODO(deploy): `abcinapi.centurycodes.ng` is the live API host today. Swap it
// for the production domain once that DNS record exists — the previous
// `api.abcin.example.com` placeholder resolved nowhere and every request in a
// production build failed at the network layer.
export const environment = {
  production: true,
  apiBaseUrl: 'https://abcinapi.centurycodes.ng/api/v1',
};
