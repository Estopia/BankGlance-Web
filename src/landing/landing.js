// The app used to be here, at /. Old links and bookmarks such as /#spend carry on to it.
const at = location.hash;
if (/^#[a-z]+(\/[a-z]+)?$/.test(at) && !document.getElementById(at.slice(1))) location.replace('/app' + at);
