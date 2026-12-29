// Right after an update, a new file can take a minute to reach every server.
// If the app or its style could not load, this says so and tries again by itself, a few times.
addEventListener('load', function () {
  var KEY = 'avatarium-start';
  var LIMIT = 8;
  var started = 'started' in document.documentElement.dataset;
  var styled = Array.prototype.every.call(document.querySelectorAll('link[rel="stylesheet"]'), function (link) {
    // A style sheet that was not found counts as an empty one.
    try { return link.sheet.cssRules.length > 0; } catch (e) { return false; }
  });
  var tries = LIMIT;
  try {
    tries = Number(sessionStorage.getItem(KEY)) || 0;
    if (started && styled) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, String(tries + 1));
  } catch (e) {
    tries = LIMIT;
  }
  if (started && styled) return;

  // The browser may have been told to remember that a file is missing: ask for all of them again.
  function refresh() {
    var files = Array.prototype.map.call(document.querySelectorAll('script[src*="/assets/"], link[href*="/assets/"]'), function (x) { return x.src || x.href; });
    return Promise.all(files.map(function (url) { return fetch(url, {cache: 'reload'}).catch(function () {}); }));
  }

  var again = tries < LIMIT;
  if (again) setTimeout(function () { refresh().then(function () { location.reload(); }); }, 4000);
  else refresh();
  if (started && !again) return;

  var box = document.createElement('main');
  box.className = 'startup';
  box.setAttribute('role', 'status');
  // The style sheet may be missing too.
  box.style.cssText = 'color:#f3f5ef;font-family:system-ui,sans-serif;padding:18vh 24px;max-width:720px;margin:0 auto';
  document.documentElement.style.background = '#0c0e0f';
  var title = document.createElement('h1');
  title.textContent = again ? 'Avatarium is being updated.' : 'Something interrupted the page.';
  var text = document.createElement('p');
  text.textContent = again ? 'This page opens by itself in a few seconds.' : 'Reload to try again.';
  box.append(title, text);
  // Beside the app, which may still be drawing.
  document.getElementById('root').style.display = 'none';
  document.body.prepend(box);
});
