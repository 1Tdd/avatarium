// Right after an update, a new file can take a minute to reach every server.
// If the app could not start, this says so and tries again by itself, a few times.
addEventListener('load', function () {
  if ('started' in document.documentElement.dataset) return;
  var tries = 8;
  try {
    tries = Number(sessionStorage.getItem('avatarium-retry')) || 0;
    sessionStorage.setItem('avatarium-retry', String(tries + 1));
  } catch (e) {
    tries = 8;
  }
  var again = tries < 8;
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
  document.getElementById('root').replaceChildren(box);
  if (again) setTimeout(function () { location.reload(); }, 5000);
});
