const GOOGLE_FONTS = 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&display=swap';
const FONTSHARE = 'https://api.fontshare.com/v2/css?f[]=gambetta@300,400,500&display=swap';

/** Holds the font stylesheets until they have loaded, then switches them on (the home page's own font loading). */
const SWITCH_ON_LOAD = "document.querySelectorAll('link[data-font]').forEach(function (l) { l.addEventListener('load', function () { l.media = 'all'; }); });";

/**
 * The web font stylesheets. With `deferred`, they load without blocking the page: they start on print media and
 * switch on once they arrive. Otherwise they block as ordinary stylesheets.
 */
export function FontLinks({ deferred = false }: { readonly deferred?: boolean }) {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="preconnect" href="https://api.fontshare.com" />
      {deferred ? (
        <>
          {/* the script below switches the media to "all" as each one loads, possibly before React hydrates */}
          <link data-font rel="stylesheet" href={GOOGLE_FONTS} media="print" suppressHydrationWarning />
          <link data-font rel="stylesheet" href={FONTSHARE} media="print" suppressHydrationWarning />
          <script dangerouslySetInnerHTML={{ __html: SWITCH_ON_LOAD }} />
          <noscript>
            <link rel="stylesheet" href={GOOGLE_FONTS} />
            <link rel="stylesheet" href={FONTSHARE} />
          </noscript>
        </>
      ) : (
        <>
          <link rel="stylesheet" href={GOOGLE_FONTS} />
          <link rel="stylesheet" href={FONTSHARE} />
        </>
      )}
    </>
  );
}
