// Deployment settings.
// registry: true connects to the shared world registry (supabaseUrl / supabaseKey,
//   publishable key only). Keep it false until the privacy policy covers the registry:
//   with it on, steward name, tree positions, sizes and a small card photo go to the server.
// identifyUrl: the function that reads a tree photo (supabase/functions/identify). Empty = off: stewards
//   record species and size themselves. Turn it on only with the privacy policy that covers it.
// exchange: false hides the Canopy Exchange and puts a Profile tab in its place.
// app: true for the iOS/Android build (no file download there, so Export is hidden).
// privacyUrl: the privacy policy linked from the profile screen.
window.ARBORIUM = {
  registry: false,
  supabaseUrl: 'https://bobirvkhwybzuythvtmp.supabase.co',
  supabaseKey: 'sb_publishable_P-zGNoEu0dmZMj3SKfnFOw__Y1AzxDC',
  identifyUrl: '',
  exchange: true,
  app: false,
  privacyUrl: 'privacy.html',
};
