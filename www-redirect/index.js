// www.openmodelkit.org → openmodelkit.org, same path and query, permanently.
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.protocol = 'https:';
    url.hostname = 'openmodelkit.org';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  },
};
