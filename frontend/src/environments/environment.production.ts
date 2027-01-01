// Production builds are served next to the API, which lives under /api (see app/web.py and nginx.conf).
export const environment = {
  apiBase: '/api',
};
