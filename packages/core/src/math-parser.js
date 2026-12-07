// @ts-check
import { tags } from "@lezer/highlight";

function isEscaped(cx, pos) {
  let backslashes = 0;
  while (pos - 1 - backslashes >= cx.offset && cx.char(pos - 1 - backslashes) === 92 /* '\\' */) {
    backslashes++;
  }
  return (backslashes & 1) === 1;
}

export const MathExtension = {
  defineNodes: [
    { name: "InlineMath" },
    { name: "BlockMath" },
    { name: "MathMark", style: tags.processingInstruction }
  ],
  parseInline: [
    {
      name: "InlineMath",
      before: "Escape",
      parse(cx, next, pos) {
        if (isEscaped(cx, pos)) return -1;

        let isDisplay = false;
        let closeA = -1;
        let closeB = -1;

        if (next === 36 /* '$' */ && cx.char(pos + 1) === 36) {
          isDisplay = true;
          closeA = 36;
          closeB = 36;
        } else if (next === 92 /* '\\' */ && cx.char(pos + 1) === 91 /* '[' */) {
          isDisplay = true;
          closeA = 92;
          closeB = 93; /* ']' */
        } else if (next === 92 /* '\\' */ && cx.char(pos + 1) === 40 /* '(' */) {
          isDisplay = false;
          closeA = 92;
          closeB = 41; /* ')' */
        } else {
          return -1;
        }

        // Search for the matching unescaped closing 2-character delimiter
        let scan = pos + 2;
        let endPos = -1;
        while (scan < cx.end) {
          if (cx.char(scan) === closeA && cx.char(scan + 1) === closeB && !isEscaped(cx, scan)) {
            if (scan === pos + 2) return -1; // Reject empty delimiters ($$$$, \[\], \(\))
            endPos = scan + 2;
            break;
          }
          scan++;
        }

        if (endPos === -1) return -1;

        const nodeName = isDisplay ? "BlockMath" : "InlineMath";
        const children = [
          cx.elt("MathMark", pos, pos + 2),
          cx.elt("MathMark", endPos - 2, endPos)
        ];

        cx.addElement(cx.elt(nodeName, pos, endPos, children));
        return endPos;
      }
    }
  ]
};

let katexConfig = { enabled: false, js: null, css: null };
let katexPromise = null;

export function configureKatex(options) {
  if (options === true) {
    katexConfig = {
      enabled: true,
      js: "https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js",
      css: "https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css"
    };
  } else if (typeof options === "string") {
    katexConfig = {
      enabled: true,
      js: options,
      css: options.replace(/\.js$/, ".css")
    };
  } else if (options && typeof options === "object") {
    katexConfig = {
      enabled: true,
      js: options.js || null,
      css: options.css || null
    };
  } else {
    katexConfig = { enabled: false, js: null, css: null };
  }
  // Reset promise so new calls use the updated config
  katexPromise = null;
}

export function ensureKatex() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window["katex"]) return Promise.resolve(window["katex"]);
  
  if (!katexConfig.enabled) {
    return Promise.resolve(null);
  }

  if (katexPromise) return katexPromise;

  katexPromise = new Promise((resolve) => {
    // 1. Inject KaTeX CSS stylesheet if provided and not present
    if (katexConfig.css && !document.querySelector(`link[href="${katexConfig.css}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = katexConfig.css;
      document.head.appendChild(link);
    }

    // 2. Inject KaTeX script if provided
    if (katexConfig.js) {
      const existingScript = document.querySelector(`script[src="${katexConfig.js}"]`);
      if (existingScript) {
        if (window["katex"]) {
          resolve(window["katex"]);
        } else {
          existingScript.addEventListener("load", () => resolve(window["katex"]));
          existingScript.addEventListener("error", () => resolve(null));
        }
        return;
      }

      const script = document.createElement("script");
      script.src = katexConfig.js;
      script.onload = () => resolve(window["katex"]);
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    } else {
      resolve(null);
    }
  });

  return katexPromise;
}

