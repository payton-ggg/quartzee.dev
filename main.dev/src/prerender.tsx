import { renderToString } from "react-dom/server";
import App from "./App";

/** Render the full portfolio application into static HTML for crawler indexing. */
export function renderAppHtml(): string {
  return renderToString(<App />);
}
