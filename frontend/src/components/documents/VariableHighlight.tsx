import { Mark, mergeAttributes } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const VariableHighlight = Mark.create({
  name: 'variableHighlight',

  addOptions() {
    return {
      HTMLAttributes: {
        class: 'variable-highlight',
      },
    };
  },

  addAttributes() {
    return {
      class: {
        default: null,
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span.variable-highlight',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const decorations: Decoration[] = [];
            const doc = state.doc;
            const regex = /\{\{[^}]+\}\}/g;

            doc.descendants((node, pos) => {
              if (node.isText && node.text) {
                let match;
                while ((match = regex.exec(node.text)) !== null) {
                  const start = pos + match.index;
                  const end = start + match[0].length;
                  const decoration = Decoration.inline(start, end, {
                    class: 'variable-placeholder',
                    style: 'background-color: #e0f2fe; color: #0369a1; font-weight: 600; padding: 2px 4px; border-radius: 3px;',
                  });
                  decorations.push(decoration);
                }
              }
            });

            return DecorationSet.create(doc, decorations);
          },
        },
      }),
    ];
  },
});