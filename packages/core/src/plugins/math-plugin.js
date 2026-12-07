// @ts-check
import { Decoration, WidgetType } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { TravenPlugin } from "./TravenPlugin.js";
import { ensureKatex } from "../math-parser.js";

export class MathWidget extends WidgetType {
  constructor(math, isBlock, nodeFrom, openDelim = isBlock ? "$$" : "\\(", closeDelim = isBlock ? "$$" : "\\)") {
    super();
    this.math = math;
    this.isBlock = isBlock;
    this.nodeFrom = nodeFrom;
    this.openDelim = openDelim;
    this.closeDelim = closeDelim;
  }

  toDOM(view) {
    const wrapper = document.createElement(this.isBlock ? "div" : "span");
    wrapper.className = this.isBlock ? "cm-wysiwym-block-math-widget" : "cm-wysiwym-inline-math-widget";
    wrapper.style.display = this.isBlock ? "block" : "inline-block";

    wrapper.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Put cursor inside the delimiters to trigger isCursorInside
      view.dispatch({ selection: { anchor: this.nodeFrom + this.openDelim.length } });
      view.focus();
    });

    ensureKatex().then((katex) => {
      if (katex) {
        try {
          katex.render(this.math, wrapper, {
            displayMode: this.isBlock,
            throwOnError: false
          });
        } catch (e) {
          wrapper.textContent = this.openDelim + this.math + this.closeDelim;
        }
      } else {
        wrapper.textContent = this.openDelim + this.math + this.closeDelim;
      }
    });

    if (!window["katex"]) {
      wrapper.textContent = this.openDelim + this.math + this.closeDelim;
      ensureKatex().then(() => {
        if (view && !view.destroyed) {
          view.requestMeasure();
        }
      });
    }

    return wrapper;
  }

  eq(other) {
    return (
      this.math === other.math &&
      this.isBlock === other.isBlock &&
      this.nodeFrom === other.nodeFrom &&
      this.openDelim === other.openDelim &&
      this.closeDelim === other.closeDelim
    );
  }

  ignoreEvent() { return false; }
}

export class MathPlugin extends TravenPlugin {
  name = "math";
  requiredNodes = ["InlineMath", "BlockMath"];
  decorationPriority = 100;

  /**
   * @param {import("./TravenPlugin.js").DecorationContext} ctx 
   */
  buildDecorations(ctx) {
    const { state, decorations, cursorHead, suppressed, suppressedFigureRanges } = ctx;

    syntaxTree(state).iterate({
      enter(node) {
        // Skip processing any AST nodes inside replaced figures
        if (suppressedFigureRanges.some(r => node.from >= r.from && node.to <= r.to)) {
          return false;
        }

        if (node.name === "InlineMath" || node.name === "BlockMath") {
          const isBlock = node.name === "BlockMath";
          const isCursorInside = cursorHead > node.from && cursorHead < node.to;
          const isSuppressed = suppressed && suppressed.some(s => s.from === node.from && s.to === node.to);

          if (!isCursorInside || isSuppressed) {
            const openDelim = state.sliceDoc(node.from, node.from + 2);
            const closeDelim = state.sliceDoc(node.to - 2, node.to);
            const mathText = state.sliceDoc(node.from + 2, node.to - 2);
            const decoOpts = isBlock
              ? { widget: new MathWidget(mathText, true, node.from, openDelim, closeDelim), block: true }
              : { widget: new MathWidget(mathText, false, node.from, openDelim, closeDelim) };
            decorations.push({
              from: node.from,
              to: node.to,
              deco: Decoration.replace(decoOpts)
            });
            return false;
          }
        }
      }
    });
  }

  /**
   * @param {import("@lezer/common").SyntaxNode} _node 
   * @param {string} _childrenHtml 
   * @param {any} _ctx 
   */
  renderToHTML(_node, _childrenHtml, _ctx) {
    return null; // Fall through to default renderer
  }
}
