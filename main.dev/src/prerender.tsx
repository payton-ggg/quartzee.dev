import { renderToString } from "react-dom/server";
import App from "./App";

export function renderAppHtml(): string {
	return renderToString(<App />);
}
