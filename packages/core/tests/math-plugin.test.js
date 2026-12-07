import { describe, it, expect } from 'vitest';
import { MathPlugin, MathWidget } from '../src/plugins/math-plugin.js';
import { MathExtension } from '../src/math-parser.js';
import { EditorState } from '@codemirror/state';
import { markdown } from '@codemirror/lang-markdown';
import { syntaxTree } from '@codemirror/language';

describe('MathPlugin', () => {
  it('instantiates correctly', () => {
    const plugin = new MathPlugin();
    expect(plugin.name).toBe('math');
    expect(plugin.requiredNodes).toContain('InlineMath');
    expect(plugin.requiredNodes).toContain('BlockMath');
  });

  it('parses \\(...\\), \\[...\\], and $$...$$ while ignoring single-$ currency pairs', () => {
    const mdLang = markdown({ extensions: [MathExtension] });

    const inlineState = EditorState.create({
      doc: 'Inline \\(E=mc^2\\), block \\[a+b\\], and display $$c+d$$.',
      extensions: [mdLang]
    });
    const nodes = [];
    syntaxTree(inlineState).iterate({
      enter(n) {
        if (n.name === 'InlineMath' || n.name === 'BlockMath') {
          nodes.push({ name: n.name, text: inlineState.sliceDoc(n.from, n.to) });
        }
      }
    });
    expect(nodes).toEqual([
      { name: 'InlineMath', text: '\\(E=mc^2\\)' },
      { name: 'BlockMath', text: '\\[a+b\\]' },
      { name: 'BlockMath', text: '$$c+d$$' },
    ]);

    const currencyState = EditorState.create({
      doc: 'Price ($10) and **bold** ($2)',
      extensions: [mdLang]
    });
    const currencyNodes = [];
    syntaxTree(currencyState).iterate({
      enter(n) {
        if (n.name === 'InlineMath' || n.name === 'BlockMath' || n.name === 'StrongEmphasis') {
          currencyNodes.push(n.name);
        }
      }
    });
    expect(currencyNodes).not.toContain('InlineMath');
    expect(currencyNodes).not.toContain('BlockMath');
    expect(currencyNodes).toContain('StrongEmphasis');
  });
});
