import React, { lazy, useState } from 'react';

/** React.lazy, plus preload(). A page that is already loaded renders at once, with no fallback in between. */
export function lazyPage(load) {
  let Loaded = null;
  const preload = () => load().then((module) => {
    Loaded = module.default;
    return module;
  });
  const Lazy = lazy(preload);
  const Page = (props) => {
    const [Component] = useState(() => Loaded || Lazy);
    return <Component {...props} />;
  };
  Page.preload = preload;
  return Page;
}
